import RAPIER from "@dimforge/rapier3d-compat";
import { TOWER, circuitWalls, fenceRuns, ground, pitPosts } from "../layout.js";
import { HOME, STACK } from "./loose.js";
import { ARCHES, FLOODLIGHTS, GRID, GRID_SPOT, HALF, LENGTH, LIFT, RAILS, TURBOS, TYRE_WALLS, nearest, surfaceAt } from "./track.js";

export const STEP = 1 / 60;
// El coche pesa más que el astronauta: con la gravedad baja del planeta volaría en cada piano
const GRAVITY = 15;
export const CAR = {
 mass: 950,
 // El chasis va algo alto y con los cantos redondos («round») para no engancharse en los cambios de rasante
 box: { x: 0.74, y: 0.25, z: 1.72, lift: 0.65, round: 0.14 },
 centre: 0.22,
 radius: 0.23,
 // El rayo de cada rueda nace por encima del chasis («connect»): si naciera a ras, al caer de morro empezaría bajo el suelo y la rueda no lo vería
 rest: 0.57,
 connect: 0.7,
 // Delante izquierda, delante derecha, detrás izquierda, detrás derecha, como en el modelo
 wheels: [[0.62, 0.92], [-0.62, 0.92], [0.62, -0.94], [-0.62, -0.94]],
 suspension: { stiffness: 58, compression: 8.6, relaxation: 10, travel: 0.3, force: 90000 },
 // Al tocar suelo tras un salto la caída se queda en «fall» m/s y el giro que trae de cabeceo y vuelco, en la fracción «spin»;
 // al frenar, el cabeceo se amortigua («calm», por segundo), y en el aire el coche se va poniendo derecho («level»).
 // Los despegues de menos de «after» segundos son baches y no cuentan
 landing: { fall: 3.2, spin: 0.25, calm: 1, level: 6, after: 0.15 },
 // Agarre justo: hay que frenar antes de las curvas cerradas y, si se entra pasado, la trasera se suelta un poco
 grip: { front: 1.08, rear: 1.18 },
 // Las ruedas no anulan de un paso a otro todo lo que el coche se va de lado: así gira y se endereza con algo de inercia, no como sobre raíles
 side: { front: 0.55, rear: 0.5 },
 // El derrape: mientras se pisa el freno de mano la trasera va suelta. Al soltarlo, el agarre vuelve en 0,4 s con una curva suave y el coche
 // se sigue enderezando hasta medio segundo («recover»); con contravolante, el doble de rápido («counter»).
 // Mientras dura, el ángulo lo lleva el volante: hacia la curva se abre, suelto se queda y contravolante lo cierra
 drift: { grip: 0.25, side: 0.05, front: 0.1, nose: 0.4, rise: 4.5, fade: 2.5, recover: 0.5, counter: 2, open: 0.55, still: 0.38, close: 0.05, pull: 4, calm: 6, follow: 2.6, catch: 6, settle: 6, keep: 0.94, wear: 0.08, push: 6 },
 // Potencia constante con un tope de empuje: sale fuerte y se va estirando; la punta la pone el aire (unos 185 km/h)
 power: 250000,
 launch: 9000,
 // Marcha atrás: sale con ganas y se queda en unos 55 km/h
 reverse: { push: 3600, top: 18 },
 brake: 38,
 handbrake: 5,
 drag: 1.8,
 // El alerón aprieta contra el suelo con el cuadrado de la velocidad: a fondo, el coche no se despega en cada rasante
 wing: 5,
 // Marchas de mentira, solo para el sonido: a qué velocidad (m/s) entra cada una y cuánto hay que bajar para volver a la anterior
 gears: { at: [14, 23.6, 33.3, 43], back: 3 },
 // Los pedales no entran de golpe: por segundo, al pisar y al soltar
 pedal: { on: 7, off: 14 },
 // Sin freno de mano, si la trasera se va, la marcha vuelve hacia el morro (por segundo y radián, a partir de «from» y del todo a «from + span»):
 // se nota el deslizamiento al entrar pasado, pero no acaba en trompo ni se queda cruzado
 assist: { from: 0.08, span: 0.3, catch: 3.5, damp: 4 },
 // Fuera del asfalto la rueda agarra menos y la tierra frena (N por rueda y m/s)
 sand: { grip: 0.5, drag: 110 },
 // El volante a tope pide algo más de lo que dan las ruedas («grip», en m/s² de lado): con teclado no hay que dosificar.
 // La tecla entra en un quinto de segundo y vuelve antes
 steer: { low: 0.55, grip: 14, extra: 1.25, rate: 6.5, back: 9 },
 // La placa de turbo empuja («push», m/s²) durante «time» segundos sin pasar de «top» m/s; no vuelve a servir hasta alejarse «rearm» metros
 turbo: { length: 6, time: 1.3, push: 13, top: 56, rearm: 80 },
};
const WHEELBASE = CAR.wheels[0][1] - CAR.wheels[2][1];
const smooth = (k) => k * k * (3 - 2 * k);
const yaw = (angle) => ({ x: 0, y: Math.sin(angle / 2), z: 0, w: Math.cos(angle / 2) });

function addGround(world) {
 const { minX, minZ, cols, rows, height } = GRID;
 const heights = new Float32Array(cols * rows);
 for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) heights[i * rows + j] = height[j * cols + i] + LIFT;
 const desc = RAPIER.ColliderDesc.heightfield(rows - 1, cols - 1, heights, { x: cols - 1, y: 1, z: rows - 1 }, RAPIER.HeightFieldFlags.FIX_INTERNAL_EDGES).setTranslation(minX + (cols - 1) / 2, 0, minZ + (rows - 1) / 2).setFriction(1);
 world.createCollider(desc);
}

// Un tramo recto como caja, de «a» a «b», con su base en el suelo o a «from» metros de él
function addSegment(world, a, b, { thick, tall, from = -0.2, friction = 0.4 }) {
 const length = Math.hypot(b.x - a.x, b.z - a.z), x = (a.x + b.x) / 2, z = (a.z + b.z) / 2;
 const desc = RAPIER.ColliderDesc.cuboid(thick, tall / 2, length / 2 + thick).setTranslation(x, ground(x, z) + tall / 2 + from, z).setRotation(yaw(Math.atan2(b.x - a.x, b.z - a.z))).setFriction(friction);
 return world.createCollider(desc);
}

// Lo que bordea la pista sigue hacia arriba sin que se vea: de un bote o de un salto el coche pasaba por encima y se quedaba en la explanada.
// Devuelve esos tramos altos, que a la cámara no la tapan
const VEIL = { from: 1.1, tall: 9, friction: 0 };
function addScenery(world) {
 const veils = new Set();
 const edge = (a, b, look) => {
  addSegment(world, a, b, look);
  veils.add(addSegment(world, a, b, { ...VEIL, thick: look.thick }).handle);
 };
 for (const line of circuitWalls()) for (let i = 1; i < line.length; i++) addSegment(world, { x: line[i - 1][0], z: line[i - 1][1] }, { x: line[i][0], z: line[i][1] }, { thick: 0.3, tall: 2.4 });
 for (const [a, b] of fenceRuns()) edge(a, b, { thick: 0.1, tall: 2.6 });
 for (const one of pitPosts()) world.createCollider(RAPIER.ColliderDesc.cylinder(1.7, 0.12).setTranslation(one.x, ground(one.x, one.z) + 1.7, one.z));
 world.createCollider(RAPIER.ColliderDesc.cuboid(TOWER.width / 2, 2.5, 0.3).setTranslation(TOWER.x, ground(TOWER.x, TOWER.z) + 2.5, TOWER.z).setRotation(yaw(TOWER.turn)));
 // Poco rozamiento: rozar el guardarraíl frena algo, pero no hace girar el coche
 for (const run of RAILS) for (let i = 1; i < run.length; i++) edge(run[i - 1], run[i], { thick: 0.15, tall: 1.4, friction: 0.1 });
 // El muro de neumáticos hace de guardarraíl por fuera de las curvas: más alto que las ruedas, para no subirse a él, y algo más pegajoso que el metal
 for (const run of TYRE_WALLS) for (let i = 1; i < run.length; i++) edge(run[i - 1], run[i], { thick: 0.38, tall: 1.4, friction: 0.25 });
 for (const one of FLOODLIGHTS) world.createCollider(RAPIER.ColliderDesc.cylinder(3, 0.18).setTranslation(one.x, ground(one.x, one.z) + 3, one.z));
 for (const { feet } of ARCHES) for (const one of feet) world.createCollider(RAPIER.ColliderDesc.cylinder(3, 0.3).setTranslation(one.x, ground(one.x, one.z) + 3, one.z));
 return veils;
}

function addLoose(world) {
 const make = (list, shape) =>
  list.map((home) => {
   const body = world.createRigidBody(RAPIER.RigidBodyDesc.dynamic().setTranslation(home.x, home.y + shape.height / 2, home.z).setRotation(yaw(home.turn)).setLinearDamping(0.6).setAngularDamping(0.8).setCanSleep(true));
   const desc = RAPIER.ColliderDesc.cylinder(shape.height / 2, shape.radius).setMass(shape.mass).setFriction(0.7).setRestitution(0.2);
   world.createCollider(desc, body);
   body.sleep();
   return { body, home, shape };
  });
 return { stacks: make(HOME.stacks, STACK) };
}

// El centro de masas va bajo, a la altura de los ejes: así vuelca solo si se le busca
function weigh(chassis) {
 const { box, mass } = CAR;
 const inertia = { x: (mass / 12) * (4 * box.y ** 2 + 4 * box.z ** 2), y: (mass / 12) * (4 * box.x ** 2 + 4 * box.z ** 2), z: (mass / 12) * (4 * box.x ** 2 + 4 * box.y ** 2) * 1.6 };
 chassis.setMassProperties(mass, { x: 0, y: CAR.centre - box.lift, z: 0 }, inertia, { x: 0, y: 0, z: 0, w: 1 });
}

function springs(vehicle) {
 const { suspension, side } = CAR;
 for (let i = 0; i < 4; i++) {
  vehicle.setWheelSuspensionStiffness(i, suspension.stiffness);
  vehicle.setWheelSuspensionCompression(i, suspension.compression);
  vehicle.setWheelSuspensionRelaxation(i, suspension.relaxation);
  vehicle.setWheelMaxSuspensionTravel(i, suspension.travel);
  vehicle.setWheelMaxSuspensionForce(i, suspension.force);
  vehicle.setWheelFrictionSlip(i, i < 2 ? CAR.grip.front : CAR.grip.rear);
  vehicle.setWheelSideFrictionStiffness(i, i < 2 ? side.front : side.rear);
 }
}

function addCar(world) {
 const { box } = CAR;
 const body = world.createRigidBody(RAPIER.RigidBodyDesc.dynamic().setCanSleep(false).setAngularDamping(0.4).setCcdEnabled(true).setSoftCcdPrediction(1));
 const desc = RAPIER.ColliderDesc.roundCuboid(box.x - box.round, box.y - box.round, box.z - box.round, box.round).setTranslation(0, box.lift, 0).setFriction(0.5).setRestitution(0.1).setActiveEvents(RAPIER.ActiveEvents.CONTACT_FORCE_EVENTS).setContactForceEventThreshold(2000);
 const chassis = world.createCollider(desc, body);
 weigh(chassis);
 const vehicle = world.createVehicleController(body);
 vehicle.indexUpAxis = 1;
 vehicle.setIndexForwardAxis = 2;
 for (const [x, z] of CAR.wheels) vehicle.addWheel({ x, y: CAR.connect, z }, { x: 0, y: -1, z: 0 }, { x: -1, y: 0, z: 0 }, CAR.rest, CAR.radius);
 springs(vehicle);
 return { body, chassis, vehicle };
}

export async function createPhysics() {
 await RAPIER.init();
 const world = new RAPIER.World({ x: 0, y: -GRAVITY, z: 0 });
 world.timestep = STEP;
 addGround(world);
 const veils = addScenery(world);
 const loose = addLoose(world);
 const car = addCar(world);
 const events = new RAPIER.EventQueue(true);
 const state = { input: 0, steer: 0, slip: 0, speed: 0, grounded: 0, handbrake: false, drift: 0, recover: 0, side: 0, keep: 0, gear: 0, gas: 0, stop: 0, kerb: 0, sand: 0, air: 0, fall: 0, landed: 0, turbo: 0, boosted: 0, hint: null };
 const armed = TURBOS.map(() => true);
 const forward = { x: 0, y: 0, z: 0 };
 const under = ["road", "road", "road", "road"];

 function gearbox(speed) {
  const { at, back } = CAR.gears;
  let gear = 0;
  while (gear < at.length && speed > at[gear] - (gear < state.gear ? back : 0)) gear += 1;
  state.gear = gear;
 }

 const pedal = (now, wanted) => now + Math.max(-CAR.pedal.off * STEP, Math.min(CAR.pedal.on * STEP, wanted - now));

 // Mando: throttle y brake de 0 a 1, right de -1 (izquierda) a 1 (derecha), handbrake verdadero o falso.
 // Rapier gira a la izquierda con ángulo positivo: por dentro el volante, el derrape y el giro van con la izquierda en positivo
 function control({ throttle: gas, brake: stop, right, handbrake }) {
  const throttle = (state.gas = pedal(state.gas, gas)), brake = (state.stop = pedal(state.stop, stop));
  const { vehicle, body } = car, steer = -right;
  const speed = vehicle.currentVehicleSpeed();
  const reach = Math.min(CAR.steer.low, Math.atan((WHEELBASE * CAR.steer.grip) / Math.max(1, speed * speed)) * CAR.steer.extra);
  const rate = (steer * state.input > 0 && Math.abs(steer) > Math.abs(state.input) ? CAR.steer.rate : CAR.steer.back) * STEP;
  state.input += Math.max(-rate, Math.min(rate, steer - state.input));
  state.steer = state.input * reach;
  gearbox(Math.abs(speed));
  let engine = 0, braking = 0;
  const push = Math.min(CAR.launch, CAR.power / Math.max(1, Math.abs(speed)));
  if (throttle > 0) engine = speed < -1 ? 0 : (push / 2) * throttle;
  if (throttle > 0 && speed < -1) braking = CAR.brake;
  if (brake > 0) {
   if (speed > 1) braking = CAR.brake * brake;
   else engine = -CAR.reverse.push * brake * Math.max(0, 1 - Math.abs(speed) / CAR.reverse.top);
  }
  state.handbrake = handbrake;
  const { drift } = CAR;
  state.drift = handbrake ? Math.min(1, state.drift + drift.rise * STEP) : Math.max(0, state.drift - drift.fade * STEP);
  state.recover = handbrake ? drift.recover : Math.max(0, state.recover - STEP);
  const loose = handbrake ? state.drift : smooth(state.drift), guide = Math.max(loose, state.recover / drift.recover);
  // El derrape va hacia donde se giraba al tirar del freno de mano
  if (!guide) state.side = 0;
  else if (!state.side) {
   state.side = Math.sign(steer) || Math.sign(state.slip);
   state.keep = Math.abs(speed) * drift.keep;
  }
  for (let i = 0; i < 4; i++) {
   const front = i < 2;
   vehicle.setWheelSteering(i, front ? state.steer : 0);
   vehicle.setWheelEngineForce(i, front ? 0 : engine);
   vehicle.setWheelBrake(i, braking + (!front && handbrake ? CAR.handbrake : 0));
   const grip = (front ? CAR.grip.front : CAR.grip.rear) * (under[i] === "sand" ? CAR.sand.grip : 1);
   vehicle.setWheelFrictionSlip(i, grip + ((front ? drift.nose : drift.grip) - grip) * loose);
   vehicle.setWheelSideFrictionStiffness(i, front ? CAR.side.front + (drift.front - CAR.side.front) * loose : CAR.side.rear + (drift.side - CAR.side.rear) * loose);
  }
  if (state.side && guide > 0.05) hold(steer, throttle, state.handbrake ? loose : guide);
  else steady();
  boost();
  poise(braking > 0);
  // Resistencia del aire, que marca la punta, y la de la tierra bajo las ruedas que van fuera
  const v = body.linvel(), drag = CAR.drag * Math.hypot(v.x, v.y, v.z) + state.sand * CAR.sand.drag;
  const press = state.grounded ? CAR.wing * (v.x * v.x + v.z * v.z) : 0;
  body.addForce({ x: -v.x * drag, y: -v.y * drag - press, z: -v.z * drag }, true);
 }

 // Con la trasera suelta el coche no se sostiene solo: un par lleva el ángulo hacia el que pide el volante y el empuje del motor sigue al morro
 function hold(steer, throttle, loose) {
  const { drift } = CAR, { body } = car;
  const wanted = Math.sign(steer) === state.side ? drift.open : steer === 0 ? drift.still : drift.close;
  // Al soltar, la marcha alcanza al morro más deprisa de lo que el ángulo se cierra: el coche sigue girando hacia la curva y no da un bandazo al otro lado
  const free = state.handbrake, follow = free ? drift.follow : drift.catch;
  // El giro del coche es el de la marcha más lo que falte para llegar al ángulo que se pide
  const aim = free ? state.side * wanted : 0, w = body.angvel();
  const settle = drift.settle * (Math.sign(steer) === -state.side ? drift.counter : 1);
  const spin = state.slip * follow + (free ? drift.pull : settle) * (aim - state.slip);
  body.setAngvel({ x: w.x, y: w.y + (spin - w.y) * Math.min(1, drift.calm * (free ? 1 : 2) * STEP) * loose, z: w.z }, true);
  // La trasera casi no agarra: la marcha va girando hacia el morro poco a poco, sin frenar de lado como haría el neumático
  const v = body.linvel(), flat = Math.hypot(v.x, v.z);
  if (flat < 1) return;
  // Con gas conserva casi toda la velocidad con la que entró, y la va perdiendo despacio
  state.keep *= 1 - drift.wear * STEP;
  bendPath(state.slip * follow * STEP * loose, throttle ? flat + Math.max(0, Math.min(drift.push * STEP, state.keep - flat)) * throttle * loose : flat);
 }

 function steady() {
  const { assist } = CAR, k = Math.min(1, Math.max(0, (Math.abs(state.slip) - assist.from) / assist.span));
  if (!k || state.speed < 5) return;
  bendPath(state.slip * assist.catch * k * STEP);
  // y se frena el giro que lo cruza todavía más
  const w = car.body.angvel();
  if (Math.sign(w.y) === Math.sign(state.slip)) car.body.setAngvel({ x: w.x, y: w.y * (1 - assist.damp * k * STEP), z: w.z }, true);
 }

 // La guiñada es cosa de las ruedas: aquí solo se tocan el cabeceo y, en el aire o al caer, también el balanceo.
 // Rodando no se frena nada: el coche no seguiría la entrada del peralte y saldría volando. El cabeceo, solo con el freno pisado
 function poise(braking) {
  const { landing } = CAR, { body } = car, q = body.rotation(), w = body.angvel(), v = body.linvel();
  const up = { x: 2 * (q.x * q.y - q.w * q.z), y: 1 - 2 * (q.x * q.x + q.z * q.z), z: 2 * (q.y * q.z + q.w * q.x) };
  const side = { x: 1 - 2 * (q.y * q.y + q.z * q.z), y: 2 * (q.x * q.y + q.w * q.z), z: 2 * (q.x * q.z - q.w * q.y) };
  const turn = (axis) => w.x * axis.x + w.y * axis.y + w.z * axis.z;
  const add = (axis, amount) => ["x", "y", "z"].forEach((key) => (w[key] += axis[key] * amount));
  if (!state.grounded) {
   // El camino más corto hacia la vertical es girar sobre el producto de «up» por ella
   if (up.y > 0.3 && state.air > landing.after) add({ x: -up.z, y: 0, z: up.x }, landing.level * STEP);
  } else if (state.air > landing.after) {
   const yawing = turn(up);
   for (const key of ["x", "y", "z"]) w[key] = up[key] * yawing + (w[key] - up[key] * yawing) * landing.spin;
   if (v.y < -landing.fall) body.setLinvel({ x: v.x, y: -landing.fall, z: v.z }, true);
  } else if (braking) add(side, -turn(side) * Math.min(1, landing.calm * STEP));
  body.setAngvel(w, true);
 }

 function boost() {
  if (state.turbo <= 0) return;
  state.turbo -= STEP;
  const v = car.body.linvel(), flat = Math.hypot(v.x, v.z), { turbo } = CAR;
  if (flat < turbo.top) car.body.addForce({ x: forward.x * CAR.mass * turbo.push, y: 0, z: forward.z * CAR.mass * turbo.push }, true);
 }

 // Una placa se enciende al pisarla por el asfalto, y se rearma lejos de ella: no se puede volver atrás a por otro empujón
 function pads(at) {
  state.boosted = 0;
  const near = nearest(at.x, at.z, state.hint), { turbo } = CAR;
  TURBOS.forEach((s, k) => {
   const ahead = (near.s - s + LENGTH) % LENGTH, away = Math.min(ahead, LENGTH - ahead);
   if (away > turbo.rearm) armed[k] = true;
   if (!armed[k] || ahead > turbo.length || Math.abs(near.side) > HALF || !state.grounded) return;
   armed[k] = false;
   state.turbo = turbo.time;
   state.boosted = 1;
  });
 }

 // Gira la marcha «bend» radianes hacia el morro, con la rapidez que se pida (por defecto, la que lleva)
 function bendPath(bend, speed) {
  const v = car.body.linvel(), flat = Math.hypot(v.x, v.z);
  if (flat < 1) return;
  const c = Math.cos(bend), s = Math.sin(bend), x = (v.x * c + v.z * s) / flat, z = (-v.x * s + v.z * c) / flat;
  car.body.setLinvel({ x: x * (speed ?? flat), y: v.y, z: z * (speed ?? flat) }, true);
 }

 // Un paso fijo; devuelve los golpes que ha habido, con su fuerza
 function step(controls) {
  car.body.resetForces(true);
  control(controls);
  car.vehicle.updateVehicle(STEP);
  world.step(events);
  const hits = [];
  events.drainContactForceEvents((event) => {
   const other = event.collider1() === car.chassis.handle ? event.collider2() : event.collider1();
   const collider = world.getCollider(other);
   hits.push({ force: event.maxForceMagnitude(), loose: Boolean(collider?.parent()), direction: event.maxForceDirection() });
  });
  const { body, vehicle } = car;
  const rotation = body.rotation(), v = body.linvel();
  forward.x = 2 * (rotation.x * rotation.z + rotation.w * rotation.y);
  forward.z = 1 - 2 * (rotation.x * rotation.x + rotation.y * rotation.y);
  const flat = Math.hypot(v.x, v.z);
  state.speed = vehicle.currentVehicleSpeed();
  state.slip = flat > 2 ? Math.asin(Math.max(-1, Math.min(1, (forward.x * v.z - forward.z * v.x) / (flat * (Math.hypot(forward.x, forward.z) || 1))))) : 0;
  state.grounded = [0, 1, 2, 3].filter((i) => vehicle.wheelIsInContact(i)).length;
  feel(vehicle, v);
  pads(body.translation());
  return hits;
 }

 // Qué pisa cada rueda y cuánto lleva en el aire; «landed» guarda la velocidad con la que cae al tocar suelo, una sola vez
 function feel(vehicle, v) {
  state.kerb = state.sand = 0;
  for (let i = 0; i < 4; i++) {
   const contact = vehicle.wheelIsInContact(i) && vehicle.wheelContactPoint(i);
   if (!contact) continue;
   const near = nearest(contact.x, contact.z, state.hint);
   state.hint = near.s;
   under[i] = surfaceAt(near.s, near.side);
   if (under[i] === "kerb") state.kerb += 1;
   if (under[i] === "sand") state.sand += 1;
  }
  state.landed = 0;
  if (!state.grounded) {
   state.air += STEP;
   state.fall = Math.max(0, -v.y);
  } else {
   if (state.air > 0.2) state.landed = state.fall;
   state.air = 0;
  }
 }

 // Deja el coche quieto en un punto de la pista, mirando hacia «heading», a la altura a la que se apoya: así no cae ni bota al aparecer
 let rest = 0.25;
 function place({ x, z, heading }) {
  const { body } = car;
  body.setTranslation({ x, y: ground(x, z) + LIFT + rest, z }, true);
  body.setRotation(yaw(heading), true);
  body.setLinvel({ x: 0, y: 0, z: 0 }, true);
  body.setAngvel({ x: 0, y: 0, z: 0 }, true);
  Object.assign(state, { input: 0, steer: 0, hint: null, gear: 0, gas: 0, stop: 0, air: 0, turbo: 0 });
  armed.fill(true);
 }
 place(GRID_SPOT);
 for (let i = 0; i < 90; i++) step({ throttle: 0, brake: 0, right: 0, handbrake: false });
 rest = car.body.translation().y - ground(GRID_SPOT.x, GRID_SPOT.z) - LIFT;

 function resetLoose() {
  for (const one of loose.stacks) {
   one.body.setTranslation({ x: one.home.x, y: one.home.y + one.shape.height / 2, z: one.home.z }, false);
   one.body.setRotation(yaw(one.home.turn), false);
   one.body.setLinvel({ x: 0, y: 0, z: 0 }, false);
   one.body.setAngvel({ x: 0, y: 0, z: 0 }, false);
   one.body.sleep();
  }
 }

 // La cámara no atraviesa muros: hasta dónde llega un rayo desde el coche
 function reach(from, to) {
  const dx = to.x - from.x, dy = to.y - from.y, dz = to.z - from.z, length = Math.hypot(dx, dy, dz) || 1;
  const ray = new RAPIER.Ray(from, { x: dx / length, y: dy / length, z: dz / length });
  const hit = world.castRay(ray, length, true, undefined, undefined, car.chassis, car.body, (collider) => !collider.parent() && !veils.has(collider.handle));
  return hit ? hit.timeOfImpact / length : 1;
 }

 const free = () => {
  events.free();
  world.free();
 };
 // El panel de ajustes cambia CAR en caliente: peso y muelles hay que volver a dárselos al coche
 const tune = () => {
  weigh(car.chassis);
  springs(car.vehicle);
 };
 return { world, car, loose, state, step, place, resetLoose, reach, tune, free };
}

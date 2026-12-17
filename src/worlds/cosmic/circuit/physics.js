import RAPIER from "@dimforge/rapier3d-compat";
import { circuitWalls, fenceRuns, garageWalls, ground } from "../layout.js";
import { CONE, HOME, STACK } from "./loose.js";
import { FLOODLIGHTS, GRID, GRID_SPOT, LIFT, RAILS, TYRE_WALLS } from "./track.js";

export const STEP = 1 / 60;
// El coche pesa más que el astronauta: con la gravedad baja del planeta volaría en cada piano
const GRAVITY = 15;
export const CAR = {
 mass: 950,
 box: { x: 0.74, y: 0.27, z: 1.72, lift: 0.6 },
 centre: 0.22,
 radius: 0.23,
 rest: 0.3,
 connect: 0.43,
 // Delante izquierda, delante derecha, detrás izquierda, detrás derecha, como en el modelo
 wheels: [[0.62, 0.92], [-0.62, 0.92], [0.62, -0.94], [-0.62, -0.94]],
 suspension: { stiffness: 34, compression: 3.2, relaxation: 2.6, travel: 0.22, force: 90000 },
 // Agarre de coche de calle; detrás algo más, para que al pasarse de velocidad se vaya de morro y no haga un trompo
 grip: { front: 1.05, rear: 1.3 },
 // Las ruedas no anulan de un paso a otro todo lo que el coche se va de lado: así gira y se endereza con algo de inercia, no como sobre raíles
 side: { front: 0.4, rear: 0.35 },
 // El derrape: mientras se pisa el freno de mano la trasera va suelta; al soltarlo se endereza y agarra en menos de medio segundo.
 // Mientras dura, el ángulo lo lleva el volante: hacia la curva se abre, suelto se queda y contravolante lo cierra
 drift: { grip: 0.25, side: 0.05, front: 0.1, nose: 0.4, rise: 4.5, fade: 2.2, open: 0.55, still: 0.38, close: 0.05, pull: 4, calm: 6, follow: 2.6, catch: 6, settle: 4, keep: 0.94, wear: 0.08, push: 6 },
 engine: 3300,
 reverse: 1200,
 brake: 38,
 handbrake: 5,
 drag: 3.6,
 // El volante a tope pide algo más de lo que dan las ruedas («grip», en m/s² de lado): con teclado no hay que dosificar.
 // La tecla entra en un quinto de segundo y vuelve antes
 steer: { low: 0.55, grip: 15, extra: 1.25, rate: 5, back: 8 },
};
const WHEELBASE = CAR.wheels[0][1] - CAR.wheels[2][1];
const yaw = (angle) => ({ x: 0, y: Math.sin(angle / 2), z: 0, w: Math.cos(angle / 2) });

function addGround(world) {
 const { minX, minZ, cols, rows, height } = GRID;
 const heights = new Float32Array(cols * rows);
 for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) heights[i * rows + j] = height[j * cols + i] + LIFT;
 const desc = RAPIER.ColliderDesc.heightfield(rows - 1, cols - 1, heights, { x: cols - 1, y: 1, z: rows - 1 }).setTranslation(minX + (cols - 1) / 2, 0, minZ + (rows - 1) / 2).setFriction(1);
 world.createCollider(desc);
}

// Un tramo recto como caja, de «a» a «b», con su base en el suelo
function addSegment(world, a, b, { thick, tall, friction = 0.4 }) {
 const length = Math.hypot(b.x - a.x, b.z - a.z), x = (a.x + b.x) / 2, z = (a.z + b.z) / 2;
 const desc = RAPIER.ColliderDesc.cuboid(thick, tall / 2, length / 2 + thick).setTranslation(x, ground(x, z) + tall / 2 - 0.2, z).setRotation(yaw(Math.atan2(b.x - a.x, b.z - a.z))).setFriction(friction);
 return world.createCollider(desc);
}

function addScenery(world) {
 for (const line of circuitWalls()) for (let i = 1; i < line.length; i++) addSegment(world, { x: line[i - 1][0], z: line[i - 1][1] }, { x: line[i][0], z: line[i][1] }, { thick: 0.3, tall: 2.4 });
 for (const [a, b] of fenceRuns()) addSegment(world, a, b, { thick: 0.1, tall: 2.6 });
 for (const [a, b] of garageWalls()) addSegment(world, a, b, { thick: 0.12, tall: 3.4 });
 // Poco rozamiento: rozar el guardarraíl frena algo, pero no hace girar el coche
 for (const run of RAILS) for (let i = 1; i < run.length; i++) addSegment(world, run[i - 1], run[i], { thick: 0.15, tall: 1.4, friction: 0.1 });
 for (const run of TYRE_WALLS) for (let i = 1; i < run.length; i++) addSegment(world, run[i - 1], run[i], { thick: 0.38, tall: 0.75, friction: 0.9 });
 for (const one of FLOODLIGHTS) world.createCollider(RAPIER.ColliderDesc.cylinder(3, 0.18).setTranslation(one.x, ground(one.x, one.z) + 3, one.z));
}

function addLoose(world) {
 const make = (list, shape) =>
  list.map((home) => {
   const body = world.createRigidBody(RAPIER.RigidBodyDesc.dynamic().setTranslation(home.x, home.y + shape.height / 2, home.z).setRotation(yaw(home.turn)).setLinearDamping(0.6).setAngularDamping(0.8).setCanSleep(true));
   const desc = (shape === CONE ? RAPIER.ColliderDesc.cone(shape.height / 2, shape.radius) : RAPIER.ColliderDesc.cylinder(shape.height / 2, shape.radius)).setMass(shape.mass).setFriction(0.7).setRestitution(0.2);
   world.createCollider(desc, body);
   body.sleep();
   return { body, home, shape };
  });
 return { stacks: make(HOME.stacks, STACK), cones: make(HOME.cones, CONE) };
}

function addCar(world) {
 const { box } = CAR;
 const body = world.createRigidBody(RAPIER.RigidBodyDesc.dynamic().setCanSleep(false).setAngularDamping(0.4).setCcdEnabled(true));
 // El centro de masas va bajo, a la altura de los ejes: así vuelca solo si se le busca
 const inertia = { x: (CAR.mass / 12) * (4 * box.y ** 2 + 4 * box.z ** 2), y: (CAR.mass / 12) * (4 * box.x ** 2 + 4 * box.z ** 2), z: (CAR.mass / 12) * (4 * box.x ** 2 + 4 * box.y ** 2) * 1.6 };
 const desc = RAPIER.ColliderDesc.cuboid(box.x, box.y, box.z).setTranslation(0, box.lift, 0).setMassProperties(CAR.mass, { x: 0, y: CAR.centre - box.lift, z: 0 }, inertia, { x: 0, y: 0, z: 0, w: 1 }).setFriction(0.5).setRestitution(0.1).setActiveEvents(RAPIER.ActiveEvents.CONTACT_FORCE_EVENTS).setContactForceEventThreshold(2000);
 const chassis = world.createCollider(desc, body);
 const vehicle = world.createVehicleController(body);
 vehicle.indexUpAxis = 1;
 vehicle.setIndexForwardAxis = 2;
 CAR.wheels.forEach(([x, z], i) => {
  vehicle.addWheel({ x, y: CAR.connect, z }, { x: 0, y: -1, z: 0 }, { x: -1, y: 0, z: 0 }, CAR.rest, CAR.radius);
  const { suspension, side } = CAR;
  vehicle.setWheelSuspensionStiffness(i, suspension.stiffness);
  vehicle.setWheelSuspensionCompression(i, suspension.compression);
  vehicle.setWheelSuspensionRelaxation(i, suspension.relaxation);
  vehicle.setWheelMaxSuspensionTravel(i, suspension.travel);
  vehicle.setWheelMaxSuspensionForce(i, suspension.force);
  vehicle.setWheelFrictionSlip(i, i < 2 ? CAR.grip.front : CAR.grip.rear);
  vehicle.setWheelSideFrictionStiffness(i, i < 2 ? side.front : side.rear);
 });
 return { body, chassis, vehicle, inertia };
}

export async function createPhysics() {
 await RAPIER.init();
 const world = new RAPIER.World({ x: 0, y: -GRAVITY, z: 0 });
 world.timestep = STEP;
 addGround(world);
 addScenery(world);
 const loose = addLoose(world);
 const car = addCar(world);
 const events = new RAPIER.EventQueue(true);
 const state = { input: 0, steer: 0, slip: 0, speed: 0, grounded: 0, handbrake: false, drift: 0, side: 0, keep: 0 };
 const forward = { x: 0, y: 0, z: 0 };

 // Mando: throttle y brake de 0 a 1, right de -1 (izquierda) a 1 (derecha), handbrake verdadero o falso.
 // Rapier gira a la izquierda con ángulo positivo: por dentro el volante, el derrape y el giro van con la izquierda en positivo
 function control({ throttle, brake, right, handbrake }) {
  const { vehicle, body } = car, steer = -right;
  const speed = vehicle.currentVehicleSpeed();
  const reach = Math.min(CAR.steer.low, Math.atan((WHEELBASE * CAR.steer.grip) / Math.max(1, speed * speed)) * CAR.steer.extra);
  const rate = (steer * state.input > 0 && Math.abs(steer) > Math.abs(state.input) ? CAR.steer.rate : CAR.steer.back) * STEP;
  state.input += Math.max(-rate, Math.min(rate, steer - state.input));
  state.steer = state.input * reach;
  let engine = 0, braking = 0;
  if (throttle > 0) engine = speed < -1 ? 0 : CAR.engine * throttle;
  if (throttle > 0 && speed < -1) braking = CAR.brake;
  if (brake > 0) {
   if (speed > 1) braking = CAR.brake * brake;
   else engine = -CAR.reverse * brake;
  }
  state.handbrake = handbrake;
  const { drift } = CAR;
  state.drift = handbrake ? Math.min(1, state.drift + drift.rise * STEP) : Math.max(0, state.drift - drift.fade * STEP);
  const loose = state.drift;
  // El derrape va hacia donde se giraba al tirar del freno de mano
  if (!loose) state.side = 0;
  else if (!state.side) {
   state.side = Math.sign(steer) || Math.sign(state.slip);
   state.keep = Math.abs(speed) * drift.keep;
  }
  for (let i = 0; i < 4; i++) {
   const front = i < 2;
   vehicle.setWheelSteering(i, front ? state.steer : 0);
   vehicle.setWheelEngineForce(i, front ? 0 : engine);
   vehicle.setWheelBrake(i, braking + (!front && handbrake ? CAR.handbrake : 0));
   const grip = front ? CAR.grip.front : CAR.grip.rear;
   vehicle.setWheelFrictionSlip(i, grip + ((front ? drift.nose : drift.grip) - grip) * loose);
   vehicle.setWheelSideFrictionStiffness(i, front ? CAR.side.front + (drift.front - CAR.side.front) * loose : CAR.side.rear + (drift.side - CAR.side.rear) * loose);
  }
  if (state.side && loose > 0.05) hold(steer, throttle, loose);
  // Resistencia del aire: marca la punta sin tener que limitarla a mano
  const v = body.linvel(), drag = CAR.drag * Math.hypot(v.x, v.y, v.z);
  body.addForce({ x: -v.x * drag, y: -v.y * drag, z: -v.z * drag }, true);
 }

 // Con la trasera suelta el coche no se sostiene solo: un par lleva el ángulo hacia el que pide el volante y el empuje del motor sigue al morro
 function hold(steer, throttle, loose) {
  const { drift } = CAR, { body } = car;
  const wanted = Math.sign(steer) === state.side ? drift.open : steer === 0 ? drift.still : drift.close;
  // Al soltar, la marcha alcanza al morro más deprisa de lo que el ángulo se cierra: el coche sigue girando hacia la curva y no da un bandazo al otro lado
  const free = state.handbrake, follow = free ? drift.follow : drift.catch;
  // El giro del coche es el de la marcha más lo que falte para llegar al ángulo que se pide
  const aim = free ? state.side * wanted : 0, w = body.angvel();
  const spin = state.slip * follow + (free ? drift.pull : drift.settle) * (aim - state.slip);
  body.setAngvel({ x: w.x, y: w.y + (spin - w.y) * Math.min(1, drift.calm * STEP) * loose, z: w.z }, true);
  // La trasera casi no agarra: la marcha va girando hacia el morro poco a poco, sin frenar de lado como haría el neumático
  const v = body.linvel(), flat = Math.hypot(v.x, v.z);
  if (flat < 1) return;
  const bend = state.slip * follow * STEP * loose, c = Math.cos(bend), s = Math.sin(bend);
  // Con gas conserva casi toda la velocidad con la que entró, y la va perdiendo despacio
  state.keep *= 1 - drift.wear * STEP;
  const speed = throttle ? flat + Math.max(0, Math.min(drift.push * STEP, state.keep - flat)) * throttle * loose : flat;
  const x = (v.x * c + v.z * s) / flat, z = (-v.x * s + v.z * c) / flat;
  body.setLinvel({ x: x * speed, y: v.y, z: z * speed }, true);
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
  return hits;
 }

 // Deja el coche quieto en un punto de la pista, mirando hacia «heading», a la altura a la que se apoya: así no cae ni bota al aparecer
 let rest = 0.25;
 function place({ x, z, heading }) {
  const { body } = car;
  body.setTranslation({ x, y: ground(x, z) + LIFT + rest, z }, true);
  body.setRotation(yaw(heading), true);
  body.setLinvel({ x: 0, y: 0, z: 0 }, true);
  body.setAngvel({ x: 0, y: 0, z: 0 }, true);
  state.input = state.steer = 0;
 }
 place(GRID_SPOT);
 for (let i = 0; i < 90; i++) step({ throttle: 0, brake: 0, right: 0, handbrake: false });
 rest = car.body.translation().y - ground(GRID_SPOT.x, GRID_SPOT.z) - LIFT;

 function resetLoose() {
  for (const one of [...loose.stacks, ...loose.cones]) {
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
  const hit = world.castRay(ray, length, true, undefined, undefined, car.chassis, car.body, (collider) => !collider.parent());
  return hit ? hit.timeOfImpact / length : 1;
 }

 const free = () => {
  events.free();
  world.free();
 };
 return { world, car, loose, state, step, place, resetLoose, reach, free };
}

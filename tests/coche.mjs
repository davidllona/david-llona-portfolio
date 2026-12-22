// El coche sin navegador, a pasos fijos: cómo asienta al caer, si el chasis toca el suelo, cuánto cabecea y si se clava en alguna parte
// node tests/coche.mjs [--json]
import { LEAP, LIFT, SAMPLES, across, nearest, sampleAt, HALF } from "../src/worlds/cosmic/circuit/track.js";
import { ground } from "../src/worlds/cosmic/layout.js";
import { STEP, createPhysics } from "../src/worlds/cosmic/circuit/physics.js";
import { randomFrom } from "../src/kit/geometry.js";

const sim = await createPhysics();
const { body, chassis } = sim.car;
let field = null;
sim.world.forEachCollider((one) => (field ??= one.parent() ? null : one));
const idle = { throttle: 0, brake: 0, right: 0, handbrake: false };
const up = () => { const q = body.rotation(); return 1 - 2 * (q.x * q.x + q.z * q.z); };
const pitch = () => { const q = body.rotation(); return (Math.asin(Math.max(-1, Math.min(1, 2 * (q.w * q.x - q.y * q.z)))) * 180) / Math.PI; };
// El cabeceo que cuenta es el del coche sobre la cuesta que pisa: en una rampa, ir inclinado es ir bien
const lean = () => { const p = body.translation(), h = heading(), reach = 1.3, rise = ground(p.x + Math.sin(h) * reach, p.z + Math.cos(h) * reach) - ground(p.x - Math.sin(h) * reach, p.z - Math.cos(h) * reach); return pitch() + (Math.atan2(rise, reach * 2) * 180) / Math.PI; };
const heading = () => { const q = body.rotation(); return Math.atan2(2 * (q.x * q.z + q.w * q.y), 1 - 2 * (q.x * q.x + q.y * q.y)); };
const scrapes = () => { let touching = false; sim.world.contactPair(chassis, field, (manifold) => { for (let i = 0; i < manifold.numContacts(); i++) touching ||= manifold.contactDist(i) < 0.005; }); return touching; };
// Contra un muro, un guardarraíl o una pila de neumáticos: esos frenazos son de verdad
const bumps = () => { let any = false; sim.world.contactPairsWith(chassis, (one) => (any ||= one !== field && one.handle !== field.handle)); return any; };
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const launch = (s, speed, side = 0, turn = 0) => {
 const one = sampleAt(s), at = across(one, side), h = one.heading + turn;
 sim.place({ x: at.x, z: at.z, heading: h });
 body.setLinvel({ x: Math.sin(h) * speed, y: 0, z: Math.cos(h) * speed }, true);
};

function drop(height) {
 launch(20, 0);
 for (let i = 0; i < 60; i++) sim.step(idle);
 const rest = body.translation().y, p = body.translation();
 body.setTranslation({ x: p.x, y: rest + height, z: p.z }, true);
 const track = [];
 for (let i = 0; i < 300; i++) { sim.step(idle); track.push(body.translation().y - rest); }
 let peaks = 0, settled = 0, deepest = 0;
 for (let i = 1; i < track.length - 1; i++) {
  if (track[i] > 0.01 && track[i] >= track[i - 1] && track[i] > track[i + 1] && i > 5) peaks += 1;
  if (Math.abs(track[i]) > 0.01) settled = i;
  deepest = Math.min(deepest, track[i]);
 }
 return { rebotes: peaks, asienta: +(settled * STEP).toFixed(2), hunde: +(-deepest * 100).toFixed(1) };
}

let hint = null;
function pilot(grip) {
 const p = body.translation(), v = body.linvel(), speed = Math.hypot(v.x, v.z);
 let near = nearest(p.x, p.z, hint);
 if (near.distance > HALF * 2) near = nearest(p.x, p.z);
 hint = near.s;
 const aim = sampleAt(near.s + 4 + speed * 0.35), error = wrap(Math.atan2(aim.x - p.x, aim.z - p.z) - heading());
 let bend = 0;
 for (let k = 4; k < 30; k += 2) bend = Math.max(bend, Math.abs(sampleAt(near.s + k + speed * 0.4).curve));
 const limit = Math.min(50, Math.sqrt(grip / Math.max(bend, 1e-3)));
 return { right: Math.max(-1, Math.min(1, -error * 2.2)), throttle: Number(speed < limit), brake: Number(speed > limit + 2), handbrake: false };
}

function laps(count, grip) {
 launch(-9, 0);
 hint = null;
 const out = { roces: 0, saltos: [], salidas: [], vueltas: [], cabeceo: 0 };
 let time = 0, lap = 0, last = null, crossed = 0, still = 0, air = 0;
 while (crossed <= count && time < 400) {
  sim.step(pilot(grip));
  time += STEP;
  if (scrapes()) out.roces += 1;
  out.cabeceo = Math.max(out.cabeceo, sim.state.grounded === 4 ? Math.abs(lean()) : 0);
  still = sim.state.speed < 1.5 && time > 3 ? still + STEP : 0;
  // Contra un muro no sabe salir: cuenta como salida de pista y sigue desde ahí
  if (still > 2) { out.salidas.push(hint); launch(hint, 5); still = 0; }
  if (!sim.state.grounded) air += STEP;
  else {
   if (air > 0.2) out.saltos.push({ s: hint, aire: +air.toFixed(2), caida: +sim.state.landed.toFixed(1) });
   air = 0;
  }
  if (last !== null && last > SAMPLES.length - 60 && hint < 60) { if (crossed) out.vueltas.push(+(time - lap).toFixed(1)); lap = time; crossed += 1; }
  last = hint;
 }
 out.cabeceo = +out.cabeceo.toFixed(1);
 return out;
}

// Cae sobre la recta desde «height», con el morro inclinado «nose» grados y a «speed» m/s. El suelo que se pierde bajo el chasis es el que lo clava
function dive({ height, nose, speed, roll = 0 }) {
 launch(-6, speed);
 for (let i = 0; i < 5; i++) sim.step(idle);
 const h = sampleAt(-6).heading, half = (deg) => (deg * Math.PI) / 360, p = body.translation();
 const [cx, sx, cy, sy, cz, sz] = [Math.cos(half(nose)), Math.sin(half(nose)), Math.cos(h / 2), Math.sin(h / 2), Math.cos(half(roll)), Math.sin(half(roll))];
 body.setRotation({ x: sx * cy * cz + cx * sy * sz, y: cx * sy * cz - sx * cy * sz, z: cx * cy * sz - sx * sy * cz, w: cx * cy * cz + sx * sy * sz }, true);
 body.setTranslation({ ...p, y: p.y + height }, true);
 body.setAngvel({ x: 0, y: 0, z: 0 }, true);
 const seen = { roces: 0, rebotes: 0, pierde: 0, sube: 0, vuelca: 0, quieto: 0 };
 let touched = false, wasUp = false, tilt = 1, calm = 0;
 for (let i = 0; i < 150; i++) {
  sim.step({ ...idle, throttle: 0.5 });
  const v = body.linvel(), flat = Math.hypot(v.x, v.z), p = body.translation();
  if (nearest(p.x, p.z).distance > 2.5) break;
  const down = sim.state.grounded > 0 || scrapes();
  if (scrapes()) seen.roces += 1;
  touched ||= down;
  if (!touched) continue;
  if (!sim.state.grounded && !wasUp) seen.rebotes += 1;
  wasUp = !sim.state.grounded;
  if (i < 90) seen.pierde = Math.max(seen.pierde, speed - flat);
  seen.sube = Math.max(seen.sube, v.y);
  tilt = Math.min(tilt, up());
  if (Math.abs(v.y) > 0.15 || Math.abs(body.angvel().x) + Math.abs(body.angvel().z) > 0.3) calm = i;
 }
 seen.quieto = calm * STEP;
 seen.vuelca = (Math.acos(Math.max(-1, tilt)) * 180) / Math.PI;
 return seen;
}
const DIVES = [0.6, 1.4].flatMap((height) => [-22, -10, 12, 25].flatMap((nose) => [12, 30, 48].flatMap((speed) => [0, 14].map((roll) => ({ height, nose, speed, roll })))));
function dives() {
 const all = DIVES.map(dive), most = (key) => +Math.max(...all.map((one) => one[key])).toFixed(1), mean = (key) => +(all.reduce((sum, one) => sum + one[key], 0) / all.length).toFixed(2);
 return { "chasis en el suelo (pasos)": mean("roces"), "rebotes (media/peor)": [mean("rebotes"), most("rebotes")], "pierde m/s (media/peor)": [mean("pierde"), most("pierde")], "sale a m/s": most("sube"), "inclinación peor": most("vuelca"), "se calma en s (media/peor)": [mean("quieto"), most("quieto")] };
}

// Los dos saltos a varias velocidades, rectos y algo cruzados
function jumps() {
 const seen = [];
 for (const from of [446, 170]) for (const speed of [22, 30, 38, 46, 54]) for (const turn of [0, 0.06]) for (const handbrake of [false, true]) {
  launch(from, speed, 0, turn);
  hint = from;
  const one = { roces: 0, rebotes: 0, tilt: 1, below: 0 };
  let landed = false, wasUp = false;
  for (let i = 0; i < 200; i++) {
   sim.step({ ...idle, throttle: handbrake ? 0 : 1, handbrake: handbrake && i > 20 && i < 50 });
   const near = nearest(body.translation().x, body.translation().z);
   // Más allá de la bajada empieza otra cosa (el peralte, la curva): ya no es el salto
   if (near.distance > 4 || (near.s - from + SAMPLES.length) % SAMPLES.length > 72) break;
   if (scrapes()) one.roces += 1;
   if (sim.state.landed) landed = true;
   else if (landed && !sim.state.grounded && !wasUp) one.rebotes += 1;
   wasUp = !sim.state.grounded;
   one.tilt = Math.min(one.tilt, up());
   const p = body.translation();
   one.below = Math.max(one.below, ground(p.x, p.z) + LIFT - p.y);
  }
  seen.push(one);
 }
 return { "chasis en el suelo (pasos)": seen.reduce((sum, one) => sum + one.roces, 0), "rebotes": seen.reduce((sum, one) => sum + one.rebotes, 0), "inclinación peor": +((Math.acos(Math.min(...seen.map((one) => one.tilt))) * 180) / Math.PI).toFixed(0), "bajo el asfalto (cm)": +(100 * Math.max(...seen.map((one) => one.below))).toFixed(0) };
}

// El salto grande como lo hace quien conduce: apunta desde la rampa a donde va a caer y en el aire toca lo que diga «air».
// Clavarse es perder de golpe más de la mitad de la velocidad al tocar suelo
const TOP = 51;
function leap(speed, air) {
 const from = sampleAt(LEAP.from + 4), to = sampleAt(LEAP.lip + Math.max(6, Math.min(34, speed * 0.62))), aim = Math.atan2(to.x - from.x, to.z - from.z);
 sim.place({ x: from.x, z: from.z, heading: aim });
 body.setLinvel({ x: Math.sin(aim) * speed, y: 0, z: Math.cos(aim) * speed }, true);
 hint = LEAP.from;
 const seen = { metros: 0, limpio: false, lado: 0, rebotes: 0, clavado: false, bajo: 0 };
 let off = null, landed = null, wasUp = false;
 for (let i = 0; i < 300; i++) {
  const p = body.translation(), v = body.linvel(), near = nearest(p.x, p.z), flat = Math.hypot(v.x, v.z);
  if (landed !== null && near.s > LEAP.to) break;
  const flying = !sim.state.grounded && near.s >= LEAP.lip - 2;
  if (flying && !off) off = { x: p.x, z: p.z };
  sim.step(flying ? { ...idle, ...air } : landed === null ? { ...idle, throttle: Number(flat < speed) } : { ...pilot(13), throttle: 0.5, brake: 0 });
  const at = body.translation(), after = body.linvel();
  seen.bajo = Math.max(seen.bajo, ground(at.x, at.z) + LIFT - at.y);
  if (off && landed === null && sim.state.touch) {
   landed = i;
   Object.assign(seen, { metros: +Math.hypot(at.x - off.x, at.z - off.z).toFixed(1), limpio: sim.state.touch > 0, lado: +nearest(at.x, at.z).side.toFixed(1), sale: flat });
  }
  if (landed === null) continue;
  if (!sim.state.grounded && !wasUp) seen.rebotes += 1;
  wasUp = !sim.state.grounded;
  if (i - landed < 30) seen.clavado ||= Math.hypot(after.x, after.z) < seen.sale * 0.5;
 }
 seen.bajo = +(seen.bajo * 100).toFixed(0);
 delete seen.sale;
 return seen;
}
const AIR = { "sin tocar nada": {}, "morro arriba": { throttle: 1 }, "morro abajo": { brake: 1 } };
const leaps = () => Object.fromEntries([20, 30, 40, TOP].flatMap((speed) => Object.entries(AIR).map(([name, air]) => [`${speed === TOP ? "a tope" : `${speed} m/s`}, ${name}`, leap(speed, air)])));

// Boca abajo y quieto: cuánto tarda en ponerse de pie él solo
function upturned() {
 launch(20, 0);
 for (let i = 0; i < 30; i++) sim.step(idle);
 const p = body.translation();
 body.setTranslation({ ...p, y: p.y + 1.2 }, true);
 body.setRotation({ x: 0, y: 0, z: 1, w: 0 }, true);
 let time = 0, under = false;
 while (time < 6 && !(under && up() > 0.9)) { sim.step(idle); time += STEP; under ||= up() < 0; }
 return +time.toFixed(2);
}

// Desde el principio de la recta de meta, que es la única donde cabe la frenada entera sin llegar a la curva
function hardBrake(speed) {
 launch(-26, speed);
 let nose = 0;
 for (let i = 0; i < 20; i++) sim.step({ ...idle, brake: 0 });
 const flat = pitch();
 for (let i = 0; i < 150; i++) { sim.step({ ...idle, brake: 1 }); nose = Math.max(nose, Math.abs(pitch() - flat)); }
 return +nose.toFixed(1);
}

function kerb(speed) {
 const inside = SAMPLES.find((one) => one.s > 150 && Math.abs(one.curve) > 0.03);
 launch(inside.s - 6, speed, 0, -Math.sign(inside.curve) * -0.35);
 let scraped = 0, high = 0;
 const base = body.translation().y;
 for (let i = 0; i < 120; i++) { sim.step({ ...idle, throttle: 0.4 }); if (scrapes()) scraped += 1; const p = body.translation(); high = Math.max(high, p.y - ground(p.x, p.z) - LIFT); }
 return { roces: scraped, sube: +(high - base).toFixed(2) };
}

// A plomo y a toda velocidad contra el suelo: si fuera fino, saldría por debajo
function plunge(fall) {
 launch(10, 40);
 const p = body.translation();
 body.setTranslation({ ...p, y: p.y + 6 }, true);
 body.setLinvel({ ...body.linvel(), y: -fall }, true);
 let deepest = 0;
 for (let i = 0; i < 60; i++) { sim.step(idle); const at = body.translation(); deepest = Math.max(deepest, ground(at.x, at.z) + LIFT - at.y); }
 return { "bajo el asfalto (cm)": +(deepest * 100).toFixed(0), "acaba encima": body.translation().y > -0.2 };
}

// Alguien que conduce fatal: mandos al azar por toda la explanada. Cuenta clavadas (gas a fondo y sin moverse, lejos de un muro),
// botes seguidos en llano y veces que el coche queda por debajo del suelo
function monkey(minutes, seed) {
 const random = randomFrom(seed);
 launch(0, 0);
 let bobs = 0, sign = 0, swing = 0, snags = 0, quiet = 0;
 const past = [];
 let hold = 0, controls = idle, stuck = 0, stuckTimes = 0, below = 0, hops = 0, airborne = false, flips = 0, flipped = 0, since = 0;
 const spots = [];
 for (let i = 0; i < minutes * 3600; i++) {
  if (hold-- <= 0) { hold = 20 + random() * 80; controls = { throttle: random() < 0.8 ? 1 : 0, brake: random() < 0.12 ? 1 : 0, right: (random() - 0.5) * 2.4 > 0.5 ? 1 : random() < 0.4 ? -1 : 0, handbrake: random() < 0.12 }; }
  sim.step(controls);
  const p = body.translation(), v = body.linvel(), floor = ground(p.x, p.z) + LIFT;
  if (p.y < floor - 0.15) below += 1;
  const flat = Math.hypot(v.x, v.z);
  // Un bote: con las ruedas en el suelo llano, la velocidad vertical cambia de signo con más de 0,25 m/s
  const rise = v.y;
  if (sim.state.grounded >= 2 && Math.abs(rise) > 0.25 && Math.sign(rise) !== sign) { if (i - swing < 40 && quiet < 0) bobs += 1; sign = Math.sign(rise); swing = i; }
  // Un enganchón: el chasis roza el suelo, sin muro cerca, y pierde de golpe más de 5 m/s
  past.push(flat);
  if (bumps()) quiet = 20;
  if (past.length > 7) past.shift();
  if (--quiet < 0 && past[0] - flat > 5 && scrapes() && nearest(p.x, p.z).distance < 5.5) { snags += 1; quiet = 60; }
  stuck = controls.throttle && !controls.brake && flat < 0.4 && scrapes() ? stuck + 1 : 0;
  if (stuck === 90) { stuckTimes += 1; spots.push(nearest(p.x, p.z)); }
  since += 1;
  if (!sim.state.grounded && !airborne) { if (since < 40) hops += 1; since = 0; }
  airborne = !sim.state.grounded;
  flipped = up() < 0.2 ? flipped + 1 : 0;
  if (flipped === 90) flips += 1;
  if (stuck > 200 || flipped > 120 || (flat < 0.5 && i % 600 === 0)) { launch(Math.floor(random() * SAMPLES.length), 0); stuck = flipped = 0; }
 }
 return { clavadas: stuckTimes, enganchones: snags, balanceos: bobs, bajoSuelo: below, botes: hops, vuelcos: flips };
}

const report = {
 "caída de 0,3 m": drop(0.3), "caída de 1 m": drop(1), "caída de 2 m": drop(2),
 "vueltas (prudente)": laps(2, 9), "vueltas (rápido)": laps(2, 13),
 "aterrizajes torcidos (48)": dives(),
 "los dos saltos (40)": jumps(),
 "salto grande": leaps(),
 "boca abajo, se endereza en s": upturned(),
 "frenada desde 45 m/s (grados de cabeceo)": hardBrake(45),
 "contra el suelo a 60 m/s": plunge(60),
 "piano a 20 m/s": kerb(20), "piano a 35 m/s": kerb(35),
 "al azar, 10 min": [0.11, 0.37, 0.59, 0.83].map((seed) => monkey(2.5, seed)),
};
if (process.argv.includes("--json")) process.stdout.write(JSON.stringify(report));
else for (const [name, value] of Object.entries(report)) {
 if (name !== "salto grande") console.log(name.padEnd(42), JSON.stringify(value));
 else for (const [each, seen] of Object.entries(value)) console.log(`salto grande, ${each}`.padEnd(42), JSON.stringify(seen));
}

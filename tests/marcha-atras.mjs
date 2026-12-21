// Una vuelta entera marcha atrás sin navegador, con la física de verdad: node tests/marcha-atras.mjs
import { LENGTH, nearest, sampleAt } from "../src/worlds/cosmic/circuit/track.js";
import { createLaps } from "../src/worlds/cosmic/circuit/laps.js";
import { STEP, createPhysics } from "../src/worlds/cosmic/circuit/physics.js";

const sim = await createPhysics();
const { body } = sim.car;
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const heading = () => { const q = body.rotation(); return Math.atan2(2 * (q.x * q.z + q.w * q.y), 1 - 2 * (q.x * q.x + q.y * q.y)); };
let bad = 0;
const check = (ok, text) => { console.log(`${ok ? "OK" : "MAL"} ${text}`); if (!ok) bad += 1; };

// «way» 1 recorre el circuito en su sentido y -1 al revés; el culo del coche siempre va delante
function drive(way, { most = 200, forward = null } = {}) {
 const start = sampleAt(20), laps = createLaps();
 sim.place({ x: start.x, z: start.z, heading: start.heading + (way > 0 ? Math.PI : 0) });
 laps.begin(0);
 laps.update(start.x, start.z, 0);
 let hint = 20, went = 0;
 for (let time = 0; time < most; time += STEP) {
  const p = body.translation(), near = nearest(p.x, p.z, hint), speed = sim.state.speed;
  went += ((near.s - hint + LENGTH * 1.5) % LENGTH) - LENGTH / 2;
  hint = near.s;
  const ahead = forward && went * way > forward.at && went * way < forward.at + forward.metres && !forward.done;
  const aim = sampleAt(near.s + way * (5 + Math.abs(speed) * 0.45)), error = wrap(Math.atan2(aim.x - p.x, aim.z - p.z) - heading() - Math.PI);
  let bend = 0;
  for (let k = 2; k < 26; k += 2) bend = Math.max(bend, Math.abs(sampleAt(near.s + way * k).curve));
  const limit = Math.min(15, Math.sqrt(7 / Math.max(bend, 1e-3)));
  if (ahead) forward.until ??= time + forward.seconds;
  const push = forward?.until && time < forward.until;
  sim.step({ throttle: Number(push || -speed > limit + 2), brake: Number(!push && -speed < limit), right: push ? 0 : Math.max(-1, Math.min(1, error * 2)), handbrake: false });
  const q = body.translation();
  laps.update(q.x, q.z, time);
  if (laps.reverse(q.x, q.z, sim.state.speed)) return { time, went: Math.abs(went) };
 }
 return { time: null, went: Math.abs(went) };
}

for (const way of [1, -1]) {
 const one = drive(way);
 check(one.time !== null && Math.abs(one.went - LENGTH) < 8, `la vuelta marcha atrás cuenta ${way > 0 ? "en el sentido de la carrera" : "en el contrario"} (${one.went.toFixed(0)} de ${LENGTH} m en ${one.time?.toFixed(0)} s)`);
}
const broken = drive(1, { forward: { at: 300, metres: 40, seconds: 4 } });
check(broken.time === null || broken.went > LENGTH + 150, `si a mitad se va hacia delante, vuelve a empezar (${broken.went.toFixed(0)} m)`);

const walk = (speed) => {
 const laps = createLaps();
 let hits = 0;
 for (let s = 0; s <= LENGTH * 1.5; s += 0.5) { const at = sampleAt(s); if (laps.reverse(at.x, at.z, speed)) hits += 1; }
 return hits;
};
check(walk(20) === 0 && walk(-8) === 1, "una vuelta hacia delante no da nada y marcha atrás solo avisa una vez por vuelta");
sim.free();
process.exit(bad ? 1 : 0);

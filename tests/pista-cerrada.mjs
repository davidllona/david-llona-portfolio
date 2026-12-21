// El coche contra la barrera por los dos lados en toda la vuelta, a varias velocidades y ángulos: no puede acabar al otro lado. Tarda minuto y medio
// node tests/pista-cerrada.mjs
import { LENGTH, RAIL, across, nearest, sampleAt } from "../src/worlds/cosmic/circuit/track.js";
import { createPhysics } from "../src/worlds/cosmic/circuit/physics.js";

const EVERY = 7, STEPS = 140;
const sim = await createPhysics();
const { body } = sim.car;
const escapes = [];
let tries = 0;
for (let s = 0; s < LENGTH; s += EVERY) for (const side of [1, -1]) for (const speed of [28, 42, 54]) for (const angle of [0.35, 0.8, 1.4]) for (const drifting of [false, true]) {
 const one = sampleAt(s), heading = one.heading - side * angle, at = across(one, side * (drifting ? -2 : 1));
 sim.place({ x: at.x, z: at.z, heading });
 body.setLinvel({ x: Math.sin(heading) * speed, y: 0, z: Math.cos(heading) * speed }, true);
 tries += 1;
 for (let i = 0; i < STEPS; i++) {
  sim.step({ throttle: 1, brake: 0, right: drifting ? side : 0, handbrake: drifting && i < 40 });
  const p = body.translation();
  if (nearest(p.x, p.z).distance < RAIL + 0.2) continue;
  escapes.push(`metro ${s}, lado ${side}, ${speed} m/s, ángulo ${angle}${drifting ? ", derrapando" : ""}`);
  break;
 }
}
console.log(`${escapes.length ? "MAL" : "OK"} ${escapes.length} salidas en ${tries} embestidas`);
escapes.slice(0, 20).forEach((one) => console.log(`  ${one}`));
sim.free();
process.exit(escapes.length ? 1 : 0);

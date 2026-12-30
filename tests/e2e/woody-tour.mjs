import { open, check, wait, out } from "./common.mjs";
import { living } from "../../src/worlds/living/layout.js";
import { distanceTo } from "../../src/worlds/collision.js";
import { MOVING, SOFT } from "./solid-meshes.mjs";

// Puntos de la piel de Woody dentro de un sólido a partir de los que ya no es un roce de la cola
const THROUGH = 8;
const NOT_SOLID = /^(agua d|polvo d|humo d|hojas que|luciérnagas|línea de tres)|puerta de la pista/;

const SECONDS = Number(process.argv.find((arg) => /^\d+$/.test(arg)) ?? 210);
// «lejos» pasa por lo que la vuelta de siempre deja fuera: la nave, el jardín japonés, los trofeos, la orilla y el mar, el trineo y lo alto de la cascada
const FAR = [
 [4.6, 4.4, 0, "junto a la nave"], [6.2, -1, 0, "rodeando la plataforma"], [2.5, -6, 0, "detrás de la nave"], [-5.6, -2.5, 0, "al otro lado de la nave"], [-5.4, 3.5, 0, "cerrando la vuelta a la nave"], [0, 7.5, 0, "cohete"],
 [9, 11, 1, "hacia el jardín japonés"], [13.2, 12.2, 0, "ante el torii"], [16.6, 14.6, 0, "bajo el torii"], [17.8, 12.2, 0, "hacia el puente del jardín"], [19, 12.4, 0, "pie del puente del jardín"], [19, 23.6, 0, "puente del jardín"], [23.6, 23.2, 0, "entre los farolillos"], [24.8, 18.2, 0, "ante la casa de té"], [23.6, 23.2, 0, "vuelta"], [19, 23.6, 0, "otra vez al puente"], [19, 12.4, 0, "puente del jardín, de vuelta"], [17.5, 2.2, 1, "hacia el río"],
 [21.6, 4.6, 0, "orilla del río"], [27.6, 4.2, 0, "vadeando el río"], [33.5, 1.8, 0, "Contacto"], [36.6, 0.6, 0, "rodeando el cartel"], [36.4, -3.4, 0, "hacia los trofeos"], [33.4, -4.2, 0, "ante los trofeos"], [37.6, -4.4, 0, "junto a la tarima"], [41.5, -2, 1, "orilla este"], [43.6, -1.6, 0, "con el agua por las patas"], [40, -0.4, 0, "saliendo del mar"],
 [33.5, 1.8, 0, "vuelta por Contacto"], [27.6, 1.0, 0, "puente, lado este"], [18.6, -0.5, 1, "cruzando el puente"], [5.4, 1, 1, "cruce este"], [3.8, 7.2, 0, "por delante de la nave"], [-5.6, 6.2, 0, "por delante de la nave"], [-5.2, 0.3, 1, "cruce oeste"], [-9.6, -2.2, 0, "rodeando el farol"], [-10.5, -9.5, 1, "senda norte"], [-14.5, -14, 0, "pie de la rampa"],
 [-19.6, -18.2, 0, "trineo, abajo"], [-21.4, -16.8, 0, "trineo"], [-26.8, -17.4, 0, "trineo"], [-32.3, -18.9, 0, "trineo, la salida"], [-35.3, -23, 0, "trineo, arriba"], [-33, -28.3, 0, "trineo"], [-28, -30.3, 0, "trineo"], [-22.7, -27.7, 0, "trineo"], [-21.9, -22.5, 0, "trineo"], [-19.7, -20.4, 0, "trineo, la curva"], [-14.5, -14, 0, "vuelta al pie de la rampa"],
 [-7.6, -22.5, 0, "rampa arriba"], [-3, -25, 0, "meseta"], [3, -21.4, 0, "hacia el manantial"], [7, -19.6, 0, "sobre la cascada"], [9.6, -20.6, 0, "cruzando el arroyo de la meseta"], [3, -21.4, 0, "vuelta"], [-3, -25, 0, "rampa"], [-7.6, -22.5, 0, "rampa, arriba"], [-14.5, -14, 0, "rampa abajo"],
];
const TOUR = process.argv.includes("lejos") ? FAR : [
 [-5.2, 0.3, 0, "cruce oeste"], [-19, 0.4, 1, "plaza de proyectos"], [-22.3, -4.6, 0, "junto al pozo"], [-26.8, -4.8, 0, "rodeando el pozo"], [-24.5, -6.3, 0, "entre el pozo y el tablón"],
 [-18, -5.5, 0, "entre las casas"], [-17.5, 0.5, 0, "plaza"], [-24.5, 5, 0, "jardín del laboratorio"], [-21.8, 8.6, 0, "entre los tótems"], [-16.7, 9.9, 0, "por fuera del seto"], [-12.4, 8.4, 0, "bajo la casa naranja"], [-10.2, 6, 1, "subiendo a la hierba"], [-12, 2, 1, "hierba"],
 [-9.6, -2.2, 0, "rodeando el farol"], [-10.5, -9.5, 0, "senda norte"], [-14.5, -14, 0, "pie de la rampa"], [-7.6, -22.5, 0, "rampa arriba"], [-3, -25, 0, "meseta"], [1.5, -24.2, 0, "casa del árbol"], [4.6, -23.6, 0, "junto a la casa del árbol"],
 [10, -23.2, 1, "senda de la meseta"], [18.5, -21.6, 0, "observatorio"], [22.6, -22.6, 0, "rodeando el observatorio"], [12.5, -22.2, 1, "vuelta"], [3, -20.2, 0, "borde de la meseta (no se salta)"],
 [-3, -25, 0, "vuelta a la rampa"], [-7.6, -22.5, 0, "rampa, arriba"], [-14.5, -14, 0, "rampa abajo"], [-6, -9.5, 1, "hacia el estanque"], [4.5, -7.6, 0, "orilla del estanque"], [13.2, -7.4, 0, "rodeando el estanque"], [13.4, -13.4, 0, "orilla este"], [10.2, -14.3, 0, "contra la cascada, por el agua"], [13.6, -13.2, 0, "vuelta a la orilla"], [15.2, -11.2, 0, "rodeando"], [13.2, -7.4, 0, "vuelta"], [6, -6.2, 0, "orilla sur del estanque"],
 [5.4, 1, 0, "cruce este"], [17.5, 2.2, 1, "hacia el río"], [21.6, 4.6, 0, "orilla del río"], [27.6, 4.2, 0, "vadeando el río"], [33.5, 1.8, 0, "Contacto"], [36.2, 1.2, 0, "junto a los aparatos"],
 [27.6, 1.0, 0, "puente, lado este"], [18.6, -0.5, 0, "cruzando el puente"], [11.5, 9.8, 0, "rodeando la mesa del CV"], [5, 8.6, 1, "CV"], [0, 18.3, 0, "pistas"], [0.2, 21.4, 0, "puerta de la pista"], [3, 25, 1, "pista de baloncesto"], [0.2, 21.4, 0, "salida de la pista"], [-0.8, 17.4, 0, "por delante de la valla"], [-6.4, 18.6, 0, "esquina de la valla"], [-7.6, 24, 0, "entre las pistas"],
 [-17, 16.5, 0, "fútbol"], [-23, 23, 1, "campo de fútbol"], [-12, 12, 0, "senda sur"], [-9, 33, 1, "colina sur"], [-4, 40.2, 0, "playa"], [-5.8, 35.6, 0, "subiendo de la playa"], [-6.6, 28, 1, "otra vez entre las pistas"], [-6.4, 18.6, 0, "esquina de la valla"], [-0.8, 17.4, 0, "vuelta"], [0, 7.5, 0, "cohete"],
];

if (process.argv.includes("tramos")) {
 let from = [0, 7.5];
 for (const [x, z, , note] of TOUR) {
  const n = Math.ceil(Math.hypot(x - from[0], z - from[1]) / 0.3);
  let bad = null;
  for (let i = 1; i <= n && !bad; i++) {
   const px = from[0] + ((x - from[0]) * i) / n, pz = from[1] + ((z - from[1]) * i) / n;
   if (living.blocked(px, pz, 0)) bad = `terreno vedado en (${px.toFixed(1)}, ${pz.toFixed(1)}), altura ${living.height(px, pz).toFixed(2)}`;
   else if (living.colliders.some((c) => distanceTo(c, px, pz) < c.r + 0.2)) bad = `obstáculo en (${px.toFixed(1)}, ${pz.toFixed(1)})`;
  }
  if (bad) console.log(`tramo «${note}»: ${bad}`);
  from = [x, z];
 }
 process.exit(0);
}

const t = await open();
const { page } = t;
await t.enter();

const meshes = await t.evaluate(() => window.__world.probe.meshes());
await t.evaluate((solid) => window.__world.probe.voxels(solid, { low: 0.3 }), meshes.filter((m) => !m.skinned && !MOVING.test(m.label) && !SOFT.test(m.label) && !NOT_SOLID.test(m.label)).map((m) => m.id));
await t.evaluate(() => {
 const w = window.__world;
 w.tape = [];
 w.through = { n: 0, label: "" };
 let n = 0;
 const mul = (m, v) => [0, 1, 2, 3].map((r) => m[r] * v[0] + m[r + 4] * v[1] + m[r + 8] * v[2] + m[r + 12] * v[3]);
 const tick = () => {
  if (!w.tape) return;
  // La piel entera contra los sólidos cuesta: se mira una de cada tres muestras
  if (n % 9 === 0) {
   const worst = w.probe.bodyThrough().sort((a, b) => b[1] - a[1])[0];
   w.through = { n: worst?.[1] ?? 0, label: worst?.[0] ?? "" };
  }
  if (n++ % 3 === 0) {
   const p = w.woody.position, f = w.player.position, b = w.woodyBrain, height = w.world().height;
   const ax = -Math.sin(w.woody.facing) * 0.42, az = -Math.cos(w.woody.facing) * 0.42;
   const ground = Math.max((height(p.x + ax, p.z + az) + height(p.x - ax, p.z - az)) / 2, height(p.x, p.z));
   const c = w.camera;
   const v = mul(c.projectionMatrix.elements, mul(c.matrixWorldInverse.elements, [p.x, p.y + 0.5, p.z, 1]));
   const seen = v[3] > 0 && Math.abs(v[0] / v[3]) < 1 && Math.abs(v[1] / v[3]) < 1;
   w.tape.push({ t: performance.now(), x: p.x, y: p.y, z: p.z, ground, px: f.x, py: f.y, pz: f.z, clip: w.woodyClip(), rate: w.woodyRate(), speed: b.speed, moving: b.moving, mode: b.mode, posture: b.posture, jumps: b.jumps, seen, hidden: w.player.hidden, trail: b.trail.length, detour: !!b.detour, through: w.through.n, solid: w.through.label });
  }
  requestAnimationFrame(tick);
 };
 requestAnimationFrame(tick);
});

const held = new Set();
const press = async (want) => {
 for (const key of [...held]) if (!want.has(key)) (await page.keyboard.up(key), held.delete(key));
 for (const key of want) if (!held.has(key)) (await page.keyboard.down(key), held.add(key));
};
const started = Date.now();
const elapsed = () => (Date.now() - started) / 1000;
const legs = [];
let shot = 0;
const snap = async (label) => {
 const name = `woody-tour-${String(++shot).padStart(2, "0")}`;
 await page.screenshot({ path: `${out}${name}.jpg`, type: "jpeg", quality: 72 });
 return `${name} (${elapsed().toFixed(0)} s, ${label})`;
};
const frames = [];
let nextShot = 3, nextProof = 0, proofs = 0;
tour: for (let lap = 0; ; lap++) {
 for (const [x, z, run, note] of TOUR) {
  const from = elapsed();
  let arrived = false;
  while (elapsed() - from < 16) {
   if (elapsed() > SECONDS) break tour;
   const p = await t.evaluate(() => [window.__world.player.position.x, window.__world.player.position.z, window.__world.through.n]);
   if (p[2] >= THROUGH && elapsed() > nextProof) {
    await page.screenshot({ path: `${out}woody-tour-dentro-${String(++proofs).padStart(2, "0")}.jpg`, type: "jpeg", quality: 80 });
    nextProof = elapsed() + 2;
   }
   const dx = x - p[0], dz = z - p[1], d = Math.hypot(dx, dz);
   if (d < 0.9) { arrived = true; break; }
   const want = new Set();
   if (dz < -d * 0.38) want.add("KeyW"); else if (dz > d * 0.38) want.add("KeyS");
   if (dx < -d * 0.38) want.add("KeyA"); else if (dx > d * 0.38) want.add("KeyD");
   if (run) want.add("ShiftLeft");
   await press(want);
   if (elapsed() > nextShot) { frames.push(await snap(note)); nextShot += 6; }
   await wait(70);
  }
  legs.push({ note, arrived, seconds: elapsed() - from, at: arrived ? null : (await t.evaluate(() => [window.__world.player.position.x, window.__world.player.position.z])).map((v) => v.toFixed(1)).join(", ") });
  if (!arrived) {
   await press(new Set());
   await t.put(x, z, { withWoody: false, settle: 300 });
  }
 }
}
await press(new Set());
const tape = await t.evaluate(() => { const tape = window.__world.tape; window.__world.tape = null; return tape; });

const t0 = tape[0].t;
const at = (f) => `${((f.t - t0) / 1000).toFixed(1)} s en (${f.x.toFixed(1)}, ${f.z.toFixed(1)})`;
const NATURAL = { Woody_Walk: 0.7, Woody_Trot: 1.775, Woody_Run: 4.375 };
const faults = { "flota o se hunde": [], "dentro de un obstáculo": [], "la piel dentro de un sólido": [], "salta de sitio a la vista": [], "corre en el sitio": [], atascado: [], perdido: [], patina: [] };
const episodes = (bad, min, describe) => {
 const list = [];
 let from = null;
 for (let i = 0; i <= tape.length; i++) {
  const now = i < tape.length && bad(tape[i], i);
  if (now && from === null) from = i;
  if (!now && from !== null) {
   if ((tape[i - 1].t - tape[from].t) / 1000 >= min) list.push(describe(tape.slice(from, i)));
   from = null;
  }
 }
 return list;
};
const seconds = (part) => ((part[part.length - 1].t - part[0].t) / 1000).toFixed(1);
const floor = (f) => Math.max(f.ground, living.waterLevel - 0.45);
faults["flota o se hunde"] = episodes((f) => !f.hidden && Math.abs(f.y - floor(f)) > 0.1, 0.1, (part) => `${at(part[0])}: ${(Math.max(...part.map((f) => Math.abs(f.y - floor(f)))) * 100).toFixed(0)} cm durante ${seconds(part)} s`);
faults["dentro de un obstáculo"] = episodes((f) => !f.hidden && living.colliders.some((c) => c !== living.shipCollider && distanceTo(c, f.x, f.z) < c.r + 0.36 - 0.15), 0.1, (part) => `${at(part[0])} durante ${seconds(part)} s`);
faults["la piel dentro de un sólido"] = episodes((f) => !f.hidden && f.seen && f.through >= THROUGH, 0.3, (part) => `${at(part[0])} durante ${seconds(part)} s: ${Math.max(...part.map((f) => f.through))} puntos dentro de ${part[0].solid}, ${part[0].clip}`);
let relocations = 0;
const moves = [];
for (let i = 1; i < tape.length; i++) {
 const a = tape[i - 1], b = tape[i];
 if (a.hidden || b.hidden) continue;
 const jump = Math.hypot(b.x - a.x, b.z - a.z);
 if (jump > 2.5) {
  relocations += 1;
  moves.push(`${at(a)} → (${b.x.toFixed(1)}, ${b.z.toFixed(1)}), astronauta en (${b.px.toFixed(1)}, ${b.pz.toFixed(1)}) a ${Math.hypot(a.x - a.px, a.z - a.pz).toFixed(1)} m`);
  if (a.seen || b.seen) faults["salta de sitio a la vista"].push(`${at(b)}: ${jump.toFixed(1)} m, ${a.seen ? "estaba" : "no estaba"} en pantalla y ${b.seen ? "aparece" : "no aparece"} en ella`);
 }
}
for (let i = 0; i + 12 < tape.length; i++) {
 const part = tape.slice(i, i + 12);
 if (!part.every((f) => NATURAL[f.clip] && !f.hidden)) continue;
 // Lo andado, no lo avanzado: al dar media vuelta en un rodeo recorre su metro aunque acabe casi donde empezó
 const moved = part.slice(1).reduce((sum, f, k) => sum + Math.hypot(f.x - part[k].x, f.z - part[k].z), 0);
 const meant = part.reduce((s, f) => s + NATURAL[f.clip] * f.rate, 0) / 12 * ((part[11].t - part[0].t) / 1000);
 if (moved < meant * 0.3 && meant > 0.3) { faults["corre en el sitio"].push(`${at(part[0])}: ${part[0].clip} durante 0,6 s avanzando ${moved.toFixed(2)} m (el clip pide ${meant.toFixed(2)} m)`); i += 12; }
}
faults.atascado = episodes((f, i) => !f.hidden && f.moving && i > 20 && Math.hypot(f.x - tape[i - 20].x, f.z - tape[i - 20].z) < 0.25, 1, (part) => `${at(part[0])} durante ${seconds(part)} s (modo ${part[0].mode}${part[0].detour ? ", en rodeo" : ""})`);
faults.perdido = episodes((f) => !f.hidden && Math.hypot(f.x - f.px, f.z - f.pz) > 16, 4, (part) => `${at(part[0])} durante ${seconds(part)} s, hasta a ${Math.max(...part.map((f) => Math.hypot(f.x - f.px, f.z - f.pz))).toFixed(0)} m`);
faults.patina = episodes((f) => !f.hidden && NATURAL[f.clip] && f.speed > 0.6 && Math.abs(f.speed - NATURAL[f.clip] * f.rate) / f.speed > 0.35, 1, (part) => `${at(part[0])} durante ${seconds(part)} s (${part[0].clip})`);

const total = (tape[tape.length - 1].t - t0) / 1000;
const far = Math.max(...tape.map((f) => Math.hypot(f.x - f.px, f.z - f.pz)));
console.log(`     recorrido: ${total.toFixed(0)} s, ${legs.length} tramos, ${tape.length} muestras de Woody; distancia máxima al astronauta ${far.toFixed(1)} m; recolocaciones fuera de cámara: ${relocations}`);
for (const one of moves) console.log(`       · recolocación: ${one}`);
const missed = legs.filter((leg) => !leg.arrived);
check(missed.length === 0, `el astronauta llega a los ${legs.length} puntos del recorrido${missed.length ? ` — no llegó a: ${missed.map((leg) => `${leg.note} (parado en ${leg.at})`).join("; ")}` : ""}`);
for (const [name, list] of Object.entries(faults)) {
 check(list.length === 0, `Woody, «${name}»: ${list.length} ${list.length === 1 ? "vez" : "veces"}`);
 for (const one of list.slice(0, 12)) console.log(`       · ${one}`);
}
console.log(`     capturas: ${frames.length} (una cada 6 s) en ${out}woody-tour-NN.jpg`);
await t.done();

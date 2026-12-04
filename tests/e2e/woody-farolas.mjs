import { open, check, wait } from "./common.mjs";
import { BRIDGES, PROJECT_CABINS, cabinParts } from "../../src/worlds/living/layout.js";

// Woody junto a cada farola, farolillo, baliza, poste y cartel de los tres mundos: sentado, tumbado, esperando y siguiendo.
// Se mide su malla ya deformada, vértice a vértice, contra todos los colisionadores: ninguno puede quedar dentro.
// Los sitios que elige para sentarse, esperar o guiar dejan además su radio libre
// En The Cosmic Lab no hay farolas ni carteles: lo que hace de poste son los terminales de la antena
const LAMPS = /^(farola|farol japonés|poste de |farolillo$|farolillo de papel$|baliza|invernadero\/farol|cartel|letrero|tablón de triples|terminal de )/;
const WOODY_RADIUS = 0.36;
const PARTS = ["hocico", "coronilla", "cráneo", "oreja", "oreja", "pata delantera", "pata delantera", "corvejón", "corvejón", "pata trasera", "pata trasera", "cola", "cola", "cola", "cola"];
// Mientras anda, la pata que avanza puede rozar un par de centímetros antes de que el paso siguiente la aparte
const STRIDE_SLACK = 0.03;
// En un puente más estrecho que Woody (1,5 m de hocico a cola) no cabe dar la vuelta: al girar encima, la cabeza pasa por la barandilla.
// Se avisa aparte, porque no lo arregla el cerebro sino ensanchar el puente
const NARROW = BRIDGES.filter((one) => one.width < 1.5).flatMap((one) => [-1, 1].map((side) => {
 const [ax, az] = one.from, [bx, bz] = one.to, length = Math.hypot(bx - ax, bz - az), off = one.width / 2 + 0.2;
 return { x: ax - ((bz - az) / length) * off * side, z: az + ((bx - ax) / length) * off * side };
}));
// «living:0-19» prueba solo esa parte de la lista, para partir la pasada en trozos
const worlds = process.argv.slice(2).length ? process.argv.slice(2) : ["living", "twisted", "cosmic"];

function skin(parts) {
 const w = window.__world, V = w.player.position.constructor;
 const gap = (c, x, z) => {
  if (c.poly) {
   let best = Infinity, inside = false;
   for (let i = 0, j = c.poly.length - 1; i < c.poly.length; j = i++) {
    const [ax, az] = c.poly[j], [bx, bz] = c.poly[i], ex = bx - ax, ez = bz - az;
    const k = Math.max(0, Math.min(1, ((x - ax) * ex + (z - az) * ez) / (ex * ex + ez * ez || 1)));
    best = Math.min(best, Math.hypot(x - ax - ex * k, z - az - ez * k));
    if (az > z !== bz > z && x < ((bx - ax) * (z - az)) / (bz - az) + ax) inside = !inside;
   }
   return (inside ? -best : best) - c.r;
  }
  if (c.bx === undefined) return Math.hypot(x - c.x, z - c.z) - c.r;
  const dx = c.bx - c.x, dz = c.bz - c.z, k = Math.max(0, Math.min(1, ((x - c.x) * dx + (z - c.z) * dz) / (dx * dx + dz * dz || 1)));
  return Math.hypot(x - c.x - dx * k, z - c.z - dz * k) - c.r;
 };
 const p = w.woody.position, brain = w.woodyBrain;
 const colliders = w.world().colliders.filter((c) => c.active !== false && gap(c, p.x, p.z) < 1.8);
 const v = new V();
 let least = { gap: 9 };
 w.woodyBody.updateMatrixWorld(true);
 w.woodyBody.traverse((mesh) => {
  if (!mesh.isSkinnedMesh) return;
  mesh.skeleton.update();
  for (let i = 0; i < mesh.geometry.attributes.position.count; i += 2) {
   mesh.getVertexPosition(i, v).applyMatrix4(mesh.matrixWorld);
   for (const c of colliders) {
    const d = gap(c, v.x, v.z);
    if (d < least.gap) least = { gap: d, height: v.y - p.y, x: v.x, z: v.z, rail: c.bx !== undefined ? [c.x, c.z] : null, inside: c.poly ? `polígono de ${c.poly.length} lados` : `${c.bx === undefined ? "círculo" : "cápsula"} de r ${c.r} en (${c.x.toFixed(1)}, ${c.z.toFixed(1)})` };
   }
  }
 });
 const nearest = brain.tips.reduce((best, tp, i) => (Math.hypot(p.x + tp.x - least.x, p.z + tp.z - least.z) < Math.hypot(p.x + brain.tips[best].x - least.x, p.z + brain.tips[best].z - least.z) ? i : best), 0);
 least.part = least.x === undefined ? "" : parts[nearest];
 const centre = Math.min(9, ...colliders.map((c) => gap(c, p.x, p.z)));
 const spot = brain.postSpot && w.woody.post ? Math.min(9, ...w.world().colliders.filter((c) => c.active !== false).map((c) => gap(c, brain.postSpot.x, brain.postSpot.z))) : 9;
 return { ...least, centre, spot, posture: brain.posture, moving: brain.moving };
}

// Woody empieza detrás del obstáculo y el astronauta, a dos metros por el otro lado: para llegar tiene que rodearlo y pararse pegado a él
function place(lamp, mode) {
 const w = window.__world, world = w.world(), brain = w.woodyBrain;
 const away = Math.atan2(world.spawn.z - lamp.z, world.spawn.x - lamp.x);
 const at = (d, side = 0) => [lamp.x + Math.cos(away) * d - Math.sin(away) * side, lamp.z + Math.sin(away) * d + Math.cos(away) * side];
 const [px, pz] = mode === "siguiendo" ? at(2.2, -3.5) : at(2.0), [wx, wz] = mode === "siguiendo" ? at(1.2, -4.5) : at(-2.2);
 w.player.position.set(px, world.height(px, pz), pz);
 w.player.velocity.set(0, 0, 0);
 w.woody.position.set(wx, world.height(wx, wz), wz);
 w.woody.post = mode === "esperando" ? { x: lamp.x + 0.1, z: lamp.z, look: { x: px, y: 0, z: pz } } : null;
 Object.assign(brain, { velocity: { x: 0, z: 0 }, posture: "stand", rest: 0, postFor: null, restSpot: null, detour: null, trail: [] });
 return at(2.2, 3.5);
}

const until = async (t, test, ms) => {
 for (let left = ms; left > 0 && !(await t.evaluate(test)); left -= 250) await wait(250);
};

// Todos los nodos de las rutas de guía, ya recolocados por el cerebro, dejan libre el radio de Woody
async function guideNodes(t) {
 return t.evaluate(async (radius) => {
  const { freeSpot } = await import("/src/characters/WoodyBrain.js");
  const { distanceTo } = await import("/src/worlds/collision.js");
  const world = window.__world.world(), bad = [];
  for (const [id, [x, z]] of Object.entries(world.guide?.nodes ?? {})) {
   const spot = freeSpot(world, { x, z });
   const least = Math.min(...world.colliders.filter((c) => c.active !== false).map((c) => distanceTo(c, spot.x, spot.z) - c.r));
   if (least < radius - 0.01) bad.push(`${id} (${spot.x.toFixed(1)}, ${spot.z.toFixed(1)}) ${least.toFixed(2)} m`);
  }
  return { count: Object.keys(world.guide?.nodes ?? {}).length, bad };
 }, WOODY_RADIUS);
}

for (const spec of worlds) {
 const [name, range] = spec.split(":");
 const [from, to] = range ? range.split("-").map(Number) : [0, Infinity];
 const t = await open({ query: `?debug=colisiones${name === "living" ? "" : `&world=${name}`}`, patience: 590000 });
 await t.enter();
 const found = await t.evaluate((source) => {
  const pattern = new RegExp(source), w = window.__world, spots = [];
  for (const one of w.probe.meshes().filter((mesh) => pattern.test(mesh.label))) {
   const mesh = w.scene.getObjectById(one.id);
   const m = new mesh.matrixWorld.constructor(), p = new mesh.position.constructor();
   if (mesh.isInstancedMesh) {
    for (let i = 0; i < mesh.count; i++) {
     mesh.getMatrixAt(i, m);
     p.setFromMatrixPosition(m.premultiply(mesh.matrixWorld));
     spots.push({ label: one.label, x: p.x, z: p.z });
    }
   } else spots.push({ label: one.label, x: (one.box[0] + one.box[3]) / 2, z: (one.box[2] + one.box[5]) / 2 });
  }
  // Las piezas de un mismo cartel (cara, marco, postes) cuentan como uno
  return spots.filter((one, i) => !spots.slice(0, i).some((other) => Math.hypot(other.x - one.x, other.z - one.z) < 0.6));
 }, LAMPS.source);
 const signs = name === "living" ? PROJECT_CABINS.map((site, i) => ({ label: `cartel del proyecto ${i + 1}`, ...cabinParts(site).stand })) : [];
 const lamps = [...found, ...signs].slice(from, to + 1);
 console.log(`${name}: ${lamps.length} farolas, postes y carteles${range ? ` (${range})` : ""}`);
 check(lamps.length > 0, `${name}: hay farolas, postes y carteles que probar`);

 const nodes = await guideNodes(t);
 check(nodes.bad.length === 0, `${name}: los ${nodes.count} sitios de las rutas de guía dejan libre el radio de Woody${nodes.bad.length ? ` — ${nodes.bad.length}: ${nodes.bad.join(" · ")}` : ""}`);

 const bad = [], notes = [];
 // Cada fallo deja su captura, con los colisionadores pintados
 const report = async (lamp, mode, result, what = "piel") => {
  await t.shot(`woody-farolas-${name}-${from + lamps.indexOf(lamp)}-${mode}`);
  bad.push(`#${from + lamps.indexOf(lamp)} ${lamp.label} (${lamp.x.toFixed(1)}, ${lamp.z.toFixed(1)}) ${mode}, ${result.posture}: ${what} ${(-result.gap).toFixed(2)} m dentro${what === "piel" ? ` a ${result.height.toFixed(2)} m del suelo, ${result.part}, ${result.moving ? "andando" : "parado"}, ${result.inside}` : ""}`);
 };
 for (const lamp of lamps) {
  await t.evaluate(place, lamp, "sentado");
  await until(t, () => window.__world.woodyBrain.posture === "sit", 12000);
  await wait(900);
  const sitting = await t.evaluate(skin, PARTS);
  if (sitting.gap < 0) await report(lamp, "sentado", sitting);
  if (sitting.centre < WOODY_RADIUS - 0.01) await report(lamp, "sentado", { ...sitting, gap: sitting.centre - WOODY_RADIUS }, "sitio");

  await t.evaluate(() => (window.__world.woodyBrain.rest = 60));
  await until(t, () => window.__world.woodyBrain.posture === "lie", 4000);
  await wait(1600);
  const lying = await t.evaluate(skin, PARTS);
  if (lying.gap < 0) await report(lamp, "tumbado", lying);

  await t.evaluate(place, lamp, "esperando");
  await wait(600);
  await until(t, () => !window.__world.woodyBrain.moving, 8000);
  await wait(800);
  const waiting = await t.evaluate(skin, PARTS);
  if (waiting.gap < 0) await report(lamp, "esperando", waiting);
  if (waiting.spot < WOODY_RADIUS - 0.01) await report(lamp, "esperando", { ...waiting, gap: waiting.spot - WOODY_RADIUS }, "sitio de espera");

  // El astronauta pasa por delante del obstáculo y Woody va detrás
  const goal = await t.evaluate(place, lamp, "siguiendo");
  let worst = null;
  for (let step = 1; step <= 12; step++) {
   await t.evaluate((goal, k) => {
    const w = window.__world, p = w.player.position, x = p.x + (goal[0] - p.x) * k, z = p.z + (goal[1] - p.z) * k;
    p.set(x, w.world().height(x, z), z);
   }, goal, 1 / (13 - step));
   await wait(180);
   const now = await t.evaluate(skin, PARTS);
   if (now.gap < -STRIDE_SLACK && (!worst || now.gap < worst.gap)) worst = now;
  }
  await wait(1500);
  await until(t, () => !window.__world.woodyBrain.moving, 4000);
  const after = await t.evaluate(skin, PARTS);
  if (after.gap < 0 && (!worst || after.gap < worst.gap)) worst = after;
  const rail = worst?.rail && NARROW.some((one) => Math.hypot(one.x - worst.rail[0], one.z - worst.rail[1]) < 0.05);
  if (rail && worst.moving) notes.push(`${lamp.label}: al dar la vuelta sobre el puente estrecho, ${worst.part} ${(-worst.gap).toFixed(2)} m dentro de la barandilla`);
  else if (worst) await report(lamp, "siguiendo", worst);
 }
 await t.evaluate(() => (window.__world.woody.post = null));
 for (const note of notes) console.log(`AVISO ${note}`);
 check(bad.length === 0, `${name}: Woody no se mete en ninguna farola, poste ni cartel (sentado, tumbado, esperando y siguiendo)${bad.length ? ` — ${bad.length}:\n       ${bad.join("\n       ")}` : ""}`);
 await t.done();
}

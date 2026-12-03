import { open, check, wait } from "./common.mjs";
import { PROJECT_CABINS, cabinParts } from "../../src/worlds/living/layout.js";

// Woody junto a cada farola, farolillo, baliza, poste y cartel de los tres mundos: sentado, tumbado, esperando y siguiendo.
// Ningún hueso puede quedar dentro del obstáculo, y el sitio que elige para esperar tiene que estar libre
const LAMPS = /^(farola|farol japonés|poste de |farolillo$|farolillo de papel$|baliza|invernadero\/farol|cartel|letrero)/;
const WOODY_RADIUS = 0.36;
const worlds = process.argv.slice(2).length ? process.argv.slice(2) : ["living", "twisted", "cosmic"];

const measure = (lamp) => {
 const w = window.__world, colliders = w.world().colliders.filter((c) => !c.poly && c.active !== false);
 const gap = (c, x, z) => {
  if (c.bx === undefined) return Math.hypot(x - c.x, z - c.z) - c.r;
  const dx = c.bx - c.x, dz = c.bz - c.z, k = Math.max(0, Math.min(1, ((x - c.x) * dx + (z - c.z) * dz) / (dx * dx + dz * dz || 1)));
  return Math.hypot(x - c.x - dx * k, z - c.z - dz * k) - c.r;
 };
 const own = colliders.filter((c) => gap(c, lamp.x, lamp.z) < 0.6);
 let least = { gap: 9, bone: "" };
 w.woodyBody.updateMatrixWorld(true);
 w.woodyBody.traverse((n) => {
  if (!n.isBone) return;
  const e = n.matrixWorld.elements;
  for (const c of own) {
   const d = gap(c, e[12], e[14]);
   if (d < least.gap) least = { gap: d, bone: n.name };
  }
 });
 const p = w.woody.position, brain = w.woodyBrain;
 const centre = Math.min(9, ...own.map((c) => gap(c, p.x, p.z)));
 const spot = brain.postSpot && w.woody.post ? Math.min(9, ...w.world().colliders.filter((c) => c.active !== false && !c.poly).map((c) => gap(c, brain.postSpot.x, brain.postSpot.z))) : 9;
 return { ...least, centre, spot, posture: brain.posture, moving: brain.moving };
};

const place = (lamp, mode) => {
 const w = window.__world, world = w.world(), brain = w.woodyBrain;
 const away = Math.atan2(world.spawn.z - lamp.z, world.spawn.x - lamp.x);
 const at = (d, side = 0) => [lamp.x + Math.cos(away) * d - Math.sin(away) * side, lamp.z + Math.sin(away) * d + Math.cos(away) * side];
 // Para esperar llega desde fuera, como al seguir al astronauta; sentado y tumbado empieza pegado a la farola
 const [px, pz] = mode === "siguiendo" ? at(2.2, -3.5) : at(2.6), [wx, wz] = mode === "siguiendo" ? at(1.2, -4.5) : at(mode === "esperando" ? 1.1 : 0.5);
 w.woody.post = mode === "esperando" ? { x: lamp.x + 0.1, z: lamp.z } : null;
 w.player.position.set(px, world.height(px, pz), pz);
 w.player.velocity.set(0, 0, 0);
 w.woody.position.set(wx, world.height(wx, wz), wz);
 Object.assign(brain, { velocity: { x: 0, z: 0 }, posture: "stand", rest: 0, postFor: null });
 if (mode === "sentado" || mode === "tumbado") Object.assign(brain, { posture: "sit", rest: mode === "tumbado" ? 60 : 0 });
 return at(2.2, 3.5);
};

for (const name of worlds) {
 const t = await open({ query: name === "living" ? "" : `?world=${name}`, patience: 590000 });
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
  return spots;
 }, LAMPS.source);
 const signs = name === "living" ? PROJECT_CABINS.map((site, i) => ({ label: `cartel del proyecto ${i + 1}`, ...cabinParts(site).stand })) : [];
 const lamps = [...found, ...signs];
 console.log(`${name}: ${lamps.length} farolas, postes y carteles`);
 if (name !== "cosmic") check(lamps.length > 0, `${name}: hay farolas y carteles que probar`);
 const bad = [];
 for (const lamp of lamps) {
  for (const mode of ["sentado", "tumbado", "esperando", "siguiendo"]) {
   const goal = await t.evaluate(place, lamp, mode);
   let worst = null;
   if (mode === "siguiendo") {
    // El astronauta pasa por delante de la farola y Woody va detrás
    for (let step = 1; step <= 12; step++) {
     await t.evaluate((goal, k) => {
      const w = window.__world, p = w.player.position, x = p.x + (goal[0] - p.x) * k, z = p.z + (goal[1] - p.z) * k;
      p.set(x, w.world().height(x, z), z);
     }, goal, 1 / (13 - step));
     await wait(180);
     const now = await t.evaluate(measure, lamp);
     if (now.centre < WOODY_RADIUS - 0.08) worst = { ...now, bone: "centro", gap: now.centre - WOODY_RADIUS };
    }
    await wait(2200);
   } else await wait(mode === "tumbado" ? 3600 : 1800);
   // Rodeando un obstáculo va en marcha: se mide cuando ya se ha parado
   for (let i = 0; i < 10 && (await t.evaluate(() => window.__world.woodyBrain.moving)); i++) await wait(400);
   if (mode === "esperando") await wait(800);
   const end = await t.evaluate(measure, lamp);
   worst ??= end.gap < 0 ? end : null;
   if (mode === "esperando" && end.spot < WOODY_RADIUS - 0.01) worst = { ...end, bone: "sitio de espera", gap: end.spot - WOODY_RADIUS };
   if (worst) bad.push(`${lamp.label} (${lamp.x.toFixed(1)}, ${lamp.z.toFixed(1)}) ${mode}, ${worst.posture}: ${worst.bone} ${worst.gap.toFixed(2)} m dentro`);
  }
 }
 check(bad.length === 0, `${name}: Woody no se mete en ninguna farola, poste ni cartel (sentado, tumbado, esperando y siguiendo)${bad.length ? ` — ${bad.length}:\n       ${bad.join("\n       ")}` : ""}`);
 await t.done();
}

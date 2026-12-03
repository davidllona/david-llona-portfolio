import { open, check, wait } from "./common.mjs";

// Woody junto a cada farola, farolillo, baliza o poste de los tres mundos: ni de pie ni tumbado puede quedar ningún hueso dentro de su obstáculo
const LAMPS = /^(farola|farol japonés|poste de |farolillo$|farolillo de papel$|baliza|invernadero\/farol)/;
const worlds = process.argv.slice(2).length ? process.argv.slice(2) : ["living", "twisted", "cosmic"];

for (const name of worlds) {
 const t = await open({ query: name === "living" ? "" : `?world=${name}` });
 await t.enter();
 const lamps = await t.evaluate((source) => {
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
  const colliders = w.world().colliders.filter((c) => !c.poly && c.active !== false);
  const gap = (c, x, z) => {
   if (c.bx === undefined) return Math.hypot(x - c.x, z - c.z) - c.r;
   const dx = c.bx - c.x, dz = c.bz - c.z, k = Math.max(0, Math.min(1, ((x - c.x) * dx + (z - c.z) * dz) / (dx * dx + dz * dz)));
   return Math.hypot(x - c.x - dx * k, z - c.z - dz * k) - c.r;
  };
  return spots.map((spot) => ({ ...spot, own: colliders.filter((c) => gap(c, spot.x, spot.z) < 0.05).length }));
 }, LAMPS.source);
 console.log(`${name}: ${lamps.length} farolas y postes`);
 if (name !== "cosmic") check(lamps.length > 0, `${name}: hay farolas que probar`);
 const bad = [];
 for (const lamp of lamps) {
  for (const pose of ["stand", "lie"]) {
   await t.evaluate((lamp, pose) => {
    const w = window.__world, world = w.world(), brain = w.woodyBrain;
    const away = Math.atan2(world.spawn.z - lamp.z, world.spawn.x - lamp.x);
    const at = (d) => [lamp.x + Math.cos(away) * d, lamp.z + Math.sin(away) * d];
    const [px, pz] = at(2.6), [wx, wz] = at(0.5);
    w.player.position.set(px, world.height(px, pz), pz);
    w.player.velocity.set(0, 0, 0);
    w.woody.position.set(wx, world.height(wx, wz), wz);
    brain.velocity.x = brain.velocity.z = 0;
    if (pose === "lie") Object.assign(brain, { posture: "sit", rest: 60 });
   }, lamp, pose);
   await wait(pose === "lie" ? 4200 : 2200);
   const worst = await t.evaluate((lamp) => {
    const w = window.__world, colliders = w.world().colliders.filter((c) => !c.poly && c.active !== false);
    const gap = (c, x, z) => {
     if (c.bx === undefined) return Math.hypot(x - c.x, z - c.z) - c.r;
     const dx = c.bx - c.x, dz = c.bz - c.z, k = Math.max(0, Math.min(1, ((x - c.x) * dx + (z - c.z) * dz) / (dx * dx + dz * dz)));
     return Math.hypot(x - c.x - dx * k, z - c.z - dz * k) - c.r;
    };
    const own = colliders.filter((c) => gap(c, lamp.x, lamp.z) < 0.05);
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
    return { ...least, posture: w.woodyBrain.posture, moving: w.woodyBrain.moving, near: Math.hypot(w.woody.position.x - lamp.x, w.woody.position.z - lamp.z) };
   }, lamp);
   if (worst.gap < 0) bad.push(`${lamp.label} (${lamp.x.toFixed(1)}, ${lamp.z.toFixed(1)}) ${worst.posture}: ${worst.bone} ${worst.gap.toFixed(2)} m dentro · centro a ${worst.near.toFixed(2)} m · ${worst.moving ? "andando" : "parado"}`);
  }
 }
 check(bad.length === 0, `${name}: Woody no se mete en ninguna farola ni poste, de pie ni tumbado${bad.length ? ` — ${bad.length}:\n       ${bad.join("\n       ")}` : ""}`);
 await t.done();
}

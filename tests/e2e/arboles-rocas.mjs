import { open, check } from "./common.mjs";

// Ningún tronco puede atravesar una roca: se mira un anillo alrededor del tronco a varias alturas contra la caja de cada roca, algo recogida
const TREES = /^(árbol|árbol viejo)$/;
const ROCKS = /^(roca|roca con musgo|piedra del estanque)$/;
const worlds = process.argv.slice(2).length ? process.argv.slice(2) : ["living"];

for (const name of worlds) {
 const t = await open({ query: name === "living" ? "" : `?world=${name}`, patience: 300000 });
 await t.enter();
 const found = await t.evaluate((treeSource, rockSource) => {
  const w = window.__world, trees = new RegExp(treeSource), rocks = new RegExp(rockSource);
  const M = w.scene.matrixWorld.constructor, V = w.scene.position.constructor;
  const lists = { trees: [], rocks: [] };
  w.scene.traverse((o) => {
   if (!o.isInstancedMesh) return;
   const kind = trees.test(o.name) ? "trees" : rocks.test(o.name) ? "rocks" : null;
   if (!kind) return;
   if (!o.geometry.boundingBox) o.geometry.computeBoundingBox();
   for (let i = 0; i < o.count; i++) {
    const m = new M();
    o.getMatrixAt(i, m);
    m.premultiply(o.matrixWorld);
    lists[kind].push({ name: o.name, m, inverse: m.clone().invert(), box: o.geometry.boundingBox.clone() });
   }
  });
  const hits = [];
  const p = new V(), at = new V(), scale = new V();
  for (const tree of lists.trees) {
   at.setFromMatrixPosition(tree.m);
   scale.setFromMatrixScale(tree.m);
   const radius = 0.18 * scale.x;
   for (const rock of lists.rocks) {
    const inner = rock.box.clone();
    inner.expandByVector(inner.getSize(new V()).multiplyScalar(-0.12));
    let inside = false;
    for (const lift of [0.15, 0.6, 1.2]) {
     for (let k = 0; k < 8 && !inside; k++) {
      p.set(at.x + Math.cos((k / 8) * Math.PI * 2) * radius, at.y + lift, at.z + Math.sin((k / 8) * Math.PI * 2) * radius).applyMatrix4(rock.inverse);
      inside = inner.containsPoint(p);
     }
    }
    if (inside) hits.push(`${tree.name} (${at.x.toFixed(1)}, ${at.z.toFixed(1)}) en ${rock.name}`);
   }
  }
  return { trees: lists.trees.length, rocks: lists.rocks.length, hits };
 }, TREES.source, ROCKS.source);
 check(found.hits.length === 0, `${name}: ningún tronco atraviesa una roca (${found.trees} árboles, ${found.rocks} rocas)${found.hits.length ? ` — ${found.hits.length}: ${found.hits.slice(0, 12).join(" · ")}` : ""}`);
 await t.done();
}

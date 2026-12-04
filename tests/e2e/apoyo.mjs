import { open, check } from "./common.mjs";

// Ningún objeto decorativo puede quedar en el aire: toda su base (los puntos a ras de su parte más baja) tiene que tocar el terreno, con 5 cm de margen.
// Así se ve también la roca de base plana en una cuesta, que toca por arriba y flota por abajo.
// Las piezas de un objeto se juntan si se llaman igual y se solapan en planta: dos cajas iguales en sitios distintos son dos objetos.
// Fuera quedan las zonas de clic invisibles, las rocas que flotan en The Cosmic Lab (a propósito), lo que hay más allá de 48 m y los picos de pizarra (decorado del horizonte, pisan su propio suelo lejano),
// las piezas de pared o de remate (chimeneas, ventanas, testigos, sombreros de seta), que cuelgan de su objeto; los puentes, que cruzan el agua; lo de la pista y el campo, que pisa su suelo y no el terreno;
// el agua y el líquido, y la vista por el telescopio, que no está en el mundo sino delante de la cámara
const GAP = 0.05;
const BASE = 0.03;
const SKIP = /^(suelo|mar|agua|fondo del mar|río|pozas|manantial|cascada|tierra lejana|cielo|nube|sol|luna|halo|planeta|estrella fugaz|pájaros|hojas|cohete|escafandra|astronauta|Woody|Scene|charco|reflejo|rayo|onda|haz|niebla|humo|chispa|luciérnaga|brillo|cristal|vidrio|luz|resplandor|copa|tejado|letrero|cartel|texto|roca flotante|rocas flotantes|roca que flota|asteroide|anillo|globo|bandera|cuerda|red|aro|tablero|velero|faro|koi|pez|nenúfar|barca|lejan|puente|pista|campo de fútbol|portería|canasta|línea de tres|tablón de triples|soporte del balón|balón|defensa que marca|barrera de la pista|tablón de los logros|medallas|chimenea|ventana|tablón de notas|engranaje|testigo|sombrero de seta|río de estrellas|urracas de luz|Orihime y Hikoboshi|vista por el telescopio|líquido)/i;
const ASIDE = /lejan|flota|pico de pizarra/i;
const HORIZON = 48;
const groupBy = (list, key) => list.reduce((all, item, i) => all.set(key(item, i), [...(all.get(key(item, i)) ?? []), item]), new Map());
const worlds = process.argv.slice(2).length ? process.argv.slice(2) : ["living", "twisted", "cosmic"];

for (const name of worlds) {
 const t = await open({ query: name === "living" ? "" : `?world=${name}`, patience: 400000 });
 await t.enter();
 const parts = await t.evaluate((skip, asideSource, base) => {
  const w = window.__world, world = w.world(), pattern = new RegExp(skip, "i"), aside = new RegExp(asideSource, "i");
  const list = [];
  for (const one of w.probe.meshes()) {
   if (pattern.test(one.label) || aside.test(one.label) || one.skinned) continue;
   const mesh = w.scene.getObjectById(one.id);
   if (!mesh.visible || mesh.material?.opacity === 0) continue;
   const count = mesh.isInstancedMesh ? mesh.count : 1;
   const position = mesh.geometry.attributes.position;
   if (count * position.count > 3e6) continue;
   const m = new mesh.matrixWorld.constructor(), v = new mesh.position.constructor();
   const ys = new Float32Array(position.count), gaps = new Float32Array(position.count);
   for (let i = 0; i < count; i++) {
    if (mesh.isInstancedMesh) {
     mesh.getMatrixAt(i, m);
     m.premultiply(mesh.matrixWorld);
    } else m.copy(mesh.matrixWorld);
    let low = Infinity, minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
    for (let k = 0; k < position.count; k++) {
     v.fromBufferAttribute(position, k).applyMatrix4(m);
     ys[k] = v.y;
     gaps[k] = v.y - world.height(v.x, v.z);
     low = Math.min(low, v.y);
     minX = Math.min(minX, v.x);
     maxX = Math.max(maxX, v.x);
     minZ = Math.min(minZ, v.z);
     maxZ = Math.max(maxZ, v.z);
    }
    let touch = Infinity, air = -Infinity;
    for (let k = 0; k < position.count; k++) {
     touch = Math.min(touch, gaps[k]);
     if (ys[k] < low + base) air = Math.max(air, gaps[k]);
    }
    list.push({ label: one.label.split("/")[0], low, touch, air, box: [minX, minZ, maxX, maxZ] });
   }
  }
  return list;
 }, SKIP.source, ASIDE.source, BASE);

 // Junta en objetos las piezas que se llaman igual y se solapan en planta
 const parent = parts.map((_, i) => i);
 const root = (i) => (parent[i] === i ? i : (parent[i] = root(parent[i])));
 const overlap = (a, b) => a[0] <= b[2] + 0.05 && b[0] <= a[2] + 0.05 && a[1] <= b[3] + 0.05 && b[1] <= a[3] + 0.05;
 const byLabel = groupBy(parts.map((part, i) => ({ part, i })), ({ part }) => part.label);
 for (const group of byLabel.values()) {
  for (let a = 0; a < group.length; a++) for (let b = a + 1; b < group.length; b++) if (overlap(group[a].part.box, group[b].part.box)) parent[root(group[a].i)] = root(group[b].i);
 }
 const objects = groupBy(parts, (_, i) => root(i));
 const floating = [];
 for (const pieces of objects.values()) {
  const low = Math.min(...pieces.map((p) => p.low));
  const touch = Math.min(...pieces.map((p) => p.touch));
  const air = Math.max(...pieces.filter((p) => p.low < low + BASE).map((p) => p.air));
  const box = pieces.reduce((all, p) => [Math.min(all[0], p.box[0]), Math.min(all[1], p.box[1]), Math.max(all[2], p.box[2]), Math.max(all[3], p.box[3])], [Infinity, Infinity, -Infinity, -Infinity]);
  const x = (box[0] + box[2]) / 2, z = (box[1] + box[3]) / 2;
  if (Math.hypot(x, z) > HORIZON) continue;
  if (touch > GAP || air > GAP) floating.push({ label: pieces[0].label, x: +x.toFixed(1), z: +z.toFixed(1), touch: +touch.toFixed(2), air: +air.toFixed(2) });
 }
 const grouped = [...groupBy(floating, (one) => one.label)];
 check(floating.length === 0, `${name}: ningún objeto decorativo a más de ${GAP * 100} cm del suelo, en ningún punto de su base (${objects.size} objetos)${floating.length ? ` — ${floating.length} en el aire:\n       ${grouped.map(([label, list]) => `${label} ×${list.length}: ${list.sort((a, b) => b.air - a.air).slice(0, 4).map((f) => `(${f.x}, ${f.z}) toca a ${f.touch} m, base hasta ${f.air} m`).join(" · ")}`).join("\n       ")}` : ""}`);
 await t.done();
}

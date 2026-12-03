import { open, check } from "./common.mjs";

// Ningún objeto decorativo puede quedar en el aire: el punto más bajo de cada objeto (todas sus piezas juntas) tiene que tocar el terreno, con 5 cm de margen.
// Las rocas que flotan en The Cosmic Lab lo hacen a propósito, lo que hay más allá de 48 m y los picos de pizarra son decorado del horizonte (pisan su propio suelo lejano), las piezas de pared o de remate (chimeneas, ventanas, testigos, sombreros de seta) cuelgan de su objeto; los puentes cruzan el agua, y lo de la pista y el campo pisa su suelo, no el terreno
const GAP = 0.05;
const SKIP = /^(suelo|mar|fondo del mar|río|pozas|manantial|cascada|tierra lejana|cielo|nube|sol|luna|halo|planeta|estrella fugaz|pájaros|hojas|cohete|escafandra|astronauta|Woody|Scene|charco|reflejo|rayo|onda|haz|niebla|humo|chispa|luciérnaga|brillo|cristal|vidrio|luz|resplandor|copa|tejado|letrero|cartel|texto|roca flotante|rocas flotantes|asteroide|anillo|globo|bandera|cuerda|red|aro|tablero|velero|faro|koi|pez|nenúfar|barca|lejan|puente|pista|campo de fútbol|portería|canasta|línea de tres|tablón de triples|soporte del balón|balón|defensa que marca|barrera de la pista|tablón de los logros|medallas|chimenea|ventana|tablón de notas|engranaje|testigo|sombrero de seta)/i;
const ASIDE = /lejan|flota|pico de pizarra/i;
const HORIZON = 48;
const worlds = process.argv.slice(2).length ? process.argv.slice(2) : ["living", "twisted", "cosmic"];

for (const name of worlds) {
 const t = await open({ query: name === "living" ? "" : `?world=${name}`, patience: 400000 });
 await t.enter();
 const floating = await t.evaluate((skip, gap, asideSource, horizon) => {
  const w = window.__world, world = w.world(), pattern = new RegExp(skip, "i"), aside = new RegExp(asideSource, "i");
  const lowest = new Map();
  for (const one of w.probe.meshes()) {
   if (pattern.test(one.label) || aside.test(one.label) || one.skinned) continue;
   const mesh = w.scene.getObjectById(one.id);
   if (!mesh.visible || mesh.material?.transparent) continue;
   const count = mesh.isInstancedMesh ? mesh.count : 1;
   const position = mesh.geometry.attributes.position;
   if (count * position.count > 3e6) continue;
   const m = new mesh.matrixWorld.constructor(), v = new mesh.position.constructor();
   for (let i = 0; i < count; i++) {
    if (mesh.isInstancedMesh) {
     mesh.getMatrixAt(i, m);
     m.premultiply(mesh.matrixWorld);
    } else m.copy(mesh.matrixWorld);
    const key = mesh.isInstancedMesh ? `${one.label}#${i}` : one.label.split("/")[0];
    const best = lowest.get(key) ?? { label: mesh.isInstancedMesh ? one.label : key, instance: mesh.isInstancedMesh ? i : -1, gap: Infinity };
    for (let k = 0; k < position.count && best.gap > gap; k++) {
     v.fromBufferAttribute(position, k).applyMatrix4(m);
     const lift = v.y - world.height(v.x, v.z);
     if (lift < best.gap) Object.assign(best, { gap: lift, x: v.x, z: v.z });
    }
    lowest.set(key, best);
   }
  }
  const found = [...lowest.values()].filter((one) => one.gap > gap && Math.hypot(one.x, one.z) < horizon).map((one) => ({ ...one, x: +one.x.toFixed(1), z: +one.z.toFixed(1), gap: +one.gap.toFixed(2) }));
  return found;
 }, SKIP.source, GAP, ASIDE.source, HORIZON);
 const byLabel = Object.entries(floating.reduce((all, one) => ((all[one.label] ??= []).push(one), all), {}));
 check(floating.length === 0, `${name}: ningún objeto decorativo a más de ${GAP * 100} cm del suelo${floating.length ? ` — ${floating.length} en el aire:\n       ${byLabel.map(([label, list]) => `${label} ×${list.length}: ${list.slice(0, 4).map((f) => `(${f.x}, ${f.z}) ${f.gap} m`).join(" ")}`).join("\n       ")}` : ""}`);
 await t.done();
}

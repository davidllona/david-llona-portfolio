import fs from "node:fs";
import { open, check, wait, out } from "./common.mjs";
import { MOVING, SOFT } from "./solid-meshes.mjs";

// Lo que no es un sólido ni un suelo: agua, humo y partículas
const AIR = /^(agua d|polvo d|humo d|hojas que|luciérnagas|línea de tres)/;
// La puerta de la pista se abre al acercarse
const OPENS = /puerta de la pista/;
const WATER = /^(agua d|mar$|río|pozas|manantial|cascadas)/;
const FLOOR_NOT = /^(diente de león|vilanos|estrella de mar|espiga|flor|trébol|helecho|arbusto|junco|seta|sombrero de seta|guijarro|nenúfar|Scene\/)/;
const CLIPS = {
 stand: ["Woody_Idle_Breathe", "Woody_TailWag_Happy"],
 sit: ["Woody_SitIdle"],
 lie: ["Woody_Sleep"],
 belly: ["Woody_LieDown", "Woody_RollOver", "Woody_BellyUp", "Woody_RollBack", "Woody_WakeUp"],
 roll: ["Woody_LieDown", "Woody_Revolcon", "Woody_WakeUp"],
 drink: ["Woody_DrinkDown", "Woody_DrinkLoop", "Woody_DrinkUp"],
};
const FLAT = [3, 12];
const anywhere = process.argv.includes("antes");
const only = process.argv.find((arg) => arg.startsWith("solo="))?.slice(5).split(",");
const box = process.argv.find((arg) => arg.startsWith("zona="))?.slice(5).split(",").map(Number);
const save = process.argv.find((arg) => arg.startsWith("guardar="))?.slice(8);

// La isla se reparte en franjas y cada una se audita en su propia página, a la vez
const LANES = box ? [box] : [[-50, -50, -19, 50], [-19, -50, -2, 50], [-2, -50, 13, 50], [13, -50, 50, 50]];

async function page() {
 const t = await open({ patience: 540000 });
 await t.enter();
 const meshes = await t.evaluate(() => window.__world.probe.meshes());
 const ids = (keep) => meshes.filter((m) => !m.skinned && !MOVING.test(m.label) && !OPENS.test(m.label) && keep(m.label)).map((m) => m.id);
 const solid = ids((label) => !SOFT.test(label) && !AIR.test(label));
 await t.evaluate((solid, water) => {
  const { probe } = window.__world;
  // Por debajo de un palmo son bordillos y tarimas, que se pisan: eso lo mide el suelo visible bajo los pies
  // Lo mismo que hornea collisions.mjs: por debajo de 30 cm es un bordillo que se pisa, no un sólido
  probe.voxels(solid, { low: 0.3 });
  probe.voxels(solid, { name: "tall", cell: 0.1, top: 7.68, low: 0.3 });
  probe.voxels(water, { name: "water", cell: 0.1, low: 0.03 });
 }, solid, meshes.filter((m) => WATER.test(m.label)).map((m) => m.id));
 return { t, floorIds: ids((label) => !FLOOR_NOT.test(label) && !AIR.test(label) && !WATER.test(label)) };
}

async function measure(t) {
 await t.put(FLAT[0] - 3, FLAT[1], { settle: 300 });
 const clouds = {};
 for (const [name, clips] of Object.entries(CLIPS)) {
  clouds[name] = [];
  for (const clip of clips) {
   for (let i = 0; i <= 8; i++) {
    await t.evaluate((clip, at, [x, z]) => {
     const w = window.__world;
     w.woody.position.set(x, w.world().height(x, z), z);
     w.woody.facing = 0;
     w.woodyStill = { clip, at };
    }, clip, (i / 8) * 0.999, FLAT);
    await wait(80);
    clouds[name].push(...(await t.evaluate(() => window.__world.probe.body())));
   }
  }
 }
 return clouds;
}

if (process.argv.includes("hornear")) {
 const { t } = await page();
 const cells = await t.evaluate(() => {
  const { probe } = window.__world;
  probe.voxels([...probe.tall.ids], { name: "over", cell: 0.25, top: 8.5, low: 0.5 });
  return probe.overhead("over");
 });
 fs.writeFileSync(new URL("../../src/worlds/living/overhead.js", import.meta.url), `export const OVERHEAD = { from: 0.5, half: 52, wide: 104, cells: "${cells}" };\n`);
 console.log(`escrito overhead.js: ${cells.split(" ").length} metros cuadrados con algo por encima (${(cells.length / 1024).toFixed(1)} kB)`);
 await t.browser.close();
 process.exit(0);
}

const pages = await Promise.all(LANES.map(page));
const { t } = pages[0];
const clouds = await measure(t);
const size = (points, axis) => `${Math.min(...points.map((p) => p[axis])).toFixed(2)} a ${Math.max(...points.map((p) => p[axis])).toFixed(2)}`;
for (const [name, points] of Object.entries(clouds)) console.log(`     cuerpo «${name}»: de morro a cola ${size(points, 2)} m, de lado ${size(points, 0)} m, de alto ${size(points, 1)} m`);

const results = await Promise.all(pages.map(({ t, floorIds }, i) => t.evaluate((options) => window.__world.probe.audit(options), { clouds, anywhere, start: [0, 7.5], floorIds, box: LANES[i], ...(only ? { parts: only } : {}) })));
const result = { counts: {}, failures: results.flatMap((one) => one.failures) };
for (const one of results) for (const [name, n] of Object.entries(one.counts)) result.counts[name] = (result.counts[name] ?? 0) + n;
for (const { t } of pages.slice(1)) await t.browser.close();
console.log(`     rejilla de 0,5 m (${results.map((one) => `${one.seconds.toFixed(0)} s`).join(", ")}): ${Object.entries(result.counts).map(([name, n]) => `${name} ${n}`).join(" · ")}`);

const groups = new Map();
for (const one of result.failures) {
 const key = `${one.who} · ${one.kind}`;
 groups.set(key, [...(groups.get(key) ?? []), one]);
}
// Los fallos vecinos son el mismo sitio: se cuentan por zonas de metro y medio
const places = (list) => {
 const found = [];
 for (const one of [...list].sort((a, b) => b.amount - a.amount)) {
  const near = found.find((place) => Math.hypot(place.x - one.x, place.z - one.z) < 1.5);
  if (near) near.n += 1;
  else found.push({ ...one, n: 1 });
 }
 return found;
};
// Lo que queda después de arreglar sólidos y posturas, entre unas 600.000 comprobaciones; por encima de esto es que algo se ha roto
const ACCEPTED = {
 // En el canto de la meseta y de las tablas del puente se pisa un palmo más allá de donde acaba la malla
 "astronauta · en el aire": 46,
 "astronauta · bajo el terreno": 1,
 "Woody de pie · en el aire": 1,
 // La punta de la cola, al menearla, roza troncos y postes
 "Woody de pie · dentro de un sólido": 30,
 "Woody panza arriba · dentro de un sólido": 5,
 "Woody revolcándose · dentro de un sólido": 3,
 "Woody revolcándose · sobre el agua": 1,
};
const whole = !box && !only && !anywhere;
const WHO = ["astronauta", "Woody de pie", "Woody sentado", "Woody tumbado", "Woody panza arriba", "Woody revolcándose", "Woody bebiendo", "pelota"];
const table = [];
for (const who of WHO) {
 const mine = [...groups].filter(([key]) => key.startsWith(`${who} · `));
 const total = mine.reduce((sum, [, list]) => sum + list.length, 0);
 const over = whole ? mine.filter(([key, list]) => list.length > (ACCEPTED[key] ?? 0)) : mine;
 check(over.length === 0, `${who}: ${total} fallos en la rejilla${mine.length ? ` (${mine.map(([key, list]) => `${key.split(" · ")[1]}: ${list.length}${whole && ACCEPTED[key] ? ` de ${ACCEPTED[key]} conocidos` : ""}`).join("; ")})` : ""}`);
 for (const [key, list] of mine) {
  const spots = places(list);
  console.log(`       ${key}: ${list.length} casos en ${spots.length} sitios`);
  for (const spot of spots.slice(0, 14)) console.log(`         (${spot.x}, ${spot.z})${spot.yaw === null ? "" : ` mirando a ${Math.round((spot.yaw * 180) / Math.PI)}°`} · ${spot.detail} · ${spot.n} casos`);
  table.push(...spots.map((spot) => ({ key, ...spot })));
 }
}
if (save) fs.writeFileSync(save, JSON.stringify({ counts: result.counts, table, failures: result.failures }));

const CLIP = { "Woody de pie": ["Woody_Idle_Breathe", 0], "Woody sentado": ["Woody_SitIdle", 0], "Woody tumbado": ["Woody_Sleep", 0], "Woody panza arriba": ["Woody_BellyUp", 0.3], "Woody revolcándose": ["Woody_Revolcon", 0.4], "Woody bebiendo": ["Woody_DrinkLoop", 0.3] };
const shots = Number(process.argv.find((arg) => arg.startsWith("capturas="))?.slice(9) ?? 0);
let taken = 0;
for (const spot of table) {
 if (taken >= shots || !CLIP[spot.who]) continue;
 const name = `rejilla-${String(++taken).padStart(2, "0")}-${spot.who.replace(/\W+/g, "-")}`;
 await t.put(spot.x + 1.3, spot.z + 1.6, { withWoody: false, settle: 250 });
 await t.evaluate(({ x, z, yaw }, [clip, at]) => {
  const w = window.__world;
  w.woody.position.set(x, w.world().height(x, z), z);
  w.woody.facing = yaw;
  w.woodyStill = { clip, at };
 }, spot, CLIP[spot.who]);
 await wait(500);
 await t.page.screenshot({ path: `${out}${name}.jpg`, type: "jpeg", quality: 80 });
 console.log(`     captura ${name}: ${spot.key} en (${spot.x}, ${spot.z}) · ${spot.detail}`);
}
await t.done();

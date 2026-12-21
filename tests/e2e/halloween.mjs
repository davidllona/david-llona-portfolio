import { open, check, wait } from "./common.mjs";
import { SPOTS } from "../../src/worlds/halloween/spots.js";

// Halloween: lo que se monta en cada mundo, las velas, las 13 campanadas, el disfraz de Woody y el reto de las 13 calabazas.
// node tests/e2e/halloween.mjs [movil]
const mobile = process.argv.includes("movil");
const DATE = "temporada=halloween&estacion=otono";
const enter = async (t) => {
 if (!mobile) return t.enter();
 await t.page.tap(".overlay__enter");
 await t.page.waitForFunction(() => window.__world.rig.intro === 0, { timeout: 25000 });
};
const names = (t) =>
 t.evaluate(() => {
  const found = [];
  window.__world.scene.traverse((node) => node.name && found.push(node.name));
  return found;
 });
const saved = (t) => t.evaluate(() => JSON.parse(localStorage.getItem("planeta-logros") ?? "{}"));
const wears = async (t, world) => check((await names(t)).includes("sábana de fantasma"), `${world}: Woody va de fantasma`);
const seeded = (items) => (page) =>
 page.evaluateOnNewDocument((items) => localStorage.setItem("planeta-logros", JSON.stringify({ version: 1, unlocked: {}, counts: {}, sets: { "trece-calabazas": items } })), items);

// Se deja al jugador al lado de cada una, por el sitio que esté libre
async function hunt(t, world, already) {
 for (const [i, [x, z]] of SPOTS[world].entries()) {
  await t.put(x + 0.85, z + 0.5, { withWoody: false, settle: 700 });
  const wanted = `${already + i + 1}/13`, shown = await t.toasts();
  check(shown.includes(wanted), `${world}, escondite ${i + 1}: contador ${wanted} (${shown.join(", ")})`);
  if (i === 0) await t.shot(`halloween-reto-${world}${mobile ? "-movil" : ""}`);
 }
}

let t = await open({ query: `?world=twisted&${DATE}&hora=22:00`, mobile });
await enter(t);
await wait(1200);
let found = await names(t);
for (const name of ["calabaza tallada", "calabacitas escondidas", "murciélagos ante la luna"]) check(found.includes(name), `twisted: «${name}»`);
await wears(t, "twisted");
const candle = () =>
 t.evaluate(() => {
  const mesh = window.__world.scene.getObjectByName("calabaza tallada"), { x, z } = window.__world.player.position;
  let best = null;
  for (let i = 0; i < mesh.count; i++) {
   const px = mesh.instanceMatrix.array[i * 16 + 12], pz = mesh.instanceMatrix.array[i * 16 + 14], away = Math.hypot(px - x, pz - z);
   if (!best || away < best.away) best = { x: px, z: pz, away, lit: mesh.geometry.attributes.lit.array[i] };
  }
  return { ...best, dark: [...mesh.geometry.attributes.lit.array].filter((lit) => lit < 0.05).length };
 });
let near = await candle();
await t.put(near.x + 1.1, near.z + 0.9, { withWoody: false, settle: 2600 });
near = await candle();
check(near.lit > 0.9 && near.dark > 6, `la calabaza del camino se enciende al acercarse (${near.lit.toFixed(2)}) y ${near.dark} siguen apagadas`);
await t.shot(`halloween-twisted${mobile ? "-movil" : ""}`);
for (const name of ["fantasmas voladores", "fantasmas a pie", "mecedora", "escoba", "libros voladores"]) check(found.includes(name), `twisted: «${name}»`);
const walker = await t.evaluate(() => {
 const { x, z, turn } = window.__world.ghosts["fantasmas a pie"][0];
 return { x: x + Math.sin(turn) * 1.6, z: z + Math.cos(turn) * 1.6 };
});
await t.put(walker.x, walker.z, { withWoody: false, settle: 100 });
let shouted = false;
for (let i = 0; i < 12 && !shouted; i++) {
 await wait(150);
 shouted = (await t.toasts()).some((text) => /^¡(Bu|Uu)/.test(text));
}
check(shouted, "un fantasma que te cruzas te da el susto");
await t.put(2.4, -31.6, { withWoody: false, settle: 300 });
const swing = () => t.evaluate(() => window.__world.scene.getObjectByName("puerta de la torre").rotation.y);
await t.evaluate(() => Object.assign(window.__world.doors["puerta de la torre"], { phase: "shut", t: 99 }));
await wait(2600);
const opened = await swing();
await wait(4600);
const closed = await swing();
check(opened < -1.6 && closed > -0.1, `la puerta de la torre se abre sola (${opened.toFixed(2)}) y se cierra de golpe (${closed.toFixed(2)})`);
const fps = await t.fps(2);
check(fps > 50, `twisted: ${fps} fps`);
await hunt(t, "twisted", 0);
const nine = (await saved(t)).sets?.["trece-calabazas"] ?? [];
check(nine.length === 9, `quedan guardadas (${nine.length})`);
await t.done();

t = await open({ query: `?world=living&${DATE}&hora=20:00`, mobile, prepare: seeded(nine) });
await enter(t);
check((await names(t)).includes("calabaza de la puerta"), "living: calabazas en las puertas");
check((await names(t)).includes("fantasmas voladores"), "living: fantasmas por los caminos");
await wears(t, "living");
await hunt(t, "living", 9);
const eleven = (await saved(t)).sets?.["trece-calabazas"] ?? [];
await t.done();

t = await open({ query: `?world=cosmic&${DATE}`, mobile, prepare: seeded(eleven) });
await enter(t);
found = await names(t);
check(found.includes("disfraz de astronauta") && !found.includes("escafandra de Woody"), "cosmic: el alien va de astronauta y Woody deja la escafandra");
check(found.includes("fantasmas voladores"), "cosmic: fantasmas con antenas");
await wears(t, "cosmic");
await hunt(t, "cosmic", 11);
check(Boolean((await saved(t)).unlocked?.["trece-calabazas"]), "con las 13 se desbloquea «Truco o trato»");
await t.done();

t = await open({ query: `?debug=eventos&world=living&${DATE}`, mobile });
await enter(t);
await hunt(t, "living", 0);
check(!(await saved(t)).sets?.["trece-calabazas"], "con el panel, el reto se puede probar pero no se guarda");
await t.done();

t = await open({ query: `?world=twisted&${DATE}`, mobile, prepare: (page) => page.emulateMediaFeatures([{ name: "prefers-reduced-motion", value: "reduce" }]) });
await enter(t);
found = await names(t);
check(!["murciélagos ante la luna", "fantasmas voladores", "fantasma de la puerta", "escoba"].some((name) => found.includes(name)), "con menos movimiento no hay murciélagos, fantasmas ni puertas que se abran");
await t.done();

if (!mobile) {
 t = await open({ query: `?world=twisted&${DATE}&hora=medianoche` });
 await enter(t);
 const strikes = () => t.evaluate(() => window.__world.audio.played["muestra:campanada"] ?? 0);
 const before = await strikes();
 await wait(30000 + 13 * 2400 + 3000);
 const rung = (await strikes()) - before;
 check(rung === 13, `a medianoche la torre da ${rung} campanadas`);
 await t.done();
}

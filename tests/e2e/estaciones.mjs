import { open, check, wait } from "./common.mjs";

// Las cuatro estaciones en los tres mundos: qué se monta en cada una, qué manda en Navidad y qué cuenta para el logro.
// node tests/e2e/estaciones.mjs [movil]
const mobile = process.argv.includes("movil");
const EXPECTED = {
 living: { primavera: ["pétalos en el estanque"], verano: ["luciérnagas de verano"], otono: ["hojarasca"], invierno: ["nieve ligera"] },
 twisted: { primavera: ["flores pálidas"], verano: ["luciérnagas verdosas"], otono: ["remolinos de hojas"], invierno: ["nieve en espiral"] },
 cosmic: { primavera: ["esporas luminosas"], verano: ["polen"], otono: ["cápsulas que caen"], invierno: ["cristal de hielo", "nieve hacia arriba"] },
};
const SEASONAL = Object.values(EXPECTED).flatMap((world) => Object.values(world).flat());
const mounted = (t, names) =>
 t.evaluate((names) => {
  const found = [];
  window.__world.scene.traverse((node) => names.includes(node.name) && found.push(node.name));
  return found;
 }, names);
const enter = async (t) => {
 if (!mobile) return t.enter();
 await t.page.tap(".overlay__enter");
 await t.page.waitForFunction(() => window.__world.rig.intro === 0, { timeout: 25000 });
};
const same = (a, b) => a.length === b.length && a.every((one) => b.includes(one));

for (const [world, stations] of Object.entries(EXPECTED)) {
 for (const [station, names] of Object.entries(stations)) {
  const t = await open({ query: `?world=${world}&estacion=${station}`, mobile });
  await enter(t);
  await wait(1500);
  const found = await mounted(t, SEASONAL);
  check(same(found, names), `${world}, ${station}: solo lo suyo (${found.join(", ")})`);
  const fps = await t.fps(2);
  check(fps > 50, `${world}, ${station}: ${fps} fps`);
  await t.shot(`estacion-${world}-${station}${mobile ? "-movil" : ""}`);
  await t.done();
 }
}

let t = await open({ query: "?estacion=invierno&temporada=navidad", mobile });
await enter(t);
const snow = await mounted(t, ["nieve ligera", "nieve que cae"]);
check(same(snow, ["nieve que cae"]), "en Navidad manda su nieve: la del invierno no se monta");
await t.done();

const still = (page) => page.emulateMediaFeatures([{ name: "prefers-reduced-motion", value: "reduce" }]);
for (const [world, station, name] of [["living", "invierno", "nieve ligera"], ["twisted", "otono", "remolinos de hojas"], ["cosmic", "verano", "polen"]]) {
 t = await open({ query: `?world=${world}&estacion=${station}`, mobile, prepare: still });
 await enter(t);
 check((await mounted(t, [name])).length === 0, `con menos movimiento, sin «${name}»`);
 await t.done();
}

const saved = () => t.evaluate(() => JSON.parse(localStorage.getItem("planeta-logros") ?? "{}"));
t = await open({ query: "?estacion=otono", mobile, prepare: (page) => page.evaluateOnNewDocument(() => localStorage.setItem("planeta-logros", JSON.stringify({ version: 1, unlocked: {}, counts: {}, sets: { "cuatro-estaciones": ["verano"] } }))) });
await enter(t);
check(Boolean((await saved()).unlocked["cuatro-estaciones"]), "la segunda estación visitada da «Las cuatro estaciones»");
await t.done();
t = await open({ query: "?debug=eventos&estacion=otono", mobile });
await enter(t);
check(!(await saved()).sets?.["cuatro-estaciones"], "con el panel de eventos, la estación no cuenta");
await t.done();

import { open, check, wait } from "./common.mjs";

const t = await open();
const musicRequests = [];
t.page.on("request", (request) => {
 if (new URL(request.url()).pathname.endsWith("/musica/jardin-japones.mp3")) musicRequests.push(request.url());
});
await t.enter();
check(musicRequests.length === 0, "la música del jardín aún no se descarga al aterrizar");
const L = await t.evaluate(async () => {
 const m = await import("/src/worlds/living/layout.js");
 return { GARDEN: m.GARDEN, signs: m.SIGNPOSTS.map((s) => s.text), cherries: m.SCATTER.trees.filter((tree) => tree.kind === "cherry" && Math.hypot(tree.x - m.GARDEN.x, tree.z - m.GARDEN.z) < 11).length };
});
const { GARDEN } = L;
const found = await t.evaluate(() => {
 const seen = {};
 window.__world.scene.traverse((o) => {
  if (!o.isMesh || !o.name) return;
  if (["torii", "puente rojo", "casa de té", "koi", "farol japonés", "piedra del estanque"].includes(o.name)) seen[o.name] = (seen[o.name] ?? 0) + (o.isInstancedMesh ? o.count : 1);
 });
 return seen;
});
check(found.torii === 1 && found["casa de té"] === 1 && found["puente rojo"] === 1, "están el torii, la casa de té y el puente rojo");
check(found.koi >= 6 && found["farol japonés"] === GARDEN.lamps.length && found["piedra del estanque"] > 15, `kois (${found.koi}), faroles (${found["farol japonés"]}) y piedras del estanque (${found["piedra del estanque"]}), con instancias`);
check(L.signs.includes("JARDÍN") && L.cherries >= 3, `cartel «JARDÍN» y cerezos alrededor (${L.cherries})`);

const [fx, fz] = GARDEN.bridge.from, [, tz] = GARDEN.bridge.to;
await t.put(fx, fz - 0.9, { withWoody: false, settle: 500 });
await t.page.keyboard.down("KeyS");
let top = 0;
for (let i = 0; i < 16; i++) {
 await wait(150);
 top = Math.max(top, (await t.pos()).y);
}
await t.page.keyboard.up("KeyS");
const end = await t.pos();
check(end.z > tz - 0.3 && top > 0.25, `el puente se cruza andando (llega a z ${end.z}; sube ${top.toFixed(2)} m en el lomo)`);

const koiAt = () => t.evaluate(() => { let p = null; window.__world.scene.traverse((o) => { if (o.name === "koi") { const m = new o.matrix.constructor(); o.getMatrixAt(0, m); p = [m.elements[12], m.elements[14]]; } }); return p; });
const a = await koiAt();
await wait(1500);
const b = await koiAt();
check(Math.hypot(a[0] - b[0], a[1] - b[1]) > 0.1, `los kois nadan (${Math.hypot(a[0] - b[0], a[1] - b[1]).toFixed(2)} m en 1,5 s)`);

await t.put(GARDEN.bench.x + 1.1, GARDEN.bench.z + 0.55, { withWoody: false });
await t.page.waitForFunction(() => {
 const loop = window.__world.audio.extraLoops().japan;
 return loop?.set > 0.18 && loop.heard > 0.0005;
}, { timeout: 12000 }).catch(() => {});
const music = await t.evaluate(() => ({ loop: window.__world.audio.extraLoops().japan, duration: window.__world.audio.loaded().japan }));
check(musicRequests.length === 1 && music.loop?.set > 0.18 && music.loop.heard > 0.0005 && music.duration > 120, "al acercarse al jardín se descarga y se reproduce jardin-japones.mp3");
check((await t.hint()) === "Leer «La leyenda de Tanabata»", `junto al banco aparece «${await t.hint()}»`);
await t.page.keyboard.press("KeyE");
const story = '[role="dialog"][aria-label="La leyenda de Tanabata"]';
await t.page.waitForSelector(story, { timeout: 3500 }).catch(() => {});
const storyText = await t.text(story);
check(storyText?.includes("Orihime") && storyText.includes("urracas"), "el banco abre «La leyenda de Tanabata»");
if (storyText) {
 await wait(450);
 await t.shot("jardin-tanabata");
 await t.page.keyboard.press("Escape");
 await t.page.waitForSelector(story, { hidden: true });
}
await t.page.click(".sound-toggle");
await wait(450);
check(await t.evaluate(() => window.__world.audio.master() < 0.001), "el botón de silencio también silencia la música del jardín");
await t.page.click(".sound-toggle");
await t.put(0, 7.5);
check(!(await t.evaluate(() => window.__world.audio.extraLoops().japan)), "la música se retira al salir del jardín");
await t.done();

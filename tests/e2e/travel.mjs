import { open, check, wait } from "./common.mjs";

const shots = process.argv.includes("capturas");
const t = await open();
const state = () =>
 t.evaluate(() => {
  const w = window.__world;
  return { world: w.world().id, voyage: w.voyage.phase, phase: w.ship?.flight.phase, hidden: w.player.hidden, bend: w.rig.bend, space: w.rig.space, moment: document.documentElement.dataset.momento, overlay: !!document.querySelector(".travel--on"), canvas: document.querySelector("canvas").style.visibility };
 });
const until = async (test, timeout = 40000) => {
 const from = Date.now();
 while (Date.now() - from < timeout) {
  if (test(await state())) return true;
  await wait(150);
 }
 return false;
};
const countPipelines = () =>
 t.evaluate(() => {
  const pipelines = window.__world.renderer._pipelines;
  window.__hot = [];
  if (!pipelines.__counted) {
   const create = pipelines._getRenderPipeline.bind(pipelines);
   pipelines._getRenderPipeline = (renderObject, ...rest) => {
    window.__hot.push(`${renderObject.material.type} · ${renderObject.object.type}${renderObject.object.name ? ` «${renderObject.object.name}»` : ""}`);
    return create(renderObject, ...rest);
   };
   pipelines.__counted = true;
  }
 });
const hot = () => t.evaluate(() => [...new Set(window.__hot)]);

const loaded = () => t.evaluate(() => performance.getEntriesByType("resource").map((entry) => entry.name).filter((name) => /worlds\/twisted\//.test(name)).length);
check((await loaded()) === 0, "al entrar en The Living World no se ha descargado nada de The Twisted Moon");
await t.enter();

await t.evaluate(() => window.__world.section("Sobre mí"));
await wait(500);
const offer = await t.evaluate(() => ({ title: document.querySelector(".modal__title")?.textContent, button: document.querySelector(".modal__voyage")?.textContent }));
check(/Twisted Moon/.test(offer.button ?? ""), `el botón «Sobre mí» ofrece el viaje: «${offer.title}» → «${(offer.button ?? "").trim()}»`);
if (shots) await t.shot("viaje-0-oferta");
await t.evaluate(() => document.querySelector(".modal__voyage").click());
check(await until((s) => s.phase === "igniting" || s.phase === "ascending", 4000), "al aceptarlo, la nave despega sola");
check(await until((s) => s.phase === "orbit" || s.voyage !== "idle", 16000), "llega a la órbita");
const sky = await t.evaluate(() => ({ names: window.__world.space.names, open: window.__world.space.open }));
check(sky.open.join() === "twisted,cosmic" && sky.names.length === 2, `desde la órbita se pueden elegir The Twisted Moon y The Cosmic Lab (abiertos: ${sky.open.join(", ")}; a la vista: ${sky.names.join(", ")})`);
if (shots) {
 await wait(300);
 await t.shot("viaje-1-orbita-mundo1");
}
check(await until((s) => s.voyage === "leaving", 6000), "y sale hacia The Twisted Moon");
if (shots) {
 await wait(700);
 await t.shot("viaje-2-saliendo");
}
check(await until((s) => s.overlay, 5000), `la pantalla del viaje cubre la escena: «${(await t.text(".travel__name")) ?? ""}»`);
if (shots) {
 await wait(900);
 await t.shot("viaje-3-pantalla");
}
check(await until((s) => s.voyage === "loading" && s.world === "twisted", 15000), "con la pantalla cubierta se cambia de mundo");
check((await loaded()) > 0, `y solo entonces se descarga The Twisted Moon (${await loaded()} módulos)`);
await countPipelines();
const from = Date.now();
check(await until((s) => s.voyage === "arriving", 60000), `el mundo 2 se monta y se compila detrás de la pantalla (${((Date.now() - from) / 1000).toFixed(1)} s)`);
let now = await state();
check(now.phase === "orbit" && now.hidden && now.bend === 1 && now.canvas === "", `al destaparse, la nave está en la órbita de The Twisted Moon, con el mundo cerrado en planeta (fase ${now.phase}, curva ${now.bend})`);
check(now.moment === "night", `en The Twisted Moon es de noche (${now.moment})`);
await t.evaluate(() => (window.__hot = []));
await wait(1400);
if (shots) await t.shot("viaje-4-orbita-mundo2");
check(await until((s) => s.phase === "descending", 6000), "y baja sola");
if (shots) {
 for (let i = 0; i < 5; i++) {
  await wait(1000);
  await t.shot(`viaje-5-bajada-${i}`);
 }
}
check(await until((s) => s.phase === "idle" && s.voyage === "idle" && !s.hidden, 12000), "aterriza y el astronauta sale");
await wait(1500);
const compiled = await hot();
check(compiled.length === 0, `0 pipelines en caliente desde que se destapa hasta después de aterrizar${compiled.length ? ": " + compiled.join(", ") : ""}`);
now = await state();
const spot = await t.pos();
check(now.world === "twisted" && now.bend === 0 && Math.hypot(spot.x, spot.z) < 8, `está en The Twisted Moon, junto a la plataforma, con el suelo plano (${spot.x}, ${spot.z}; mundo ${now.world}, curva ${now.bend})`);
check((await t.evaluate(() => !document.querySelector(".theme-toggle"))), "sin botón de día y noche: aquí siempre es de noche");
if (shots) await t.shot("viaje-6-en-tierra");
const before = await t.pos();
await t.hold("KeyS", 900);
const after = await t.pos();
check(after.z - before.z > 1.5, `se puede andar (${before.z} → ${after.z})`);
await t.page.keyboard.press("KeyN");
await wait(600);
check((await state()).moment === "night", "la tecla N no cambia la noche");
await t.evaluate(() => window.__world.section("Sobre mí"));
await wait(700);
const aboutOpen = await t.evaluate(() => Boolean(document.querySelector(".sheet .about")));
await t.evaluate(() => document.querySelector(".about__walk button")?.click());
await wait(700);
check(aboutOpen && (await t.woody()).mode === "guide", "en The Twisted Moon, «Sobre mí» abre el panel con todo y, desde él, Woody guía hasta la casa sobre tronco");
await t.evaluate(() => window.dispatchEvent(new KeyboardEvent("keydown", { code: "KeyG" })));
await wait(200);
await t.evaluate(() => document.querySelector(".woody-menu__list") && window.dispatchEvent(new KeyboardEvent("keydown", { code: "KeyG" })));
await t.evaluate(() => window.__world.section("Proyectos"));
await wait(500);
check(/Living World/.test((await t.text(".modal__voyage")) ?? ""), `«Proyectos» ofrece volver: «${((await t.text(".modal__voyage")) ?? "").trim()}»`);
await t.page.keyboard.press("Escape");
await wait(400);

await t.put(0, 5.6, { withWoody: false, settle: 1000 });
check(/Subir a la nave/.test((await t.hint()) ?? ""), `junto a la nave: «${await t.hint()}»`);
await t.page.keyboard.press("KeyE");
check(await until((s) => s.phase === "orbit", 16000), "despega de The Twisted Moon y llega a la órbita");
const back = await t.evaluate(() => window.__world.space.open);
check(back.join() === "living,cosmic", `desde aquí se puede volver a The Living World o seguir a The Cosmic Lab (abiertos: ${back.join(", ")})`);
if (shots) {
 await wait(600);
 await t.shot("viaje-7-orbita-vuelta");
}
await wait(400);
const helped = await t.text(".help-strip");
await t.page.keyboard.press("KeyV");
check(await until((s) => s.voyage === "leaving", 3000), "con la tecla V sale hacia The Living World");
await wait(400);
const cleared = await t.text(".help-strip");
check(helped === "Elige un mundo" && !cleared, `en órbita la píldora de ayuda dice «${helped}» y se quita al elegir (después: ${JSON.stringify(cleared ?? null)})`);
check(await until((s) => s.voyage === "loading" && s.world === "living", 15000), "se cambia de mundo");
await countPipelines();
check(await until((s) => s.voyage === "arriving", 90000), "The Living World se vuelve a montar detrás de la pantalla");
await t.evaluate(() => (window.__hot = []));
check(await until((s) => s.phase === "idle" && s.voyage === "idle" && !s.hidden, 20000), "y aterriza en The Living World");
await wait(1500);
const again = await hot();
check(again.length === 0, `0 pipelines en caliente al volver${again.length ? ": " + again.join(", ") : ""}`);
now = await state();
check(now.world === "living" && now.moment === "day" && (await t.evaluate(() => !!document.querySelector(".theme-toggle"))), `de vuelta en The Living World, con su hora (${now.moment}) y su botón de día y noche`);
if (shots) await t.shot("viaje-8-de-vuelta");
await t.done();

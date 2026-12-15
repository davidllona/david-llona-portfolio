import { open, check, wait } from "./common.mjs";
import { QUEST_STOPS, STOP_PROPS, TELESCOPE } from "../../src/worlds/twisted/layout.js";
import { STOPS, TIMELINE } from "../../src/content/twisted.js";

const VIEWS = {
 ancho: { viewport: { width: 1440, height: 900 } },
 movil: { mobile: true, viewport: { width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true } },
 tumbado: { mobile: true, viewport: { width: 844, height: 390, deviceScaleFactor: 2, isMobile: true, hasTouch: true } },
};
const name = process.argv[2] ?? "ancho";
const view = VIEWS[name];
const t = await open({ ...view, query: "?world=twisted" });
if (view.mobile) await t.page.tap(".overlay__enter").catch(() => {});
await t.enter().catch(() => {});
const shot = (what) => t.shot(`mundo2-${name}-${what}`);
const unlocked = (id) => t.evaluate((id) => Boolean(JSON.parse(localStorage.getItem("planeta-logros") ?? "{}").unlocked?.[id]), id);
const use = async () => {
 if (!view.mobile) return t.page.keyboard.press("KeyE");
 await t.page.waitForSelector(".touch__action", { timeout: 4000 }).catch(() => {});
 const at = await t.center(".touch__action");
 if (at) await t.page.touchscreen.tap(...at);
};
const tap = (at) => (view.mobile ? t.page.touchscreen.tap(...at) : t.page.mouse.click(...at));

const moon = await t.evaluate(() => {
 const w = window.__world, away = w.bigMoon.position.clone().sub(w.camera.position);
 return (Math.atan(w.bigMoon.scale.x / away.length()) * 180) / Math.PI;
});
check(moon > 4.5, `la luna gigante vuelve a verse entera: ${moon.toFixed(1)}° de radio`);

const openCard = (id) =>
 t.evaluate(async (id) => {
  const { emit } = await import("/src/experience/state.js");
  const { taleCard } = await import("/src/content/cards.js");
  const text = await import("/src/content/twisted.js");
  const card = id === "torre" ? { ...taleCard("torre", text.TIMELINE), timeline: text.TIMELINE.milestones } : { ...taleCard(id, text.STOPS[id]), gear: "1/4" };
  emit("open", card);
 }, id);
const closeCard = async () => {
 await t.page.keyboard.press("Escape");
 await wait(700);
};
const spills = () =>
 t.evaluate(() => {
  const board = document.querySelector(".colgante__board");
  const frame = board.getBoundingClientRect();
  const out = [];
  for (const node of board.querySelectorAll("p, li, h2, h3, figcaption, .proceso, .modal__timeline, .colgante__polaroid")) {
   const box = node.getBoundingClientRect();
   if (!box.width || getComputedStyle(node).visibility === "hidden") continue;
   const spill = Math.max(frame.left - box.left, box.right - frame.right, frame.top - box.top, box.bottom - frame.bottom);
   if (spill > 4) out.push(`${node.className || node.tagName} ${spill.toFixed(0)}px`);
  }
  return out;
 });

await openCard("torre");
await t.page.waitForSelector(".modal__timeline--plegada", { timeout: 6000 }).catch(() => {});
await wait(1800);
const folded = await t.evaluate(() => ({ dates: document.querySelectorAll(".modal__hito").length, open: document.querySelectorAll(".modal__timeline--plegada .is-abierto").length, hands: document.querySelector(".reloj__agujas").style.transform }));
check(folded.dates === TIMELINE.milestones.length && folded.open === 1, `la línea del tiempo se pliega: ${folded.dates} fechas a la vista y ${folded.open} hito abierto`);
await t.page.$$eval(".modal__hito", (dates) => dates[2].click());
await wait(1100);
const unfolded = await t.evaluate(() => ({ third: document.querySelectorAll(".modal__hito")[2].getAttribute("aria-expanded"), open: document.querySelectorAll(".modal__timeline--plegada .is-abierto").length, hands: document.querySelector(".reloj__agujas").style.transform }));
check(unfolded.third === "true" && unfolded.open === 1 && unfolded.hands !== folded.hands, "tocar otra fecha abre ese hito, cierra el anterior y las agujas del reloj dan vueltas");
check((await spills()).length === 0, `la carta de la torre no se desborda (${(await spills()).join(", ") || "nada se sale"})`);
await shot("torre");
await closeCard();

await t.put(QUEST_STOPS["casa-arbol"].x, QUEST_STOPS["casa-arbol"].z, { settle: 1200 });
await use();
await wait(1800);
const unplugged = await t.evaluate(() => ({ title: document.querySelector(".modal h2, .modal__title")?.textContent ?? "", photos: document.querySelectorAll(".colgante__polaroid img").length, voyage: document.querySelector(".modal__voyage")?.textContent ?? "" }));
check(/desenchufada/i.test(unplugged.title) && unplugged.photos === 0 && /Cosmic Lab/.test(unplugged.voyage), `en la casa del árbol queda la consola desenchufada, sin fotos de juegos y con viaje a The Cosmic Lab: «${unplugged.title}» · «${unplugged.voyage.trim()}»`);
check(/otro planeta/.test((await t.speech()) ?? ""), `Woody dice que los juegos se han ido a otro planeta: «${await t.speech()}»`);
await shot("casa-arbol");
await closeCard();

await openCard("alquimista");
await t.page.waitForSelector(".proceso__legend", { timeout: 6000 }).catch(() => {});
await wait(2200);
const legend = await t.evaluate(() => {
 const items = [...document.querySelectorAll(".proceso__legend li")].map((li) => li.getBoundingClientRect());
 const overlap = items.some((a, i) => items.some((b, j) => i < j && a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1));
 return { count: items.length, steps: document.querySelectorAll(".proceso__step").length, overlap };
});
check(legend.count === STOPS.alquimista.steps.length && legend.steps === legend.count && !legend.overlap, `la escalera del proceso: ${legend.steps} peldaños y sus nombres en la leyenda, sin pisarse`);
check((await spills()).length === 0, `la carta del alquimista no se desborda (${(await spills()).join(", ") || "nada se sale"})`);
await shot("alquimista");
await closeCard();

await t.put(TELESCOPE.x, TELESCOPE.z, { settle: 1200 });
await use();
await wait(600);
const watching = await t.evaluate(() => ({ guide: Boolean(document.querySelector(".sky-guide, .stargaze")), card: Boolean(document.querySelector(".modal__card")) }));
check(!watching.guide && !watching.card, "el observatorio ya no abre constelaciones: primero enseña el planeta");
await t.page.waitForSelector(".modal__card", { timeout: 6000 }).catch(() => {});
check(await t.evaluate(() => Boolean(document.querySelector(".modal__card"))), "y después sale su carta");
await closeCard();

await t.evaluate(() => {
 const q = window.__world.quest;
 ["alquimista", "casa-arbol", "casita", "invernadero"].forEach((id) => q.collect(id));
 q.start();
});
await t.put(STOP_PROPS.spyglass.x + 0.25, STOP_PROPS.spyglass.z + 1.3, { withWoody: false, settle: 900 });
check((await t.hint()) === "Mirar por el catalejo", `junto a la torre hay un catalejo: «${await t.hint()}»`);
await use();
await t.page.waitForSelector(".sky-guide", { timeout: 5000 }).catch(() => {});
await wait(2000);
check(/1\/6|0\/6/.test(await t.text(".sky-guide__count")), `mirar por él apunta al cielo y explica el juego: «${await t.text(".sky-guide__caption")}»`);
const stars = await t.evaluate(() => window.__world.canisMajor.points.map((p) => [p.x, p.y, p.z]));
await tap(await t.screen(...stars[3]));
await wait(350);
check((await t.text(".sky-guide__count")) === "0/6 estrellas", "una estrella fuera de orden no cuenta");
if (view.mobile) {
 for (const star of stars) {
  await tap(await t.screen(...star));
  await wait(400);
 }
} else {
 for (let i = 0; i < stars.length; i++) {
  await t.page.keyboard.press("KeyE");
  await wait(400);
 }
}
await wait(400);
check((await t.text(".sky-guide__caption"))?.includes("Can Mayor") && (await unlocked("mitologo")), `${view.mobile ? "tocando" : "con la E"} se unen las seis y sale el Can Mayor: «${await t.text(".sky-guide__caption")}»`);
await shot("can-mayor");
const back = await t.evaluate(async () => {
 const from = Date.now();
 while (Date.now() - from < 8000 && (document.querySelector(".sky-guide") || window.__world.rig.focus)) await new Promise((done) => setTimeout(done, 200));
 return !document.querySelector(".sky-guide") && window.__world.rig.focus === null;
});
check(back, "al rato el cielo se cierra y la cámara vuelve");
const saved = await t.evaluate(() => JSON.parse(localStorage.getItem("luna-reloj") ?? "{}"));
check(JSON.stringify(saved).includes("canMayor"), "el Can Mayor queda guardado con la partida de la luna");
await t.page.waitForFunction(() => window.__world.ui3d.hint?.text === "Mirar el Can Mayor", { timeout: 4000 }).catch(() => {});
check((await t.hint()) === "Mirar el Can Mayor", `y el catalejo ahora invita a volver a mirarlo: «${await t.hint()}»`);
await use();
await t.page.waitForSelector(".sky-guide", { timeout: 5000 }).catch(() => {});
await wait(300);
check(/6\/6/.test(await t.text(".sky-guide__count")), "volver a mirar enseña la constelación ya dibujada");
await t.page.click(".sky-guide__close").catch(() => t.page.keyboard.press("Escape"));
await wait(500);
check(await t.evaluate(() => !document.querySelector(".sky-guide") && window.__world.rig.focus === null), "«Dejar de mirar» cierra el cielo");
await t.done();

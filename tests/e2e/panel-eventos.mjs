import { open, check, wait } from "./common.mjs";
import { TABLE } from "../../src/worlds/twisted/newYear/grapes.js";

// El panel de eventos (?debug=eventos): qué enseña, qué cambia y qué deja sin contar. node tests/e2e/panel-eventos.mjs
const loads = [];
const watch = (page) => page.on("request", (request) => loads.push(request.url()));
let t = await open({ prepare: watch });
check((await t.evaluate(() => document.querySelector(".events"))) === null && !loads.some((url) => /EventsPanel/.test(url)), "sin ?debug=eventos no hay panel ni se descarga su código");
await t.done();

const text = (selector) => t.evaluate((selector) => document.querySelector(selector)?.textContent.trim() ?? null, selector);
const go = async (label, value) => {
 await Promise.all([
  t.page.waitForNavigation({ waitUntil: "load" }),
  t.evaluate((label, value) => {
   const select = [...document.querySelectorAll(".events__row")].find((row) => row.textContent.startsWith(label)).querySelector("select");
   Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, "value").set.call(select, value);
   select.dispatchEvent(new Event("change", { bubbles: true }));
  }, label, value),
 ]);
 await t.page.waitForFunction(() => !document.querySelector("#loader") && document.querySelector(".events") && !document.querySelector(".overlay__enter")?.disabled, { timeout: 90000 });
};
const query = () => t.evaluate(() => Object.fromEntries(new URLSearchParams(location.search)));

t = await open({ query: "?debug=eventos&temporada=&nochevieja=&hora=" });
check((await text(".events__now"))?.includes("Hoy"), `el panel dice qué hay hoy y qué se ve: «${await text(".events__now")}»`);
await t.shot("panel");
await go("Estación", "otono");
await go("Hora", "atardecer");
let asked = await query();
check(asked.debug === "eventos" && asked.estacion === "otono" && asked.hora === "atardecer", `cada cambio va a la dirección y el panel sigue (${JSON.stringify(asked)})`);
await t.enter();
check((await t.evaluate(() => window.__world.theme.name)) === "dusk", "«Atardecer» pone el mundo al atardecer");
await go("Evento", "nochevieja");
asked = await query();
check(asked.world === "twisted" && asked.nochevieja === "1" && !asked.hora, "Nochevieja lleva a The Twisted Moon con el reloj del 31 de diciembre");
check((await text(".events__now")).includes("23:59:30"), "el reloj espera en las 23:59:30");
await t.enter();
await wait(1500);
const near = await t.evaluate(() => ({ x: window.__world.player.position.x, z: window.__world.player.position.z }));
check(Math.hypot(near.x - TABLE.x, near.z - TABLE.z) < 4, "se empieza junto a la mesa de las uvas");
await t.page.waitForFunction(() => window.__world.newYear.run.phase === "tolling", { timeout: 40000 }).catch(() => {});
await t.page.waitForFunction(() => window.__world.newYear.run.eaten >= 1, { timeout: 20000 }).catch(() => {});
await wait(300);
const first = await t.evaluate(() => ({ clock: document.querySelector(".events__now").textContent, eaten: window.__world.newYear.run.eaten }));
check(first.eaten === 1 && /0:00:0[01]/.test(first.clock), `la primera campanada suena sola a las doce en punto (${first.clock})`);
await t.shot("panel-uvas");
await t.page.waitForFunction(() => window.__world.newYear.run.phase === "cheers", { timeout: 50000 }).catch(() => {});
await wait(1200);
check((await text(".grapes__cheers")) === `¡Feliz ${new Date().getFullYear() + 1}!`, `y acaba con el brindis: «${await text(".grapes__cheers")}»`);
check(!(await t.evaluate(() => JSON.parse(localStorage.getItem("planeta-logros") ?? "{}").unlocked?.["doce-uvas"])), "pero «Las doce uvas» no se consigue con el panel");
await t.done();

t = await open({ query: "?debug=eventos&world=twisted&temporada=navidad&nochevieja=1&hora=", viewport: { width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true }, mobile: true });
await t.shot("panel-movil-portada");
await t.page.tap(".overlay__enter");
await t.page.waitForFunction(() => window.__world.rig.intro === 0, { timeout: 20000 });
await wait(1200);
const boxes = await t.evaluate(() => [".events", ".touch__stick", ".touch__jump"].map((one) => document.querySelector(one)?.getBoundingClientRect().toJSON()));
const apart = (a, b) => !a || !b || a.right <= b.left || b.right <= a.left || a.bottom <= b.top || b.bottom <= a.top;
check((await t.evaluate(() => !document.querySelector(".events--open"))) && apart(boxes[0], boxes[1]) && apart(boxes[0], boxes[2]), "en el móvil se pliega al jugar y no tapa la palanca ni el salto");
await t.shot("panel-movil-jugando");
await t.done();

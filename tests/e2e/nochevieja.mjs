import { open, check, wait } from "./common.mjs";
import { ACHIEVEMENTS } from "../../src/achievements/list.js";
import { GRAPES, LAST_STRIKE, TABLE } from "../../src/worlds/twisted/newYear/grapes.js";

const TWO_PI = Math.PI * 2;
const atTwelve = (angle) => Math.min(((angle % TWO_PI) + TWO_PI) % TWO_PI, TWO_PI - (((angle % TWO_PI) + TWO_PI) % TWO_PI)) < 0.03;
const watch = (list) => (page) => page.on("request", (request) => list.push(request.url()));
const state = (t) =>
 t.evaluate(() => {
  const w = window.__world, run = w.newYear.run, loops = w.audio.extraLoops();
  return {
   phase: run.phase,
   eaten: run.eaten,
   hud: document.querySelectorAll(".grapes__bar u[data-on='1']").length,
   cheers: document.querySelector(".grapes__cheers")?.textContent.trim() ?? null,
   hour: w.towerClock.hourAngle,
   minute: w.towerClock.minuteAngle,
   strikes: w.audio.played["muestra:campanada"] ?? 0,
   quarters: w.audio.played["muestra:cuarto"] ?? 0,
   music: loops["musica-1"]?.set ?? null,
   fireworks: w.scene.getObjectByName("fuegos artificiales")?.visible ?? false,
   x: w.player.position.x,
   z: w.player.position.z,
  };
 });
const until = async (t, phase, timeout) => {
 await t.page.waitForFunction((phase) => window.__world.newYear.run.phase === phase, { timeout }, phase).catch(() => {});
 return state(t);
};
const year = new Date().getFullYear() + 1;

const requests = [];
let t = await open({ query: "?world=twisted&nochevieja=1&temporada=navidad&hora=20:30", prepare: watch(requests) });
await t.enter();
check(await t.evaluate(() => Boolean(window.__world.scene.getObjectByName("mesa de las uvas"))), "el 31 hay una mesa con las uvas junto al cohete");
await t.put(TABLE.x + 1.2, TABLE.z + 0.5, { settle: 1500 });
check((await t.hint()) === "Tomar las uvas", `junto a la mesa: «${await t.hint()}»`);
await t.page.waitForFunction(() => window.__world.audio.extraLoops()["musica-1"]?.set > 0.2, { timeout: 20000 }).catch(() => {});
const before = await state(t);
check(!atTwelve(before.hour), "antes, el reloj no marca las doce");
await t.shot("uvas-mesa");

await t.page.keyboard.press("KeyE");
await wait(GRAPES.wind * 1000 + 800);
let now = await state(t);
check(now.phase === "tolling" && atTwelve(now.hour) && atTwelve(now.minute), "al tomar las uvas, las agujas suben a las doce");
await t.page.keyboard.down("KeyW");
await wait(700);
await t.page.keyboard.up("KeyW");
const still = await state(t);
check(Math.hypot(still.x - now.x, still.z - now.z) < 0.05, "y el astronauta se queda quieto mirando la torre");
await t.shot("uvas-agujas");
await wait((GRAPES.first - GRAPES.wind) * 1000);
now = await state(t);
check(now.quarters === GRAPES.quarters.length && now.music < 0.1, `suenan los cuatro cuartos y la música se aparta (${now.quarters} toques; música a ${now.music})`);
await wait(GRAPES.gap * 3 * 1000);
now = await state(t);
check(now.eaten >= 3 && now.eaten <= 5 && now.hud === now.eaten, `una uva por campanada: van ${now.eaten} y el marcador enseña ${now.hud}`);
await t.shot("uvas-campanadas");

now = await until(t, "cheers", (LAST_STRIKE - GRAPES.first) * 1000 + 8000);
await wait(1500);
now = await state(t);
check(now.eaten === 12 && now.hud === 12 && now.strikes === 12, `doce campanadas, doce uvas (${now.strikes} toques)`);
check(now.cheers === `¡Feliz ${year}!`, `brindis: «${now.cheers}»`);
check(now.fireworks, "y fuegos artificiales sobre la torre");
await t.shot("uvas-feliz");
await wait(1800);
await t.shot("uvas-fuegos");
const unlocked = await t.evaluate(() => JSON.parse(localStorage.getItem("planeta-logros") ?? "{}").unlocked ?? {});
check(Boolean(unlocked["doce-uvas"]), "consigue «Las doce uvas»");

now = await until(t, "idle", 15000);
await wait(600);
now = await state(t);
check(!atTwelve(now.hour) && now.cheers === null && now.hud === 0, "al acabar, el reloj vuelve a su hora y el marcador se va");
await t.page.waitForFunction(() => window.__world.audio.extraLoops()["musica-1"]?.set > 0.2, { timeout: 8000 }).catch(() => {});
check((await state(t)).music > 0.2, "y la música vuelve");
const free = await state(t);
await t.page.keyboard.down("KeyS");
await wait(700);
await t.page.keyboard.up("KeyS");
const moved = await state(t);
check(Math.hypot(moved.x - free.x, moved.z - free.z) > 0.3, "y se puede volver a andar");
check((await t.text(".quick__trophy span")).endsWith(`/${ACHIEVEMENTS.length}`), "y no cuenta en el total");
await t.page.click(".quick__trophy");
await wait(600);
const panel = await t.evaluate(() => [...document.querySelectorAll('section[aria-label="Navidad"] .achievement__name')].map((one) => one.textContent));
check(panel.includes("Las doce uvas"), `sale en la sección «Navidad» de los logros (${panel.join(", ")})`);
await t.page.keyboard.press("Escape");
await t.done();

const plain = [];
t = await open({ query: "?world=twisted", prepare: watch(plain) });
await t.enter();
await t.put(TABLE.x + 1.2, TABLE.z + 0.5, { settle: 1500 });
check(!(await t.evaluate(() => Boolean(window.__world.scene.getObjectByName("mesa de las uvas")))) && (await t.hint()) !== "Tomar las uvas", "otro día no hay mesa ni uvas");
check(!plain.some((url) => /\/newYear\//.test(url)), "ni se descarga nada de Nochevieja");
await t.done();

t = await open({ query: "?world=twisted&nochevieja=1&temporada=navidad&hora=20:30", mobile: true });
await t.page.tap(".overlay__enter");
await t.page.waitForFunction(() => window.__world.rig.intro === 0, { timeout: 15000 });
await wait(900);
await t.put(TABLE.x + 1.2, TABLE.z + 0.5, { settle: 1500 });
const label = () => t.evaluate(() => document.querySelector(".touch__action")?.textContent.trim() ?? null);
check((await label()) === "Tomar las uvas", `en móvil el botón dice «${await label()}»`);
await t.shot("movil-uvas-mesa");
await t.page.tap(".touch__action");
await wait((GRAPES.first + GRAPES.gap * 2) * 1000 + 500);
now = await state(t);
check(now.phase === "tolling" && now.hud === now.eaten && now.eaten >= 2, `en móvil también: van ${now.eaten} uvas`);
await t.shot("movil-uvas-campanadas");
now = await until(t, "cheers", (LAST_STRIKE - GRAPES.first) * 1000 + 8000);
await wait(1800);
check((await state(t)).cheers === `¡Feliz ${year}!`, "y acaba con el brindis");
await t.shot("movil-uvas-feliz");
await t.done();

import { check, open, wait } from "./common.mjs";
import { ACHIEVEMENTS, WOODY_ACTS, WOODY_ALL } from "../../src/achievements/list.js";

// node tests/e2e/woody-logros.mjs [capturas]
const shots = process.argv.includes("capturas");
const t = await open();
const { page, evaluate } = t;
const unlocked = () => evaluate(() => Object.keys(JSON.parse(localStorage.getItem("planeta-logros") ?? "{}").unlocked ?? {}));
await t.enter();
await t.put(2, 38, { settle: 900 });

await page.keyboard.press("KeyE");
await wait(3500);
let have = await unlocked();
check(have.includes("primera-caricia") && !have.includes("mejor-amigo"), "la primera caricia da el suyo, y «Mejor amigo» sigue pidiendo tres");
await page.waitForFunction(() => !window.__world.player.gesture, { timeout: 8000 });
await page.keyboard.press("KeyF");
await wait(1200);
check((await unlocked()).includes("saque-de-honor"), "lanzar la pelota da «Saque de honor»");
check(await page.waitForFunction(() => JSON.parse(localStorage.getItem("planeta-logros")).unlocked["servicio-a-domicilio"], { timeout: 25000 }).then(() => true, () => false), "y que la traiga, «Servicio a domicilio»");

const rest = Object.entries(WOODY_ACTS).filter(([act]) => !["pet", "throw", "fetch"].includes(act));
const tell = (id) => evaluate(async (id) => (await import("/src/experience/state.js")).emit("woody-act", { id }), id);
for (const [act, id] of rest) {
 check(!(await unlocked()).includes(WOODY_ALL), `sin «${id}» no está el último`);
 await tell(act);
 if (!(await unlocked()).includes(id)) check(false, `«${act}» no da «${id}»`);
}
have = await unlocked();
check(Object.values(WOODY_ACTS).every((id) => have.includes(id)) && have.includes(WOODY_ALL), "con los diez llega «Uña y carne»");
check(new Set(ACHIEVEMENTS.map((one) => one.id)).size === ACHIEVEMENTS.length && new Set(ACHIEVEMENTS.map((one) => one.name)).size === ACHIEVEMENTS.length, `${ACHIEVEMENTS.length} logros, sin repetir id ni nombre`);

const hints = await evaluate(async () => {
 const { nextHint } = await import("/src/achievements/hints.js");
 const { SECRET_HINTS } = await import("/src/content/woody.js");
 const lines = Object.entries(SECRET_HINTS).filter(([, hint]) => !hint.world).map(([, hint]) => hint.line);
 return { left: Array.from({ length: 20 }, () => nextHint("cosmic")).flat().filter((line) => lines.includes(line)).length };
});
check(hints.left === 0, "ya conseguidos, Woody no da pistas de los suyos");

await page.keyboard.press("KeyL");
await wait(700);
const panel = await evaluate(() => [...document.querySelectorAll(".achievement")].filter((one) => one.querySelector(".achievement__group").textContent === "Woody").map((one) => ({ done: one.classList.contains("achievement--unlocked"), glyph: Boolean(one.querySelector(".badge g").children.length) })));
check(panel.length === 13 && panel.every((one) => one.glyph) && panel.filter((one) => one.done).length === 11, `en el panel salen los ${panel.length} de Woody, con su medalla`);
if (shots) {
 await evaluate(() => [...document.querySelectorAll(".achievement")].find((one) => /Mejor amigo/.test(one.textContent)).scrollIntoView({ block: "start" }));
 await wait(300);
 await t.shot("logros-panel");
}
await page.keyboard.press("Escape");
await wait(300);
if (shots) {
 await evaluate(() => {
  const w = window.__world, { x, z } = w.trophies.at;
  w.film = { position: [x, w.world().height(x, z) + 2.4, z + 5.2], look: [x, w.world().height(x, z) + 2.2, z], fov: 44 };
 });
 await t.put(-6, 8, { settle: 100 });
 await wait(900);
 await t.shot("logros-tablon");
}
await t.done();

const other = await open({ query: "?world=cosmic" });
await other.enter();
const given = await other.evaluate(async () => {
 const { nextHint } = await import("/src/achievements/hints.js");
 return Array.from({ length: 9 }, () => nextHint("cosmic"));
});
check(given.every((lines) => lines.length === 1) && new Set(given.flat()).size === 8, `en un mundo sin secretos da antes las suyas: «${given[0][0]}»`);
await other.done();

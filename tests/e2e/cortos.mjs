// Los cortos del autocine: desde un coche suena el piano, se ven los seis, con su cartela entre uno y otro, y se gana «Sesión completa»
// node tests/e2e/cortos.mjs [movil] [corto:segundo…] captura esos momentos con el reloj del programa parado
import { check, open, out, wait } from "./common.mjs";
import { CARS } from "../../src/worlds/cosmic/layout.js";

const folder = process.env.E2E_SHOTS ? out : "capturas/56-mundo3-J/despues/";
const mobile = process.argv.includes("movil");
const asked = process.argv.slice(2).filter((one) => /^\d/.test(one)).map((one) => one.split(":").map(Number));
const MOMENTS = asked.length ? asked : [[0, 15], [1, 6], [1, 15.5], [1, 23], [1, 29.8], [2, 18], [3, 6], [3, 12], [3, 21], [3, 38], [4, 20], [5, 16]];
const t = await open({ mobile, query: "?world=cosmic" });
if (mobile) await t.page.tap(".overlay__enter").catch(() => {});
await t.enter().catch(() => {});
const use = async () => {
 if (!mobile) return t.page.keyboard.press("KeyE");
 const at = await t.center(".touch__action");
 if (at) await t.page.touchscreen.tap(...at);
};
const piano = () => t.evaluate(() => window.__world.audio.extraLoops().piano?.set ?? 0);

const car = CARS[1];
await t.put(car.use.x, car.use.z, { settle: 1200 });
const outside = await piano();
await use();
await t.page.waitForFunction(() => window.__world.cinema.car !== null, { timeout: 5000 });
await wait(2500);
const inside = await piano();
check(inside > 0.2 && outside < 0.05, `el piano suena en el coche (${inside}) y fuera apenas (${outside})`);
check((await t.evaluate(() => window.__world.cinema.time)) < 4, "al subir, el corto empieza desde el principio");

for (const [short, time] of MOMENTS) {
 await t.evaluate((short, time) => {
  window.__world.shorts.clock.frozen = true;
  window.__world.shorts.seek(short, time);
 }, short, time);
 await wait(700);
 await t.page.screenshot({ path: `${folder}corto-${short + 1}-${String(time).replace(".", "_")}${mobile ? "-movil" : ""}.jpg`, type: "jpeg", quality: 88 });
}

if (!asked.length) {
 const lengths = await t.evaluate(() => window.__world.shorts.film.shorts.map((one) => one.length));
 check(lengths.length === 6 && lengths.every((one) => one >= 25 && one <= 45), `seis cortos de 25 a 45 s (${lengths.map((one) => one.toFixed(0)).join(", ")})`);
 await t.evaluate(() => {
  const { clock } = window.__world.shorts;
  clock.frozen = false;
  Object.assign(window.__world.cinema, { short: 0, time: 0, interval: false, whole: true, seen: new Set() });
 });
 const programme = () => t.evaluate(() => ({ short: window.__world.cinema.short, interval: window.__world.cinema.interval }));
 for (const [i, length] of lengths.entries()) {
  await t.evaluate((length) => (window.__world.cinema.time = length - 0.3), length);
  await wait(1500);
  const now = await programme();
  check(now.interval && now.short === i, `tras el corto ${i + 1} sale la cartela del siguiente`);
  if (i === 0) await t.page.screenshot({ path: `${folder}proximamente${mobile ? "-movil" : ""}.jpg`, type: "jpeg", quality: 88 });
  await t.evaluate(() => (window.__world.cinema.time = 4.4));
  await wait(400);
 }
 const unlocked = await t.evaluate(() => Boolean(JSON.parse(localStorage.getItem("planeta-logros") ?? "{}").unlocked?.["sesion-completa"]));
 check(unlocked, "vistos los seis desde el coche: logro «Sesión completa»");
 if (mobile) await t.page.tap(".cinema__button--leave");
 else await use();
 await t.page.waitForFunction(() => window.__world.cinema.car === null, { timeout: 5000 });
 await wait(2500);
 check((await piano()) < 0.05, "al bajar del coche el piano vuelve a oírse apenas");
}
console.log(t.pageErrors.join("\n") || "sin errores de página", t.logs.slice(0, 5).join("\n"));
await t.browser.close();
process.exit(0);

import { open, check, wait } from "./common.mjs";
import { POCKET, SOFA, ahead } from "../../src/worlds/cosmic/layout.js";
import { SOFA_TEXT, TESSERACT_TEXT } from "../../src/content/guinos.js";

// Los ocho gags del sofá, forzados uno a uno, y el teseracto jugable; con «movil» se hace en pantalla táctil
const VIEWS = {
 ancho: { viewport: { width: 1440, height: 900 } },
 movil: { mobile: true, viewport: { width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true } },
};
const name = process.argv[2] ?? "ancho";
const view = VIEWS[name];
const only = process.argv[3]?.split(",");
const t = await open({ ...view, query: `?world=cosmic${process.argv[4] ?? ""}` });
if (view.mobile) await t.page.tap(".overlay__enter").catch(() => {});
await t.enter().catch(() => {});
await wait(5000);
const use = async () => {
 if (!view.mobile) return t.page.keyboard.press("KeyE");
 await t.page.waitForSelector(".touch__action", { timeout: 4000 }).catch(() => {});
 const at = await t.center(".touch__action");
 if (at) await t.page.touchscreen.tap(...at);
};
const until = async (test, seconds) => {
 for (let i = 0; i < seconds * 5; i++) {
  if (await test()) return true;
  await wait(200);
 }
 return false;
};
const spot = ahead(SOFA, SOFA.turn, 1.2);
const state = () => t.evaluate(() => ({ ...window.__world.sofa.state, flight: undefined, restore: undefined }));
const sit = async (gag) => {
 await t.put(spot.x, spot.z, { settle: 1200 });
 check((await t.hint()) === SOFA_TEXT.sit, `delante del sofá: «${await t.hint()}»`);
 await t.evaluate((gag) => window.__world.sofa.next(gag), gag);
 await use();
};
const standUp = async () => {
 await until(async () => !(await state()).busy, 12);
 check((await t.hint()) === SOFA_TEXT.stand, `al acabar sigue sentado: «${await t.hint()}»`);
 await use();
 await wait(1600);
 check(!(await t.evaluate(() => window.__world.player.frozen)), "se levanta");
};

const MOMENTS = { palomitas: 2.4, canales: 2.0, vuelo: 3.6, pista: 3.6, casa: 2.6, nieve: 3.2, planeta: 5.2 };
for (const [gag, at] of Object.entries(MOMENTS)) {
 if (only && !only.includes(gag)) continue;
 await sit(gag);
 await wait(at * 1000);
 await t.shot(`sofa-${name}-${gag}`);
 const started = Date.now();
 await standUp();
 check(Date.now() - started < 9000, `${gag}: el gag no se alarga`);
}

if (!only || only.includes("teseracto")) {
 await sit("teseracto");
 await wait(2300);
 await t.shot(`sofa-${name}-teseracto`);
 check((await t.hint()) === TESSERACT_TEXT.stay, `en el teseracto se ofrece quedarse: «${await t.hint()}»`);
 await use();
 const inside = await until(async () => (await state()).inside && !(await t.evaluate(() => window.__world.player.frozen)), 6);
 check(inside, "con la E se queda en el teseracto y anda suelto");
 const books = { x: POCKET.x + 2.6, z: POCKET.z - 5.1 };
 await t.put(books.x, books.z, { withWoody: false, settle: 1200 });
 check((await t.hint()) === TESSERACT_TEXT.push, `junto a la estantería: «${await t.hint()}»`);
 for (let i = 0; i < 5; i++) {
  await use();
  await wait(700);
 }
 await wait(1200);
 await t.shot(`sofa-${name}-teseracto-david`);
 check(await t.evaluate(() => Boolean(JSON.parse(localStorage.getItem("planeta-logros") ?? "{}").unlocked?.["mas-alla-del-tiempo"])), "los libros escriben DAVID: «Más allá del tiempo»");
 if (view.mobile) {
  await t.put(POCKET.x - 3.6 + 0.6, POCKET.z + 3.2 + 0.6, { withWoody: false, settle: 1200 });
  check((await t.hint()) === TESSERACT_TEXT.leave, "la salida del teseracto");
  await use();
 } else await t.page.keyboard.press("Escape");
 await until(async () => !(await state()).inside && !(await state()).busy, 6);
 const back = await t.pos();
 check(Math.hypot(back.x - SOFA.x, back.z - SOFA.z) < 1.5 && (await state()).seated, `Esc vuelve al sofá (${back.x}, ${back.z})`);
 await wait(800);
 await t.shot(`sofa-${name}-teseracto-vuelta`);
 await standUp();
}
if (!only) check(await t.evaluate(() => (JSON.parse(localStorage.getItem("planeta-logros")).sets["gag-de-sofa"]?.length ?? 0) === 8), "los ocho gags dan «Gag de sofá»");
const errors = t.pageErrors.filter((one) => !/ResizeObserver/.test(one));
check(!errors.length, `sin errores en la página${errors.length ? `: ${errors[0]}` : ""}`);
await t.browser.close();

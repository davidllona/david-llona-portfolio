// Las cuatro máquinas jugables: la E acerca la cámara y la partida ocupa la ventana; se empieza, se juega un poco y se sale
import { check, open, out, wait } from "./common.mjs";
import { CABINETS } from "../../src/worlds/cosmic/layout.js";

const folder = process.env.E2E_SHOTS ? out : "capturas/56-mundo3-J/despues/";
const mobile = process.argv.includes("movil");
const viewport = mobile ? { width: 844, height: 390, deviceScaleFactor: 2, isMobile: true, hasTouch: true, isLandscape: true } : { width: 1440, height: 900 };
const t = await open({ mobile, viewport, query: "?world=cosmic&marcador=local" });
if (mobile) await t.page.tap(".overlay__enter").catch(() => {});
await t.enter().catch(() => {});
// El plano de llegada se suelta al andar; aquí se teletransporta, así que se espera a que acabe
await t.page.waitForFunction(() => !window.__world.rig.focus, { timeout: 8000 });
const shot = (name) => t.page.screenshot({ path: `${folder}${name}${mobile ? "-movil" : ""}.jpg`, type: "jpeg", quality: 88 });
const tap = async (selector) => {
 const at = await t.center(selector);
 if (at) await t.page.touchscreen.tap(...at);
 return Boolean(at);
};
const use = () => (mobile ? tap(".touch__action") : t.page.keyboard.press("KeyE"));
// Un rato de partida: mueve, pulsa los botones del juego y vuelve a mover
async function play(buttons) {
 const moves = mobile ? [".arcade__dir--left", ".arcade__dir--up", ".arcade__dir--right", ".arcade__dir--down"] : ["ArrowLeft", "ArrowUp", "ArrowRight", "ArrowDown"];
 for (let i = 0; i < 8; i++) {
  const move = moves[i % moves.length];
  if (mobile) {
   const at = await t.center(move);
   if (at) {
    await t.page.touchscreen.touchStart(...at);
    await wait(350);
    await t.page.touchscreen.touchEnd();
   }
   if (buttons.length) await tap(`.arcade__button:nth-child(${(i % buttons.length) + 1})`);
  } else {
   await t.page.keyboard.down(move);
   await wait(350);
   await t.page.keyboard.up(move);
   for (const key of ["KeyJ", "KeyK", "KeyL"].slice(0, buttons.length)) await t.page.keyboard.press(key);
  }
 }
}

for (const cabinet of CABINETS) {
 await t.put(cabinet.use.x, cabinet.use.z, { settle: 1000 });
 const hint = await t.hint();
 await use();
 await wait(250);
 const zooming = await t.evaluate(() => Boolean(window.__world.rig.focus?.wink));
 await t.page.waitForSelector(".arcade", { timeout: 6000 });
 const start = await t.text(mobile ? ".arcade__action" : ".arcade__press");
 check(Boolean(hint?.startsWith("Jugar a")) && zooming && Boolean(start), `${cabinet.id}: «${hint}», la cámara se acerca y sale «${start}»`);
 await wait(2500);
 const idle = await t.evaluate(() => {
  const panel = document.querySelector(".arcade__overlay[data-phase='start'] .arcade__panel");
  const alpha = Number((getComputedStyle(panel).backgroundColor.match(/[\d.]+\)$/) ?? ["1)"])[0].slice(0, -1));
  return { alpha, inside: Boolean(panel.querySelector(".arcade__title")) && Boolean(panel.querySelector(".arcade__action")), shown: window.__world.arcadeGame.shown, live: window.__world.arcadeGame.live };
 });
 check(idle.inside && idle.alpha > 0.9 && idle.shown === 0 && !idle.live, `${cabinet.id}: el inicio va en su panel (fondo al ${Math.round(idle.alpha * 100)} %) y el marcador espera a cero`);
 await shot(`recreativa-${cabinet.id}-inicio`);
 if (mobile) await tap(".arcade__action");
 else await t.page.keyboard.press("KeyE");
 await wait(500);
 const before = await t.evaluate(() => JSON.stringify(window.__world.arcadeGame.state.score));
 const buttons = await t.evaluate(() => [...document.querySelectorAll(".arcade__button")].length);
 await play(mobile ? Array(buttons) : ["a", "b", "c"]);
 const live = await t.evaluate(() => window.__world.arcadeGame.live);
 await shot(`recreativa-${cabinet.id}-jugando`);
 check(live, `${cabinet.id}: se juega (puntos ${before} → ${await t.evaluate(() => window.__world.arcadeGame.state.score)})`);
 if (mobile) await tap(".arcade__exit");
 else await t.page.keyboard.press("Escape");
 await wait(900);
 const back = await t.evaluate(() => ({ open: Boolean(document.querySelector(".arcade")), focus: Boolean(window.__world.rig.focus), ui: window.__world.ui?.open ?? 0 }));
 check(!back.open && !back.focus, `${cabinet.id}: al salir vuelve la cámara de siempre (${JSON.stringify(back)})`);
}
console.log(t.pageErrors.join("\n") || "sin errores de página", t.logs.slice(0, 5).join("\n"));
await t.browser.close();
process.exit(0);

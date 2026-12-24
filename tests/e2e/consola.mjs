import { open, check, wait } from "./common.mjs";
import { CORNER, CORNER_PROPS, ahead, ground } from "../../src/worlds/cosmic/layout.js";
import { ARCADE } from "../../src/content/recreativos.js";

// El rincón de la consola junto a los recreativos; «movil» lo hace con la pantalla táctil y «noche» a las once
const VIEWS = {
 ancho: { viewport: { width: 1440, height: 900 } },
 movil: { mobile: true, viewport: { width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true } },
};
const name = process.argv[2] ?? "ancho";
const view = VIEWS[name];
const hour = process.argv[3] === "noche" ? "23:00" : "12:00";
const t = await open({ ...view, query: `?world=cosmic&hora=${hour}` });
if (view.mobile) await t.page.tap(".overlay__enter").catch(() => {});
await t.enter().catch(() => {});
await wait(5000);
const use = async () => {
 if (!view.mobile) return t.page.keyboard.press("KeyE");
 await t.page.waitForSelector(".touch__action", { timeout: 4000 }).catch(() => {});
 const at = await t.center(".touch__action");
 if (at) await t.page.touchscreen.tap(...at);
};
const label = `${name}${hour === "23:00" ? "-noche" : ""}`;
const look = (distance) =>
 t.evaluate(
  ({ x, y, z, turn, distance }) => Object.assign(window.__world.rig, { focus: { x, y, z, wink: true }, yaw: turn + 0.35, distance, lift: 0.55, tilt: 0 }),
  { ...CORNER, y: ground(CORNER.x, CORNER.z) + 0.6, turn: CORNER.turn, distance },
 );

const spot = ahead(CORNER_PROPS.console, CORNER.turn, 0.8);
await t.put(spot.x, spot.z, { settle: 1200 });
check((await t.hint()) === ARCADE.on, `junto a la consola: «${await t.hint()}»`);
await use();
await wait(2600);
const screen = await t.evaluate(() => ({ ...window.__world.corner, played: window.__world.audio.played["muestra:tele-encender"] ?? 0 }));
check(screen.on && screen.time > 2 && screen.played > 0, `la tele de tubo se enciende con su sonido (${screen.played})`);
check((await t.hint()) === ARCADE.off, `y la consola se puede apagar: «${await t.hint()}»`);
const aside = ahead(CORNER, CORNER.turn, 0.2, 1.7);
await t.put(aside.x, aside.z, { settle: 600 });
await t.evaluate(() => (window.__world.ui.open += 1));
await look(0.5);
await wait(1500);
await t.shot(`consola-${label}`);
await look(0.24);
await wait(1500);
await t.shot(`consola-${label}-tele`);
await t.evaluate(() => (window.__world.ui.open -= 1));
await t.evaluate(() => (window.__world.rig.focus = null));

const shelf = ahead(CORNER_PROPS.shelf, CORNER.turn + 0.4, 0.75);
await t.put(shelf.x, shelf.z, { settle: 1200 });
const hint = await t.hint();
check(hint === ARCADE.shelf, `la estantería se mira entera, no caja a caja (${hint})`);
await t.page.keyboard.press("e");
await wait(900);
const sagas = await t.evaluate(() => ({ text: [...document.querySelectorAll(".modal__text")].map((p) => p.textContent), names: [...document.querySelectorAll(".maquina__features li")].map((li) => li.textContent) }));
check(sagas.text.join("|") === ARCADE.why && sagas.names.join("|") === ARCADE.sagas.map((saga) => saga.name).join("|"), `el motivo se dice una vez y debajo van las tres sagas (${sagas.text.length} frase, ${sagas.names.join(", ")})`);
await t.page.keyboard.press("Escape");
const errors = t.pageErrors.filter((one) => !/ResizeObserver/.test(one));
check(!errors.length, `sin errores en la página${errors.length ? `: ${errors[0]}` : ""}`);
await t.browser.close();

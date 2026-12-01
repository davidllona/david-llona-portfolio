// Objetivo 29 · capturas de cada punto, con el mismo encuadre para el antes y el después. No comprueba nada.
//   node tests/e2e/cambios.mjs <carpeta> [qué]     qué: entrada, hamaca, movil, orbita, cancha, casa-arbol, logros…
import fs from "node:fs";
import { open, wait } from "./common.mjs";

const folder = (process.argv[2] ?? "capturas/36-cambios/despues") + "/";
const pick = process.argv[3]?.split(",");
const wanted = (name) => !pick || pick.includes(name);
fs.mkdirSync(folder, { recursive: true });
const shot = (page, name, clip) => page.screenshot({ path: `${folder}${name}.jpg`, type: "jpeg", quality: 90, ...(clip ? { clip } : {}) });

// La pantalla de entrada: entera, y la hamaca de cerca (más píxeles: densidad 3).
if (wanted("entrada")) {
 const t = await open({ viewport: { width: 1440, height: 900 } });
 await wait(2500);
 await shot(t.page, "entrada-escritorio");
 await t.browser.close();
}
if (wanted("hamaca")) {
 const t = await open({ viewport: { width: 1440, height: 900, deviceScaleFactor: 2 } });
 await wait(4000);
 await shot(t.page, "entrada-hamaca", { x: 960, y: 380, width: 340, height: 250 });
 // La isla entera y los dos astros, de cerca.
 await shot(t.page, "entrada-isla", { x: 600, y: 20, width: 840, height: 880 });
 await shot(t.page, "entrada-astros", { x: 380, y: 20, width: 330, height: 780 });
 await t.browser.close();
}
if (wanted("entrada-movil")) {
 const t = await open({ mobile: true });
 await wait(2500);
 await shot(t.page, "entrada-movil");
 await t.browser.close();
}

// El cohete en órbita: seis momentos de la vuelta, recortados alrededor de la nave (la llama tiene que seguir en la tobera).
if (wanted("orbita")) {
 const t = await open({ viewport: { width: 1440, height: 900 } });
 await t.enter();
 await t.put(0, 5.6, { withWoody: false, settle: 900 });
 await t.page.keyboard.press("KeyE");
 await t.page.waitForFunction(() => window.__world.ship.flight.phase === "orbit", { timeout: 30000 });
 for (let i = 0; i < 6; i++) {
  await wait(i ? 5200 : 2500);
  const at = await t.evaluate(() => {
   const w = window.__world, p = w.ship.body.position.clone().project(w.camera);
   return [(p.x * 0.5 + 0.5) * innerWidth, (-p.y * 0.5 + 0.5) * innerHeight];
  });
  await shot(t.page, `orbita-nave-${i + 1}`, { x: Math.min(1440 - 520, Math.max(0, at[0] - 260)), y: Math.min(900 - 380, Math.max(0, at[1] - 190)), width: 520, height: 380 });
  if (i === 0) await shot(t.page, "orbita-entera");
 }
 await t.browser.close();
}

// La pista: con el balón en la mano (botándolo) y Woody, que estaba al lado. Juego y de cerca, en tres momentos del bote.
if (wanted("cancha")) {
 const { BASKET } = await import("../../src/worlds/living/layout.js");
 const t = await open({ viewport: { width: 1440, height: 900 } });
 await t.enter();
 await wait(6000);
 await t.put(BASKET.ballStand.x + 0.9, BASKET.ballStand.z + 0.6, { settle: 500 });
 await t.page.keyboard.press("KeyE");
 await wait(500);
 await t.put(BASKET.center.x - 1.5, BASKET.center.z + 0.5, { settle: 300 });
 // (Woody, en mitad de la pista, como en la captura de David: a ver dónde se queda.)
 await t.evaluate((x, z) => window.__world.woody.position.set(x, 0, z), BASKET.center.x + 0.4, BASKET.center.z - 0.6);
 await wait(6500);
 await shot(t.page, "cancha-juego");
 await t.evaluate(() => Object.assign(window.__world.rig, { focus: { x: window.__world.player.position.x, y: 0.9, z: window.__world.player.position.z }, distance: 0.26, lift: 0.5, yaw: 0.5, tilt: 0 }));
 await wait(1800);
 for (let i = 0; i < 3; i++) {
  await wait(170);
  await shot(t.page, `cancha-bote-${i + 1}`, { x: 420, y: 150, width: 600, height: 600 });
 }
 await t.browser.close();
}

// La casa del árbol: junto al banco (antes no hacía nada), sentado con la E, y de cerca.
if (wanted("casa-arbol")) {
 const { TREEHOUSE } = await import("../../src/worlds/living/layout.js");
 const t = await open({ viewport: { width: 1440, height: 900 } });
 await t.enter();
 await wait(6000);
 await t.put(TREEHOUSE.x + 3.6, TREEHOUSE.z + 2.2, { settle: 2500 });
 await shot(t.page, "casa-arbol-llegar");
 await t.page.keyboard.press("KeyE");
 await wait(5200);
 await shot(t.page, "casa-arbol-sentado");
 await t.evaluate(() => Object.assign(window.__world.rig, { focus: { x: window.__world.player.position.x, y: window.__world.player.position.y + 0.8, z: window.__world.player.position.z }, distance: 0.3, lift: 0.45, yaw: 0.45, tilt: 0 }));
 await wait(2200);
 await shot(t.page, "casa-arbol-sentado-cerca");
 await t.evaluate(() => Object.assign(window.__world.rig, { focus: null, distance: 1, lift: 1, yaw: 0 }));
 console.log("sentado:", await t.evaluate(() => [window.__world.player.seated, window.__world.astroClip(), window.__world.ui3d.hint?.text]));
 await t.hold("KeyD", 900);
 await wait(1200);
 console.log("tras moverse:", await t.evaluate(() => [window.__world.player.seated, window.__world.player.frozen, window.__world.astroClip()]));
 await t.browser.close();
}

// El escenario de los logros: llegando, de frente con dos conseguidos, de cerca, y con la vitrina abierta (E).
if (wanted("logros")) {
 // (Con el código de antes no existía: el mismo punto, escrito.)
 const TROPHIES = (await import(process.env.CAMBIOS_LAYOUT ?? "../../src/worlds/living/layout.js")).TROPHIES ?? { x: 34, z: -6.9 };
 const t = await open({ viewport: { width: 1440, height: 900 } });
 await t.enter();
 await wait(6000);
 await t.put(TROPHIES.x - 0.6, TROPHIES.z + 3.4, { settle: 2600 });
 await shot(t.page, "logros-juego");
 await t.evaluate((x, z) => Object.assign(window.__world.rig, { focus: { x, y: 1.9, z }, distance: 0.55, lift: 0.42, yaw: 0, tilt: 0 }), TROPHIES.x, TROPHIES.z);
 await wait(2200);
 await shot(t.page, "logros-cerca");
 await t.evaluate(() => Object.assign(window.__world.rig, { focus: null, distance: 1, lift: 1, yaw: 0 }));
 await wait(800);
 await t.page.keyboard.press("KeyE");
 await wait(1200);
 await shot(t.page, "logros-vitrina");
 console.log("vitrina abierta:", await t.evaluate(() => Boolean(document.querySelector(".achievements"))), await t.evaluate(() => window.__world.trophies));
 await t.browser.close();
}

// Móvil: apaisado (844 × 390) y vertical (390 × 844). Jugando, con un aviso de «usar» cerca, una carta abierta,
// la vitrina de logros y la pista con el balón.
if (wanted("movil")) {
 const { PROJECT_CABINS, cabinParts, BASKET, TREEHOUSE } = await import("../../src/worlds/living/layout.js");
 for (const [name, viewport] of [["apaisado", { width: 844, height: 390, deviceScaleFactor: 2, isMobile: true, hasTouch: true, isLandscape: true }], ["vertical", { width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true }]]) {
  const t = await open({ mobile: true, viewport });
  await t.page.tap(".overlay__enter");
  await t.page.waitForFunction(() => window.__world.rig.intro === 0, { timeout: 15000 });
  await wait(6500);
  await shot(t.page, `movil-${name}-1-llegada`);
  const stand = cabinParts(PROJECT_CABINS[0]).stand ?? cabinParts(PROJECT_CABINS[0]).house;
  await t.put(stand.x, stand.z + 1.6, { settle: 2500 });
  await shot(t.page, `movil-${name}-2-aviso`);
  if (await t.page.$(".touch__action")) await t.page.tap(".touch__action");
  await wait(2600);
  await shot(t.page, `movil-${name}-3-carta`);
  if (await t.page.$(".modal__close")) await t.page.tap(".modal__close");
  await wait(900);
  await t.put(BASKET.ballStand.x + 0.9, BASKET.ballStand.z + 0.6, { settle: 1200 });
  if (await t.page.$(".touch__action")) await t.page.tap(".touch__action");
  await wait(600);
  await t.put(BASKET.center.x, BASKET.center.z, { settle: 2500 });
  await shot(t.page, `movil-${name}-4-pista`);
  await t.put(TREEHOUSE.x + 3.6, TREEHOUSE.z + 2.2, { settle: 2500 });
  await shot(t.page, `movil-${name}-5-banco`);
  if (await t.page.$(".quick__trophy")) await t.page.tap(".quick__trophy");
  await wait(1000);
  await shot(t.page, `movil-${name}-6-logros`);
  await t.browser.close();
 }
}

// La barra de arriba, recién llegado (antes llevaba Proyectos, Sobre mí, CV y Contacto).
if (wanted("barra")) {
 const t = await open({ viewport: { width: 1440, height: 900 } });
 await t.enter();
 await wait(6500);
 await shot(t.page, "barra-juego");
 await shot(t.page, "barra", { x: 700, y: 0, width: 740, height: 90 });
 await t.browser.close();
}

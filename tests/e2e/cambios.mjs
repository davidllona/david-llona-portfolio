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

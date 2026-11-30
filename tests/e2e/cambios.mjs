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

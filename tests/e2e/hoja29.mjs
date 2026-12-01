// Objetivo 29 · hoja final: cada punto, antes y después con el mismo encuadre.
// Monta las capturas que saca tests/e2e/cambios.mjs (carpetas `antes/` y
// `despues/`). No comprueba nada.
//   node tests/e2e/hoja29.mjs [carpeta]      (por defecto, capturas/36-cambios)
import fs from "node:fs";
import puppeteer from "puppeteer-core";
import { CHROME } from "../chrome.mjs";

const root = (process.argv[2] ?? "capturas/36-cambios") + "/";
const POINTS = [
 ["Entrada · la hamaca, los astros y la isla", ["entrada-escritorio", "entrada-hamaca", "entrada-isla", "entrada-astros"]],
 ["Mundo 1 · 5 · fuera el menú de arriba   ·   9 · la llama del cohete en órbita", ["barra-juego", "orbita-nave-1", "orbita-nave-3", "orbita-nave-5"]],
 ["Mundo 1 · 4 y 8 · el balón se bota y Woody se aparta   ·   10 · el banco de la casa del árbol", ["cancha-juego", "cancha-bote-2", "casa-arbol-sentado", "casa-arbol-sentado-cerca"]],
 ["Mundo 1 · 6 · el escenario de los logros", ["logros-juego", "logros-cerca", "logros-vitrina", "entrada-movil"]],
 ["Mundo 1 · 2 y 7 · móvil apaisado (844 × 390)", ["movil-apaisado-1-llegada", "movil-apaisado-2-aviso", "movil-apaisado-4-pista", "movil-apaisado-6-logros"]],
 ["Mundo 1 · 2 y 7 · móvil vertical (390 × 844)", ["movil-vertical-1-llegada", "movil-vertical-2-aviso", "movil-vertical-4-pista", "movil-vertical-5-banco"]],
];
const EXTRAS = [];
const data = (file) => (fs.existsSync(file) ? `data:image/${file.endsWith(".png") ? "png" : "jpeg"};base64,${fs.readFileSync(file).toString("base64")}` : null);
const figure = (file, label, width) => {
 const src = data(file);
 return `<figure style="margin:0;width:${width}px"><div style="font:600 13px system-ui;color:#c9c4e0;padding:4px 2px">${label}</div>${src ? `<img src="${src}" style="width:100%;display:block;border-radius:4px">` : `<div style="height:120px;display:grid;place-items:center;color:#f66;font:14px system-ui;border:1px dashed #f66">falta ${file}</div>`}</figure>`;
};
const W = 620;
let html = `<body style="margin:0;background:#12111c;padding:24px;width:max-content;font-family:system-ui"><h1 style="color:#fff;font:700 26px system-ui;margin:0 0 6px">Objetivo 29 · entrada y mundo 1</h1><p style="color:#9d98b8;font:14px system-ui;margin:0 0 18px">Cada pareja, con el mismo encuadre: arriba antes, abajo después.</p>`;
for (const [title, names] of POINTS) {
 html += `<h2 style="color:#ffb469;font:700 19px system-ui;margin:22px 0 6px">${title}</h2><div style="display:grid;grid-template-columns:repeat(${names.length},${W}px);gap:8px">`;
 html += names.map((name) => figure(`${root}antes/${name}.jpg`, `ANTES · ${name}`, W)).join("");
 html += names.map((name) => figure(`${root}despues/${name}.jpg`, `DESPUÉS · ${name}`, W)).join("");
 html += `</div>`;
}
for (const [title, names] of EXTRAS) {
 html += `<h2 style="color:#ffb469;font:700 19px system-ui;margin:22px 0 6px">${title}</h2><div style="display:grid;grid-template-columns:repeat(4,${W}px);gap:8px">${names.map((name) => figure(`${root}despues/${name}.jpg`, name, W)).join("")}</div>`;
}
html += `</body>`;

const browser = await puppeteer.launch({ executablePath: CHROME, headless: "new" });
const page = await browser.newPage();
await page.setContent(html);
const box = await page.evaluate(() => [Math.ceil(document.body.scrollWidth), Math.ceil(document.body.scrollHeight)]);
await page.setViewport({ width: box[0], height: box[1] });
await page.screenshot({ path: `${root}hoja-final.jpg`, type: "jpeg", quality: 86 });
// (Y una por punto, más manejable.)
await browser.close();
console.log(`hoja: ${root}hoja-final.jpg (${box[0]} × ${box[1]})`);

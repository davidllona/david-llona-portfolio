// Junta varias capturas en una hoja para compararlas de un vistazo: node tests/capturas/hoja.mjs salida.jpg [columnas] imagen…
import fs from "node:fs";
import path from "node:path";
import puppeteer from "puppeteer-core";
import { CHROME } from "../chrome.mjs";

const [output, ...rest] = process.argv.slice(2);
const columns = /^\d+$/.test(rest[0]) ? Number(rest.shift()) : 3;
const cells = rest.map((file) => `<figure><img src="data:image/jpeg;base64,${fs.readFileSync(file).toString("base64")}"><figcaption>${path.basename(file)}</figcaption></figure>`).join("");
const browser = await puppeteer.launch({ executablePath: CHROME, headless: "new" });
const page = await browser.newPage();
await page.setViewport({ width: columns * 480, height: 300 });
await page.setContent(`<style>body{margin:0;background:#111;color:#ddd;font:12px system-ui;display:grid;grid-template-columns:repeat(${columns},1fr)}figure{margin:2px}img{width:100%;display:block}figcaption{padding:2px 4px}</style>${cells}`);
await page.screenshot({ path: output, type: "jpeg", quality: 85, fullPage: true });
await browser.close();

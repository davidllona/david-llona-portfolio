// La versión rápida (/cv): mismo contenido que los mundos, sin 3D, accesible y ligera. node tests/e2e/version-rapida.mjs [carpeta/]
import { createRequire } from "node:module";
import puppeteer from "puppeteer-core";
import { CHROME } from "../chrome.mjs";
import { BASE, check } from "./common.mjs";
import { MACHINE_ORDER, MACHINES } from "../../src/content/cosmic.js";
import { PROJECTS } from "../../src/content/projects.js";

const folder = process.argv.slice(2).find((one) => one.includes("/"));
const axe = createRequire(import.meta.url).resolve("axe-core/axe.min.js");
const VIEWS = {
 escritorio: { width: 1440, height: 900 },
 movil: { width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true },
};

const browser = await puppeteer.launch({ executablePath: CHROME, headless: "new" });
for (const [name, viewport] of Object.entries(VIEWS)) {
 const page = await browser.newPage();
 await page.setViewport(viewport);
 const errors = [];
 const requests = [];
 page.on("pageerror", (error) => errors.push(error.message));
 page.on("console", (message) => message.type() === "error" && errors.push(message.text()));
 page.on("request", (request) => requests.push(request.url()));
 await page.goto(`${BASE}cv`, { waitUntil: "networkidle0" });

 const seen = await page.evaluate(() => ({
  title: document.title,
  h1: document.querySelector("h1")?.textContent,
  projects: [...document.querySelectorAll("#proyectos article h3")].map((one) => one.textContent),
  apps: [...document.querySelectorAll("#apps article h3")].map((one) => one.textContent),
  pdf: document.querySelector('#cv a[download]')?.getAttribute("href"),
  mail: document.querySelector('#contacto a[href^="mailto:"]')?.getAttribute("href"),
  back: [...document.querySelectorAll('a[href="/"]')].length,
  images: [...document.querySelectorAll("main img")].map((img) => ({ alt: img.alt, width: img.getAttribute("width") })),
  canvas: document.querySelectorAll("canvas").length,
 }));
 check(seen.h1 === "David Llona", `${name}: la cabecera es la de la pantalla de inicio (${seen.h1})`);
 check(PROJECTS.every((project) => seen.projects.includes(project.name)), `${name}: están los ${PROJECTS.length} proyectos`);
 check(MACHINE_ORDER.every((id) => seen.apps.includes(MACHINES[id].name)), `${name}: están las ${MACHINE_ORDER.length} apps propias`);
 check(seen.pdf?.endsWith(".pdf"), `${name}: el CV se descarga en PDF (${seen.pdf})`);
 check(seen.mail?.startsWith("mailto:"), `${name}: el contacto tiene email`);
 check(seen.back >= 2, `${name}: se vuelve a la versión 3D desde arriba y desde abajo`);
 check(seen.images.length > 0 && seen.images.every((one) => one.alt && one.width), `${name}: ${seen.images.length} imágenes con texto alternativo y tamaño reservado`);
 check(seen.canvas === 0 && !requests.some((url) => /three|\.glb|rapier|react-dom/.test(url)), `${name}: ni 3D ni React: no hay lienzo ni se descarga three, modelos o React`);

 const pdf = await fetch(new URL(seen.pdf, BASE));
 check(pdf.ok && pdf.headers.get("content-type")?.includes("pdf"), `${name}: el PDF existe (${pdf.status})`);

 await page.addScriptTag({ path: axe });
 const result = await page.evaluate(() => window.axe.run(document, { runOnly: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "best-practice"] }));
 const problems = result.violations.map((one) => `${one.id} (${one.nodes.length}): ${one.nodes[0]?.target.join(" ")}`);
 check(problems.length === 0, `${name}: axe no encuentra fallos de accesibilidad${problems.length ? `\n  ${problems.join("\n  ")}` : ""}`);

 if (folder) {
  await page.screenshot({ path: `${folder}cv-${name}.jpg`, type: "jpeg", quality: 82 });
  await page.screenshot({ path: `${folder}cv-${name}-entera.jpg`, type: "jpeg", quality: 70, fullPage: true });
 }
 await page.keyboard.press("Tab");
 const skip = await page.evaluate(() => document.activeElement?.textContent);
 check(skip === "Saltar al contenido", `${name}: con el teclado, lo primero es saltar al contenido`);
 check(errors.length === 0, `${name}: sin errores en consola${errors.length ? `: ${errors.join(" | ")}` : ""}`);
 await page.close();
}

const home = await browser.newPage();
await home.goto(BASE, { waitUntil: "domcontentloaded" });
await home.waitForSelector(".intro__quick", { timeout: 60000 });
const link = await home.evaluate(() => ({ text: document.querySelector(".intro__quick").textContent, href: document.querySelector(".intro__quick").getAttribute("href") }));
check(link.text === "Versión rápida (sin 3D)" && link.href === "/cv", `la pantalla de inicio enlaza a la versión rápida («${link.text}» → ${link.href})`);
await browser.close();

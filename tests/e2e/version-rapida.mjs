// La versión sin 3D (/cv), presentada como un repositorio: contenido, pestañas, fichas enlazables, accesibilidad y peso. node tests/e2e/version-rapida.mjs [carpeta/]
import { createRequire } from "node:module";
import puppeteer from "puppeteer-core";
import { CHROME } from "../chrome.mjs";
import { BASE, check } from "./common.mjs";
import { MACHINES } from "../../src/content/cosmic.js";
import { PROJECTS } from "../../src/content/projects.js";
import { FILES, HISTORY, RELEASES } from "../../src/content/repository.js";

const folder = process.argv.slice(2).find((one) => one.includes("/"));
const axe = createRequire(import.meta.url).resolve("axe-core/axe.min.js");
const VIEWS = {
 escritorio: { width: 1440, height: 900 },
 movil: { width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true },
 estrecha: { width: 320, height: 640, deviceScaleFactor: 2, isMobile: true, hasTouch: true },
};
const PAGES = { archivos: "cv", ficha: "cv?p=diplomas-3d", woody: "cv?p=woody", apps: "cv?tab=apps", recorrido: "cv?tab=recorrido" };
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const browser = await puppeteer.launch({ executablePath: CHROME, headless: "new" });
for (const [name, viewport] of Object.entries(VIEWS)) {
 const page = await browser.newPage();
 await page.setViewport(viewport);
 const errors = [];
 const requests = [];
 page.on("pageerror", (error) => errors.push(error.message));
 page.on("console", (message) => message.type() === "error" && errors.push(message.text()));
 page.on("request", (request) => requests.push(request.url()));
 const open = (path) => page.goto(`${BASE}${path}`, { waitUntil: "networkidle0" });
 const state = () =>
  page.evaluate(() => {
   const shown = (selector) => [...document.querySelectorAll(selector)].filter((one) => one.checkVisibility());
   return {
    address: location.pathname + location.search,
    title: document.title,
    h1: shown("h1").map((one) => one.textContent.trim()),
    tab: shown('[role="tab"][aria-selected="true"]').map((one) => one.id),
    rows: shown(".row").length,
    focus: document.activeElement?.id || document.activeElement?.textContent.trim(),
   };
  });

 await open("cv");
 const seen = await page.evaluate(() => ({
  rows: [...document.querySelectorAll(".row__name")].map((one) => one.textContent),
  sheets: [...document.querySelectorAll("[data-title][data-view]")].map((one) => one.dataset.title),
  texts: document.querySelector("main").textContent,
  releases: [...document.querySelectorAll(".release h2")].map((one) => one.textContent),
  links: [...document.querySelectorAll("a")].map((one) => one.getAttribute("href")),
  pdf: document.querySelector("a[download]")?.getAttribute("href"),
  images: [...document.querySelectorAll("main img")].map((img) => ({ alt: img.alt, width: img.getAttribute("width") })),
  low: [...document.querySelectorAll('[role="tab"], .button, .row a')].filter((one) => one.getBoundingClientRect().height < 44).length,
  tech: getComputedStyle(document.querySelector(".row__tech")).display,
 }));
 let now = await state();
 check(now.h1.join() === "David Llona" && now.rows === FILES.length, `${name}: se abre en los archivos, con el README debajo (${now.rows} filas)`);
 check(FILES.every((file) => seen.rows.includes(file.name)), `${name}: están todas las carpetas y los dos .md`);
 check(PROJECTS.every((project) => seen.sheets.includes(project.name) && seen.texts.includes(project.description)), `${name}: cada proyecto tiene su ficha, con el mismo texto que en los mundos`);
 check(RELEASES.every(({ app }) => seen.releases.includes(MACHINES[app].name)) && HISTORY.every(({ what }) => seen.texts.includes(what)), `${name}: están las ${RELEASES.length} apps y el recorrido`);
 check(["mailto:", "tel:", "https://www.linkedin.com/", "https://github.com/"].every((start) => seen.links.some((href) => href.startsWith(start))) && seen.links.includes("/"), `${name}: correo, teléfono, LinkedIn, GitHub y la vuelta al 3D son enlaces de verdad`);
 check(seen.images.length > 0 && seen.images.every((one) => one.alt && one.width), `${name}: ${seen.images.length} imágenes con texto alternativo y tamaño reservado`);
 check(seen.low === 0, `${name}: pestañas, botones y filas miden 44 px o más`);
 check((seen.tech === "none") === viewport.width < 560, `${name}: la tecnología ${viewport.width < 560 ? "se esconde" : "se ve"} en la tabla`);
 const pdf = await fetch(new URL(seen.pdf, BASE));
 check(pdf.ok && pdf.headers.get("content-type")?.includes("pdf"), `${name}: el PDF existe (${seen.pdf})`);

 await page.keyboard.press("Tab");
 now = await state();
 check(now.focus === "Saltar al contenido", `${name}: con el teclado, lo primero es saltar al contenido`);

 await page.click('.row a[href="/cv?p=diplomas-3d"]');
 now = await state();
 check(now.address === "/cv?p=diplomas-3d" && now.h1.join() === "Sistema de Diplomas 3D" && now.rows === 0 && now.title.startsWith("Sistema de Diplomas 3D"), `${name}: pulsar un proyecto abre su ficha y cambia la dirección`);
 check(now.focus === "Sistema de Diplomas 3D", `${name}: el foco va al título de la ficha`);
 await page.goBack();
 now = await state();
 check(now.address === "/cv" && now.rows === FILES.length, `${name}: Atrás vuelve a la tabla`);
 await page.goForward();
 await page.click('[data-view="diplomas-3d"] .back');
 now = await state();
 check(now.rows === FILES.length && now.focus.startsWith("diplomas-3d"), `${name}: «volver» deja el foco en la fila de la que se salió`);
 await page.click('.row a[href="/cv?tab=apps"]');
 now = await state();
 check(now.tab.join() === "tab-apps" && now.address === "/cv?tab=apps", `${name}: «apps» lleva a su pestaña`);
 await page.keyboard.press("ArrowRight");
 now = await state();
 check(now.tab.join() === "tab-recorrido" && now.focus === "tab-recorrido" && now.address === "/cv?tab=recorrido", `${name}: las flechas del teclado cambian de pestaña`);
 await page.keyboard.press("Home");
 await page.goBack();
 now = await state();
 check(now.tab.join() === "tab-recorrido", `${name}: Atrás también recorre las pestañas`);

 for (const [what, path] of Object.entries(PAGES)) {
  await open(path);
  await wait(3500);
  now = await state();
  const fits = await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth);
  check(now.h1.length === 1 && fits, `${name}: ${what} se abre desde su dirección, con un solo título y sin desbordar (${now.h1})`);
  const uncut = await page.evaluate(() => [...document.querySelectorAll(".typed")].every((one) => getComputedStyle(one).clipPath === "none"));
  check(uncut, `${name}: ${what}, lo que se escribe solo acaba entero`);
  await page.addScriptTag({ path: axe });
  const result = await page.evaluate(() => window.axe.run(document, { runOnly: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "best-practice"] }));
  const problems = result.violations.map((one) => `${one.id} (${one.nodes.length}): ${one.nodes[0]?.target.join(" ")}`);
  check(problems.length === 0, `${name}: ${what}, axe no encuentra fallos${problems.length ? `\n  ${problems.join("\n  ")}` : ""}`);
  if (folder) await page.screenshot({ path: `${folder}cv-${name}-${what}.jpg`, type: "jpeg", quality: 82, fullPage: true });
 }

 await page.emulateMediaFeatures([{ name: "prefers-reduced-motion", value: "reduce" }]);
 await open("cv?tab=recorrido");
 check((await page.evaluate(() => document.getAnimations().length)) === 0, `${name}: con «reducir movimiento» no se anima nada`);
 check(!requests.some((url) => /three|\.glb|rapier|react-dom|firebase/.test(url.replace(BASE, ""))) && (await page.$("canvas")) === null, `${name}: ni 3D ni React: no se descarga three, modelos ni React`);
 check(errors.length === 0, `${name}: sin errores en consola${errors.length ? `: ${errors.join(" | ")}` : ""}`);
 await page.close();
}

const plain = await browser.newPage();
await plain.setJavaScriptEnabled(false);
await plain.goto(`${BASE}cv`, { waitUntil: "domcontentloaded" });
const still = await (await plain.$("main")).evaluate((main) => main.innerText);
check(PROJECTS.every((project) => still.includes(project.name)), "sin JavaScript se leen todos los proyectos");

const home = await browser.newPage();
await home.goto(BASE, { waitUntil: "domcontentloaded" });
await home.waitForSelector(".intro__quick", { timeout: 60000 });
const link = await home.evaluate(() => ({ text: document.querySelector(".intro__quick").textContent, href: document.querySelector(".intro__quick").getAttribute("href") }));
check(link.text === "Versión rápida (sin 3D)" && link.href === "/cv", `la pantalla de inicio enlaza a la versión rápida («${link.text}» → ${link.href})`);
await browser.close();

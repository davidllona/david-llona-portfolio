import fs from "node:fs";
import path from "node:path";
import puppeteer from "puppeteer-core";
import { CHROME, GPU_ARGS } from "../chrome.mjs";

const url = process.argv[2] ?? "http://localhost:5199/";
const out = process.argv[3] ?? "capturas/7-carga";
fs.mkdirSync(out, { recursive: true });
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function open() {
 const browser = await puppeteer.launch({
  executablePath: CHROME,
  headless: "new",
  args: GPU_ARGS,
 });
 const page = await browser.newPage();
 await page.setViewport({ width: 1440, height: 900 });
 await page.setCacheEnabled(false);
 const logs = [];
 page.on("console", (message) => ["error", "warning", "warn"].includes(message.type()) && logs.push(`[${message.type()}] ${message.text().slice(0, 300)}`));
 page.on("pageerror", (error) => logs.push(`[pageerror] ${String(error).slice(0, 300)}`));
 await page.evaluateOnNewDocument(() => {
  window.__long = [];
  new PerformanceObserver((list) => list.getEntries().forEach((e) => window.__long.push([Math.round(e.startTime), Math.round(e.duration)]))).observe({ entryTypes: ["longtask"] });
  window.__gaps = [];
  let last = performance.now();
  const loop = () => {
   const now = performance.now();
   if (now - last > 40) window.__gaps.push([Math.round(last), Math.round(now - last)]);
   last = now;
   requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
 });
 return { browser, page, logs };
}
const countPipelines = (page) =>
 page.evaluate(() => {
  const pipelines = window.__world?.renderer?._pipelines;
  if (!pipelines) return false;
  window.__hot = [];
  const create = pipelines._getRenderPipeline.bind(pipelines);
  pipelines._getRenderPipeline = (renderObject, ...rest) => {
   window.__hot.push(`${renderObject.material.type} · ${renderObject.object.type}${renderObject.object.name ? ` «${renderObject.object.name}»` : ""}`);
   return create(renderObject, ...rest);
  };
  return true;
 });
const hotLine = (counting, hot) => (counting ? `${hot.length}${hot.length ? " → " + [...new Set(hot)].join(", ") : ""}` : "(build de producción: no se pueden contar)");
const enabled = () => {
 const button = document.querySelector(".overlay__enter");
 return button && !button.disabled;
};

{
 const { browser, page, logs } = await open();
 const t0 = Date.now();
 await page.goto(url, { waitUntil: "load", timeout: 120000 });
 await page.waitForFunction(enabled, { timeout: 180000, polling: 50 });
 const ready = Date.now() - t0;
 const before = await page.evaluate(() => ({ now: Math.round(performance.now()), marks: performance.getEntriesByType("mark").map((m) => [m.name, Math.round(m.startTime)]), long: window.__long, gaps: window.__gaps }));
 const counting = await countPipelines(page);
 await page.mouse.click(720, 450);
 await wait(9000);
 const after = await page.evaluate((from) => ({ hot: window.__hot ?? [], long: window.__long.filter(([s]) => s >= from).map(([s, d]) => [s - from, d]), gaps: window.__gaps.filter(([s]) => s >= from).map(([s, d]) => [s - from, d]) }), before.now);
 console.log(`${url} · botón habilitado a los ${ready} ms`);
 console.log("marcas:", JSON.stringify(before.marks));
 console.log("antes de entrar · tareas largas [inicio, ms]:", JSON.stringify(before.long));
 console.log("antes de entrar · huecos >40 ms:", JSON.stringify(before.gaps));
 console.log("tras el clic · tareas largas [ms desde el clic, ms]:", JSON.stringify(after.long));
 console.log("tras el clic · huecos >40 ms:", JSON.stringify(after.gaps));
 console.log("tras el clic · pipelines creados en caliente:", hotLine(counting, after.hot));
 console.log(`consola: ${logs.length} avisos o errores`);
 for (const line of new Set(logs)) console.log("  ", line);
 await browser.close();
}

{
 const { browser, page } = await open();
 const t0 = Date.now();
 const shot = (name) => page.screenshot({ path: path.join(out, `${name}.png`) }).catch(() => {});
 const loading = page.goto(url, { waitUntil: "load", timeout: 120000 }).catch(() => {});
 for (const at of [500, 1000, 2000, 4000, 8000]) {
  await wait(Math.max(0, at - (Date.now() - t0)));
  await shot(`carga-${String(at).padStart(4, "0")}ms`);
 }
 await loading;
 await page.waitForFunction(enabled, { timeout: 180000, polling: 50 });
 await shot("listo-para-entrar");
 await page.mouse.click(720, 450);
 const click = Date.now();
 for (let i = 0; i < 22; i++) {
  await shot(`entrada-${String(Date.now() - click).padStart(4, "0")}ms`);
  await wait(120);
 }
 await wait(Math.max(0, 6000 - (Date.now() - click)));
 await shot("entrada-6000ms");
 await browser.close();
 console.log(`capturas en ${out}`);
}

{
 const { browser, page, logs } = await open();
 await page.goto(url, { waitUntil: "load", timeout: 120000 });
 await page.waitForFunction(enabled, { timeout: 180000, polling: 50 });
 await page.mouse.click(720, 450);
 await wait(4200);
 const counting = await countPipelines(page);
 await page.keyboard.down("KeyW");
 await wait(700);
 await page.keyboard.up("KeyW");
 await wait(500);
 const from = await page.evaluate(() => Math.round(performance.now()));
 await page.keyboard.press("KeyE");
 const start = Date.now();
 for (let i = 0; Date.now() - start < 9500; i++) {
  await page.screenshot({ path: path.join(out, `despegue-${String(Date.now() - start).padStart(4, "0")}ms.png`) }).catch(() => {});
  await wait(260);
 }
 const result = await page.evaluate((from) => ({ hot: window.__hot ?? null, long: window.__long.filter(([s]) => s >= from).map(([s, d]) => [s - from, d]), gaps: window.__gaps.filter(([s]) => s >= from).map(([s, d]) => [s - from, d]) }), from);
 console.log("despegue · pipelines creados en caliente:", hotLine(counting, result.hot ?? []));
 console.log("despegue · tareas largas [ms desde la E, ms]:", JSON.stringify(result.long));
 console.log("despegue · huecos >40 ms (con capturas de por medio):", JSON.stringify(result.gaps));
 console.log(`despegue · consola: ${logs.length} avisos o errores`);
 for (const line of new Set(logs)) console.log("  ", line);
 await browser.close();
}

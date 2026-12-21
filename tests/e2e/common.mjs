import os from "node:os";
import path from "node:path";
import fs from "node:fs";
import puppeteer from "puppeteer-core";
import { CHROME, GPU_ARGS } from "../chrome.mjs";

export const BASE = process.env.E2E_URL ?? "http://localhost:5199/";
export const out = (process.env.E2E_SHOTS ?? path.join(os.tmpdir(), "portfolio-e2e")) + "/";
fs.mkdirSync(out, { recursive: true });

export const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
let failures = 0;
export const check = (ok, text) => {
 if (!ok) failures += 1;
 console.log(`${ok ? "OK   " : "FALLO"} ${text}`);
};

const MOBILE_UA =
 "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1";

export async function open({ mobile = false, viewport, query = "", uncapped = false, tips = false, welcome = false, early = false, firestore = false, prepare, patience = 180000, headful = !!process.env.E2E_HEADFUL } = {}) {
 const browser = await puppeteer.launch({
  executablePath: CHROME,
  protocolTimeout: patience,
  headless: headful ? false : "new",
  args: [
   ...(headful ? ["--window-size=1480,1040"] : GPU_ARGS),
   ...(uncapped ? ["--disable-frame-rate-limit", "--disable-gpu-vsync"] : []),
   ...(firestore ? [] : ["--host-resolver-rules=MAP firestore.googleapis.com ~NOTFOUND"]),
  ],
 });
 const page = await browser.newPage();
 if (mobile) await page.setUserAgent(MOBILE_UA);
 await page.setViewport(
  viewport ??
   (mobile
    ? { width: 844, height: 390, deviceScaleFactor: 2, isMobile: true, hasTouch: true, isLandscape: true }
    : { width: 1440, height: 900 }),
 );
 const logs = [];
 page.on("console", (message) => {
  if (["error", "warning"].includes(message.type()) && !/Clock|PCFSoft/.test(message.text())) logs.push(message.text().slice(0, 300));
 });
 const pageErrors = [];
 page.on("pageerror", (error) => pageErrors.push(`${error.message.slice(0, 300)}\n${(error.stack ?? "").split("\n").slice(1, 9).join("\n")}`));
 await page.evaluateOnNewDocument(() => performance.setResourceTimingBufferSize(5000));
 await page.evaluateOnNewDocument((tips, welcome) => {
  try {
   if (!sessionStorage.getItem("e2e-conservar")) {
    localStorage.clear();
    localStorage.setItem("woody-consejos", tips ? "on" : "off");
    // La bienvenida del alien deja bocadillos esperando a la E: solo la ve la prueba que la pide
    if (!welcome) localStorage.setItem("alien-bienvenida", "1");
   }
  } catch {
  }
 }, tips, welcome);
 await prepare?.(page);
 // La hora, la estación, la Navidad y la Nochevieja se fijan salvo que la prueba las pida: así el resultado no depende del día en que se pase
 const pinned = [["hora", "12:00"], ["temporada", "ninguna"], ["estacion", "verano"], ["nochevieja", "0"]].reduce((url, [key, value]) => (new RegExp(`[?&]${key}=`).test(url) ? url : `${url}${url.includes("?") ? "&" : "?"}${key}=${value}`), query);
 await page.goto(BASE + pinned, { waitUntil: "load", timeout: 60000 });
 const startedAt = Date.now();
 await page.waitForFunction(() => !document.querySelector("#loader"), { timeout: 90000 });
 if (!early) await page.waitForFunction(() => { const enter = document.querySelector(".overlay__enter"); return !enter || !enter.disabled; }, { timeout: 90000 });
 if (process.env.E2E_DEBUG) console.log(`carga: ${((Date.now() - startedAt) / 1000).toFixed(1)} s · backend: ${await page.evaluate(() => window.__world?.backend)}`);
 await wait(400);

 const evaluate = (fn, ...args) => page.evaluate(fn, ...args);
 const round = (value) => +value.toFixed(2);
 return {
  browser,
  page,
  logs,
  pageErrors,
  evaluate,
  shot: (name) => page.screenshot({ path: `${out}${name}.jpg`, type: "jpeg", quality: 82 }),
  text: (selector) => evaluate((selector) => document.querySelector(selector)?.textContent ?? null, selector),
  hint: () => evaluate(() => window.__world.ui3d.hint?.text ?? null),
  hintAt: () => evaluate(() => { const h = window.__world.ui3d.hint; return h ? [h.x, h.y, h.z] : null; }),
  toasts: () => evaluate(() => window.__world.ui3d.toasts.map((toast) => toast.text)),
  achievement: () => evaluate(() => window.__world.ui3d.achievement?.name ?? null),
  speech: () => evaluate(() => window.__world.ui3d.speech?.text ?? null),
  center: (selector) =>
   evaluate((selector) => {
    const rect = document.querySelector(selector)?.getBoundingClientRect();
    return rect ? [rect.x + rect.width / 2, rect.y + rect.height / 2] : null;
   }, selector),
  enter: async () => {
   await page.click(".overlay__enter");
   await page.waitForFunction(() => window.__world.rig.intro === 0, { timeout: 15000 });
   await wait(500);
  },
  pos: async () => {
   const p = await evaluate(() => {
    const p = window.__world.player.position;
    return [p.x, p.y, p.z];
   });
   return { x: round(p[0]), y: round(p[1]), z: round(p[2]) };
  },
  woody: async () => {
   const w = await evaluate(() => {
    const w = window.__world.woody;
    const b = window.__world.woodyBrain;
    return { x: w.position.x, y: w.position.y, z: w.position.z, mode: b.mode, posture: b.posture, speed: b.speed, waiting: b.waiting };
   });
   return { ...w, x: round(w.x), y: round(w.y), z: round(w.z), speed: round(w.speed) };
  },
  put: async (x, z, { withWoody = true, settle = 900 } = {}) => {
   await evaluate(
    (x, z, withWoody) => {
     const w = window.__world;
     const y = w.world().height(x, z);
     w.player.position.set(x, y, z);
     w.player.velocity.set(0, 0, 0);
     if (withWoody) w.woody.position.set(x + 1.6, w.world().height(x + 1.6, z + 0.6), z + 0.6);
    },
    x,
    z,
    withWoody,
   );
   await wait(settle);
  },
  followWoody: async ({ run = false, steps = 220, each } = {}) => {
   const held = new Set();
   let arrived = false;
   if (run) await page.keyboard.down("ShiftLeft");
   for (let i = 0; i < steps && !arrived; i++) {
    const { wx, wz, px, pz, mode } = await evaluate(() => {
     const w = window.__world;
     return { wx: w.woody.position.x, wz: w.woody.position.z, px: w.player.position.x, pz: w.player.position.z, mode: w.woodyBrain.mode };
    });
    const want = new Set();
    if (wz < pz - 0.8) want.add("KeyW");
    else if (wz > pz + 0.8) want.add("KeyS");
    if (wx < px - 0.8) want.add("KeyA");
    else if (wx > px + 0.8) want.add("KeyD");
    for (const key of held) if (!want.has(key)) (await page.keyboard.up(key), held.delete(key));
    for (const key of want) if (!held.has(key)) (await page.keyboard.down(key), held.add(key));
    await wait(200);
    await each?.(i);
    arrived = mode === "follow";
   }
   for (const key of held) await page.keyboard.up(key);
   if (run) await page.keyboard.up("ShiftLeft");
   return arrived;
  },
  moment: async (name, settle = 2600) => {
   const now = () => page.evaluate(() => document.documentElement.dataset.momento);
   for (let i = 0; i < 3 && (await now()) !== name; i++) await page.keyboard.press("KeyN");
   await wait(settle);
   return now();
  },
  hold: async (code, ms) => {
   await page.keyboard.down(code);
   await wait(ms);
   await page.keyboard.up(code);
   await wait(450);
  },
  screen: (x, y, z) =>
   evaluate(
    (x, y, z) => {
     const camera = window.__world.camera;
     camera.updateMatrixWorld();
     const mul = (m, v) => [0, 1, 2, 3].map((r) => m[r] * v[0] + m[r + 4] * v[1] + m[r + 8] * v[2] + m[r + 12] * v[3]);
     const v = mul(camera.projectionMatrix.elements, mul(camera.matrixWorldInverse.elements, [x, y, z, 1]));
     return [((v[0] / v[3]) * 0.5 + 0.5) * innerWidth, (1 - ((v[1] / v[3]) * 0.5 + 0.5)) * innerHeight];
    },
    x,
    y,
    z,
   ),
  fps: (seconds = 2) =>
   evaluate(
    (seconds) =>
     new Promise((resolve) => {
      let frames = 0;
      const start = performance.now();
      const tick = () => {
       frames += 1;
       if (performance.now() - start < seconds * 1000) requestAnimationFrame(tick);
       else resolve(Math.round(frames / seconds));
      };
      requestAnimationFrame(tick);
     }),
    seconds,
   ),
  done: async () => {
   check(pageErrors.length === 0, `sin excepciones de página${pageErrors.length ? ` — ${pageErrors.length}:` : ""}`);
   for (const one of [...new Set(pageErrors)]) console.log(one.replace(/^/gm, "       "));
   console.log(logs.length ? [...new Set(logs)].join("\n") : "sin errores ni avisos en consola");
   await browser.close();
   if (failures || logs.length) process.exitCode = 1;
  },
 };
}

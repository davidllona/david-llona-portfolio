// Rueda los planos del teaser con la web de verdad, sin ventana: node tools/teaser/rodar.mjs [--solo 03,08] [--formato vertical] [--prueba carpeta]
// Levanta su propio servidor de desarrollo, avanza el reloj de la escena a pasos fijos y pasa cada fotograma a ffmpeg
import { spawn } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import puppeteer from "puppeteer-core";
import { CHROME, GPU_ARGS } from "../../tests/chrome.mjs";
import { LOADER, SHOTS } from "./planos.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const OUT = path.join(ROOT, "teaser");
const PORT = 5197;
const BASE = `http://localhost:${PORT}/`;
const FORMATS = { vertical: [1080, 1920], horizontal: [1920, 1080] };
const FPS = 60, MARGIN = 0.5, WARM = 1, OVERSAMPLE = 2, JPEG = 0.97;
// Primavera y sin temporada: el teaser tiene que valer todo el año
const LOOK = "temporada=ninguna&estacion=primavera&nochevieja=0";

const args = process.argv.slice(2);
const option = (name) => (args.includes(name) ? args[args.indexOf(name) + 1] : null);
const only = option("--solo")?.split(",");
const formats = option("--formato") ? [option("--formato")] : Object.keys(FORMATS);
const proof = option("--prueba");
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function serve() {
 const server = spawn(process.execPath, ["node_modules/vite/bin/vite.js", "--port", String(PORT), "--strictPort"], { cwd: ROOT, stdio: "ignore" });
 for (let i = 0; i < 120; i++) {
  if (await fetch(BASE).then((answer) => answer.ok, () => false)) return server;
  await wait(500);
 }
 server.kill();
 throw new Error("El servidor de desarrollo no arranca");
}

function encoder(file, [width, height]) {
 const scale = `scale=${width}:${height}:flags=lanczos:in_color_matrix=bt601:in_range=pc:out_color_matrix=bt709:out_range=tv,format=yuv420p`;
 const ffmpeg = spawn("ffmpeg", ["-v", "error", "-y", "-f", "image2pipe", "-framerate", String(FPS), "-c:v", "mjpeg", "-i", "-", "-vf", scale, "-c:v", "libx264", "-preset", "slow", "-crf", "14", "-colorspace", "bt709", "-color_primaries", "bt709", "-color_trc", "bt709", "-movflags", "+faststart", "-an", file], { stdio: ["pipe", "inherit", "inherit"] });
 const closed = new Promise((resolve, reject) => ffmpeg.on("close", (code) => (code ? reject(new Error(`ffmpeg sale con ${code}`)) : resolve())));
 return {
  add: (frame) => new Promise((resolve) => (ffmpeg.stdin.write(frame) ? resolve() : ffmpeg.stdin.once("drain", resolve))),
  end: () => (ffmpeg.stdin.end(), closed),
 };
}

const run = (command, list) => new Promise((resolve, reject) => spawn(command, list, { stdio: ["ignore", "inherit", "inherit"] }).on("close", (code) => (code ? reject(new Error(`${command} sale con ${code}`)) : resolve())));

async function open(browser, [width, height], prepare) {
 const page = await browser.newPage();
 page.on("pageerror", (error) => console.log(`   error de la página: ${error.message.slice(0, 200)}`));
 await page.setViewport({ width, height, deviceScaleFactor: OVERSAMPLE });
 await page.evaluateOnNewDocument(fs.readFileSync(new URL("./reloj.js", import.meta.url), "utf8"));
 await prepare?.(page);
 return page;
}

// Guarda tres fotogramas reducidos de la toma en vez del vídeo, para ajustar encuadres deprisa
function sink(name, size, frames) {
 if (!proof) return encoder(path.join(OUT, `${name}.mp4`), size);
 const picks = new Set([0, Math.floor(frames / 2), frames - 1]);
 let count = 0;
 return {
  async add(frame) {
   if (picks.has(count)) {
    const file = path.join(proof, `${name}-${[...picks].indexOf(count)}`);
    fs.writeFileSync(`${file}.full.jpg`, frame);
    await run("ffmpeg", ["-v", "error", "-y", "-i", `${file}.full.jpg`, "-vf", `scale=${size[0] / 2}:-1`, `${file}.jpg`]);
    fs.rmSync(`${file}.full.jpg`);
   }
   count += 1;
  },
  end: async () => {},
 };
}

async function shootLoader(browser, format) {
 const size = FORMATS[format];
 const page = await open(browser, size);
 await page.setRequestInterception(true);
 page.on("request", (request) => (request.url().includes("/src/main.jsx") ? request.abort() : request.continue()));
 await page.goto(BASE, { waitUntil: "domcontentloaded" });
 await page.waitForFunction(() => document.documentElement.classList.contains("is-live") && document.documentElement.classList.contains("has-font"), { timeout: 30000 });
 await page.evaluate(LOADER.prepare);
 const frames = Math.round((LOADER.seconds + MARGIN * 2) * FPS);
 const out = sink(`${LOADER.id}-${format}`, size, frames);
 for (let i = 0; i < frames; i++) {
  await page.evaluate(LOADER.frame, LOADER.from + i / FPS, i / (frames - 1), format === "vertical");
  await out.add(await page.screenshot({ type: "jpeg", quality: 97 }));
 }
 await out.end();
 await page.close();
}

async function shoot(browser, shot, format) {
 const size = FORMATS[format], vertical = format === "vertical";
 const page = await open(browser, size, (page) => page.evaluateOnNewDocument((saved) => {
  localStorage.clear();
  localStorage.setItem("woody-consejos", "off");
  localStorage.setItem("alien-bienvenida", "1");
  for (const [key, value] of Object.entries(saved)) localStorage.setItem(key, value);
 }, shot.saved ?? {}));
 await page.goto(`${BASE}?${shot.query}&${LOOK}&dpr=${OVERSAMPLE}&sombras=4096`, { waitUntil: "load", timeout: 120000 });
 await page.waitForFunction(() => !document.querySelector("#loader") && document.querySelector(".overlay__enter") && !document.querySelector(".overlay__enter").disabled, { timeout: 180000 });
 await page.click(".overlay__enter");
 await page.waitForFunction(() => window.__world.rig.intro === 0, { timeout: 30000 });
 await wait(1500);
 await page.evaluate(shot.prepare ?? (() => {}), vertical);
 await page.evaluate((take) => {
  window.__take = (0, eval)(`(${take})`);
  return window.__reel.lock();
 }, shot.take.toString());

 const ms = (1000 / FPS) * (shot.speed ?? 1), second = (1 / FPS) * (shot.speed ?? 1);
 const lead = Math.round(((shot.lead ?? 0) + WARM) / second);
 const frames = Math.round(((shot.seconds + MARGIN * 2) * FPS));
 const start = -MARGIN * (shot.speed ?? 1);
 // Lo que pasa antes de la toma (y el segundo de calentamiento) corre sin grabarse, con la cámara ya en su sitio
 for (let done = 0; done < lead; done += 20) {
  await page.evaluate(async (from, count, ms, second, vertical) => {
   for (let i = 0; i < count; i++) {
    window.__take(from + i * second, vertical);
    window.__reel.step(ms);
    await window.__reel.pause();
   }
  }, start - (lead - done) * second, Math.min(20, lead - done), ms, second, vertical);
 }
 // La primera copia del lienzo sale en negro: se tira una antes de empezar, sin que pase el tiempo
 await page.evaluate(() => window.__reel.shoot(0, 0.5));
 const out = sink(`${shot.id}-${format}`, size, frames);
 for (let i = 0; i < frames; i++) {
  if (proof && [0, Math.floor(frames / 2), frames - 1].includes(i)) console.log(`   ${await page.evaluate(() => window.__set.note())}`);
  const frame = await page.evaluate((t, vertical, ms, quality) => {
   window.__take(t, vertical);
   return window.__reel.shoot(ms, quality);
  }, start + i * second, vertical, ms, JPEG);
  await out.add(Buffer.from(frame, "base64"));
 }
 await out.end();
 await page.close();
}

async function contactSheet(format) {
 const clips = fs.readdirSync(OUT).filter((file) => file.endsWith(`-${format}.mp4`)).sort();
 if (!clips.length) return;
 const [width, height] = FORMATS[format].map((side) => side / 4);
 const columns = format === "vertical" ? 5 : 4, rows = Math.ceil(clips.length / columns);
 const inputs = clips.flatMap((clip) => ["-ss", "1.5", "-i", path.join(OUT, clip)]);
 const scaled = clips.map((_, i) => `[${i}:v]scale=${width}:${height}[v${i}]`).join(";");
 const layout = clips.map((_, i) => `${(i % columns) * width}_${Math.floor(i / columns) * height}`).join("|");
 const graph = `${scaled};${clips.map((_, i) => `[v${i}]`).join("")}xstack=inputs=${clips.length}:layout=${layout}:fill=black[sheet]`;
 await run("ffmpeg", ["-v", "error", "-y", ...inputs, "-filter_complex", graph, "-map", "[sheet]", "-frames:v", "1", "-q:v", "2", "-s", `${columns * width}x${rows * height}`, path.join(OUT, `contactos-${format}.jpg`)]);
}

const began = Date.now();
fs.mkdirSync(proof ?? OUT, { recursive: true });
const server = await serve();
const browser = await puppeteer.launch({ executablePath: CHROME, headless: "new", protocolTimeout: 600000, args: [...GPU_ARGS, "--mute-audio", "--autoplay-policy=no-user-gesture-required"] });
try {
 for (const shot of [LOADER, ...SHOTS]) {
  if (only && !only.some((id) => shot.id.startsWith(id))) continue;
  for (const format of formats) {
   const from = Date.now();
   await (shot === LOADER ? shootLoader(browser, format) : shoot(browser, shot, format));
   console.log(`${shot.id}-${format}: ${((Date.now() - from) / 1000).toFixed(0)} s`);
  }
 }
 if (!proof) for (const format of Object.keys(FORMATS)) await contactSheet(format);
} finally {
 await browser.close();
 server.kill();
}
console.log(`Rodaje: ${((Date.now() - began) / 60000).toFixed(1)} min`);

import puppeteer from "puppeteer-core";
import { CHROME, GPU_ARGS } from "../chrome.mjs";
import { BASE, check as report, out, wait } from "./common.mjs";

const tag = process.argv[2] ?? "ahora";
let failed = 0;
const check = (ok, text) => {
 if (!ok) failed += 1;
 report(ok, text);
};
const browser = await puppeteer.launch({ executablePath: CHROME, headless: "new", args: GPU_ARGS });
const DESKTOP = { width: 1440, height: 900 };
const PHONE = { width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true };

async function open(viewport, { watch = true, reduced = false } = {}) {
 const page = await browser.newPage();
 await page.setViewport(viewport);
 if (reduced) await page.emulateMediaFeatures([{ name: "prefers-reduced-motion", value: "reduce" }]);
 const logs = [];
 page.on("console", (message) => ["error", "warning"].includes(message.type()) && !/Clock|PCFSoft/.test(message.text()) && logs.push(message.text().slice(0, 200)));
 page.on("pageerror", (error) => logs.push("[pageerror] " + error.message.slice(0, 200)));
 await page.evaluateOnNewDocument((watch) => {
  try {
   localStorage.clear();
   localStorage.setItem("woody-consejos", "off");
  } catch {
  }
  if (!watch) return;
  window.__leave = null;
  const look = () => {
   const loader = document.getElementById("loader");
   if (loader && !loader.classList.contains("is-leaving")) return requestAnimationFrame(look);
   const enter = document.querySelector(".overlay__enter");
   window.__leave = { at: performance.now(), enabled: Boolean(enter) && !enter.disabled, text: enter?.textContent ?? null, player: Boolean(window.__world?.camera), spoken: document.querySelector(".console__body")?.textContent ?? null };
  };
  document.addEventListener("DOMContentLoaded", () => requestAnimationFrame(look));
 }, watch);
 await page.goto(BASE, { waitUntil: "load", timeout: 60000 });
 await page.waitForFunction(() => !document.querySelector("#loader"), { timeout: 90000 });
 return { page, logs };
}

const armLatency = (page) =>
 page.evaluate(() => {
  const w = window.__world;
  const result = (window.__latency = { event: null, moved: null, descent: null, frames: [], tasks: [] });
  new PerformanceObserver((list) => list.getEntries().forEach((entry) => result.tasks.push([entry.startTime, entry.duration]))).observe({ entryTypes: ["longtask"] });
  const onGesture = (event) => {
   if (result.event !== null || (event.type === "keydown" && event.key !== "Enter")) return;
   result.event = event.timeStamp;
   const frame = () => {
    const now = performance.now();
    result.frames.push(now);
    if (result.moved === null && (w.rig.intro < 1 || w.hammock?.lying === false)) result.moved = now;
    if (result.descent === null && w.rig.intro < 1) result.descent = now;
    if (result.frames.length < 40 || result.descent === null) requestAnimationFrame(frame);
   };
   requestAnimationFrame(frame);
  };
  window.addEventListener("click", onGesture, true);
  window.addEventListener("keydown", onGesture, true);
 });
async function latency(page) {
 await page.waitForFunction(() => window.__latency.frames.length >= 40 && window.__latency.descent !== null, { timeout: 8000 });
 await wait(300);
 return page.evaluate(() => {
  const { event, moved, frames, tasks } = window.__latency;
  const before = tasks.filter(([start]) => start + 1 >= event && start < moved).map(([, duration]) => duration);
  const after = tasks.filter(([start]) => start >= moved && start < event + 500).map(([start, duration]) => `${duration.toFixed(0)} ms a los ${(start - event).toFixed(0)}`);
  let gap = 0;
  for (let i = 1; i < frames.length; i++) if (frames[i] < event + 500) gap = Math.max(gap, frames[i] - frames[i - 1]);
  return { ms: moved - event, descent: window.__latency.descent - event, blocking: Math.max(0, ...before), after, gap };
 });
}
const told = (r) => `${r.ms.toFixed(0)} ms; el descenso, a los ${r.descent.toFixed(0)} (ninguna tarea larga antes de ese fotograma: ${r.blocking === 0}; después, mayor hueco entre fotogramas en el primer medio segundo: ${r.gap.toFixed(0)} ms${r.after.length ? `; tareas largas ya en descenso: ${r.after.join(", ")}` : ""})`;

{
 const { page, logs } = await open(DESKTOP);
 const leave = await page.evaluate(() => window.__leave);
 check(leave?.enabled && leave.player, `la pantalla de carga no empieza a retirarse hasta que se puede entrar: en ese instante (${leave?.at.toFixed(0)} ms) la entrada está habilitada (${leave?.enabled}) y el planeta montado (${leave?.player})`);
 check(leave?.text === "aterrizar↵", `y la portada nunca muestra «Preparando el planeta…»: el botón ya dice «${leave?.text}»`);
 const SPOKEN = ["destino the-living-world", "tripulación david, woody", "estado listo para aterrizar"];
 check(SPOKEN.every((line) => leave?.spoken?.includes(line)), "el lector de pantalla tiene la consola entera desde el principio, aunque aún no se haya escrito");
 const typing = await page.evaluate(() => ({ live: document.querySelector(".console__body").getAttribute("aria-live"), shown: getComputedStyle(document.querySelector(".intro__land")).opacity, height: document.querySelector(".console").getBoundingClientRect().height }));
 check(typing.live === "polite" && typing.shown === "0", `mientras se escribe, la consola avisa con aria-live «${typing.live}» y «aterrizar» aún no se ve (opacidad ${typing.shown})`);
 await page.waitForSelector(".intro__land--shown", { timeout: 8000 });
 await wait(600);

 const hint = await page.evaluate(() => {
  const enter = document.querySelector(".overlay__enter");
  const style = getComputedStyle(enter);
  const typed = [...document.querySelectorAll(".console__body [aria-hidden]")].map((line) => line.textContent);
  return { background: style.backgroundColor, font: style.fontFamily, opacity: style.opacity, box: enter.getBoundingClientRect().toJSON(), typed, height: document.querySelector(".console").getBoundingClientRect().height };
 });
 check(hint.background === "rgb(242, 116, 60)" && /JetBrains Mono/.test(hint.font) && hint.opacity === "1" && hint.box.height === 56, `al terminar de escribir aparece «aterrizar», naranja, en JetBrains Mono y de ${hint.box.width.toFixed(0)}×${hint.box.height.toFixed(0)} px`);
 check(hint.typed.map((line) => line.slice(2)).join("|") === SPOKEN.join("|") && hint.height === typing.height, `la consola queda escrita entera y la tarjeta no ha cambiado de alto (${typing.height.toFixed(0)} → ${hint.height.toFixed(0)} px)`);
 await page.click(".intro__toggle");
 await wait(1300);
 const panel = await page.evaluate(() => {
  const toggle = document.querySelector(".intro__toggle");
  const keys = [...document.querySelectorAll(".intro__control .key")];
  return { expanded: toggle.getAttribute("aria-expanded"), label: toggle.textContent, cells: document.querySelectorAll(".intro__control").length, key: Math.min(...keys.map((key) => key.getBoundingClientRect().height)), accent: getComputedStyle(document.querySelector(".key--accent")).backgroundColor };
 });
 check(panel.expanded === "true" && panel.label === "Ocultar controles" && panel.cells === 6 && panel.key >= 24 && panel.accent === "rgb(242, 116, 60)", `«Ver controles» abre el panel (${panel.cells} celdas, teclas de ${panel.key.toFixed(0)} px, la E en naranja) y pasa a «${panel.label}»`);
 await page.click(".intro__toggle");
 await wait(200);
 check(await page.evaluate(() => !document.querySelector(".console--controls") && document.querySelector(".intro__toggle").getAttribute("aria-expanded") === "false"), "el mismo botón lo cierra");
 await page.mouse.click(1100, 300, { delay: 90 });
 await wait(600);
 check(await page.evaluate(() => window.__world.rig.introTarget === 1), "un clic fuera del botón no aterriza");

 const sky = () =>
  page.evaluate(() => {
   const w = window.__world;
   const project = (object, radius) => {
    const camera = w.camera;
    const centre = object.getWorldPosition(new camera.position.constructor());
    const edge = centre.clone().add(new camera.position.constructor(0, radius, 0));
    const toScreen = (v) => { const p = v.clone().project(camera); return [((p.x + 1) / 2) * innerWidth, ((1 - p.y) / 2) * innerHeight]; };
    const [x, y] = toScreen(centre);
    return { x, y, r: Math.abs(toScreen(edge)[1] - y) };
   };
   const counts = {};
   w.scene.traverse((object) => object.isInstancedMesh && object.geometry.type === "OctahedronGeometry" && (counts[object.geometry.parameters.radius] = object.count));
   const moonGeometry = w.moon.geometry;
   const moonFaces = (moonGeometry.index?.count ?? moonGeometry.attributes.position.count) / 3;
   return { moon: { ...project(w.moon, w.moon.scale.x), scale: w.moon.scale.x, turn: w.moon.rotation.y, faces: moonFaces }, globe: { ...project(w.destination.group, w.destination.group.scale.x), turn: w.destination.globe.rotation.y }, counts, shooting: w.shooting.count };
  });
 const a = await sky();
 await wait(3000);
 const b = await sky();
 check(a.moon.r * 2 > 900 * 0.24 && a.moon.y - a.moon.r > -a.moon.r * 0.25 && a.moon.faces >= 1500, `la luna mide ${(a.moon.r * 2).toFixed(0)} px de diámetro (${((a.moon.r * 200) / 900).toFixed(0)} % del alto), tiene ${a.moon.faces} caras y entra en la pantalla (su borde alto, en y ${(a.moon.y - a.moon.r).toFixed(0)})`);
 check(b.moon.turn > a.moon.turn, `y gira muy despacio (${((b.moon.turn - a.moon.turn) * (180 / Math.PI) / 3).toFixed(2)}° por segundo)`);
 check(a.globe.x > 0 && a.globe.x < 1440 && a.globe.y > 0 && a.globe.y + a.globe.r < 900 && b.globe.turn > a.globe.turn, `el planeta The Living World se ve abajo (centro en ${a.globe.x.toFixed(0)}, ${a.globe.y.toFixed(0)}; ${(a.globe.r * 2).toFixed(0)} px) y gira despacio (${((b.globe.turn - a.globe.turn) * (180 / Math.PI) / 3).toFixed(1)}° por segundo)`);
 check(a.counts[0.04] === 34 && a.counts[0.022] === 130, `hay ${a.counts[0.04]} luciérnagas (antes 14) y ${a.counts[0.022]} motas de polvo luminoso (antes ninguna)`);

 await page.screenshot({ path: `${out}bienvenida-escritorio-${tag}.jpg`, type: "jpeg", quality: 90 });
 const cut = (name, { x, y, r }, pad) => page.screenshot({ path: `${out}bienvenida-${name}-${tag}.jpg`, type: "jpeg", quality: 92, clip: { x: Math.max(0, x - r * pad), y: Math.max(0, y - r * pad), width: r * pad * 2, height: r * pad * 2 } });
 await cut("luna", a.moon, 1.5);
 await cut("planeta", a.globe, 1.9);

 const seen = [];
 const started = Date.now();
 let last = (await sky()).shooting;
 while (Date.now() - started < 25000) {
  await wait(60);
  const now = await page.evaluate(() => window.__world.shooting.count);
  if (now !== last) {
   seen.push((Date.now() - started) / 1000);
   last = now;
  }
 }
 const gaps = seen.slice(1).map((time, i) => time - seen[i]);
 check(seen.length >= 3 && gaps.every((gap) => gap > 3.7 && gap < 8.4), `estrellas fugaces cada 4–8 s: ${seen.length} en 25 s, separadas ${gaps.map((gap) => gap.toFixed(1)).join(", ")} s`);

 await page.waitForFunction((count) => window.__world.shooting.count > count, { timeout: 12000, polling: "raf" }, last);
 let starSeen = 0;
 for (let i = 0; i < 8; i++) {
  const state = await page.evaluate(() => ({ active: window.__world.shooting.active }));
  await page.screenshot({ path: `${out}bienvenida-secuencia-${i + 1}-${tag}.jpg`, type: "jpeg", quality: 86 });
  starSeen += state.active ? 1 : 0;
  console.log(`     fotograma ${i + 1}: estrella fugaz ${state.active ? "en vuelo" : "no"}`);
 }
 check(starSeen >= 3, `la estrella fugaz está en vuelo en ${starSeen} de los 8 fotogramas`);
 check(logs.length === 0, logs.length ? `consola: ${logs.join(" | ")}` : "sin errores ni avisos en consola");

 await armLatency(page);
 await page.click(".overlay__enter", { delay: 90 });
 const clicked = await latency(page);
 check(clicked.ms < 100 && clicked.descent <= 560, `clic en «Aterrizar» → empieza el descenso: ${told(clicked)}`);
 await page.close();
}

{
 const { page, logs } = await open(DESKTOP, { reduced: true });
 const still = await page.evaluate(() => ({
  typed: [...document.querySelectorAll(".console__body [aria-hidden]")].map((line) => line.textContent.slice(2)).join("|"),
  shown: getComputedStyle(document.querySelector(".intro__land")).opacity,
  cursor: getComputedStyle(document.querySelector(".console__cursor")).animationName,
 }));
 await page.click(".intro__toggle");
 const panel = await page.evaluate(() => [".console--controls", ".intro__control", ".keys-cluster .key"].map((selector) => getComputedStyle(document.querySelector(selector)).animationName));
 check(still.typed === "destino the-living-world|tripulación david, woody|estado listo para aterrizar" && still.shown === "1" && still.cursor === "none" && panel.every((name) => name === "none"), `con «reducir movimiento» la consola sale ya escrita, «aterrizar» visible, el cursor quieto y el panel sin animar (${panel.join(", ")})`);
 check(logs.length === 0, logs.length ? `consola: ${logs.join(" | ")}` : "sin errores ni avisos en consola con movimiento reducido");
 await page.close();
}

const times = [];
for (const [how, act] of [
 ["clic en «Aterrizar», nada más retirarse la carga", (page) => page.click(".overlay__enter", { delay: 90 })],
 ["tecla Enter, nada más retirarse la carga", (page) => page.keyboard.press("Enter")],
 ["clic en «Aterrizar» tras 1,5 s", (page) => page.click(".overlay__enter", { delay: 90 })],
 ["clic en «Aterrizar» tras 12 s", (page) => page.click(".overlay__enter", { delay: 90 })],
 ["peor caso: pulsar y soltar en el mismo instante", (page) => page.click(".overlay__enter")],
]) {
 const { page } = await open(DESKTOP, { watch: false });
 if (!/nada más/.test(how)) await wait(/12 s/.test(how) ? 12000 : 1500);
 await armLatency(page);
 await act(page);
 const result = await latency(page);
 times.push(result.ms);
 check(result.ms < 100 && result.descent <= 560, `${how} → empieza el descenso: ${told(result)}`);
 await page.close();
}
console.log(`     tiempos medidos entre el gesto y la respuesta (inicio del descenso): ${times.map((ms) => ms.toFixed(0)).join(", ")} ms`);

{
 const page = await browser.newPage();
 await page.setUserAgent("Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1");
 await page.setViewport(PHONE);
 await page.goto(BASE, { waitUntil: "load", timeout: 60000 });
 await page.waitForFunction(() => !document.querySelector("#loader"), { timeout: 90000 });
 await wait(2200);
 const phone = await page.evaluate(() => {
  const enter = document.querySelector(".overlay__enter").getBoundingClientRect();
  const globe = window.__world.destination.group.getWorldPosition(new window.__world.camera.position.constructor()).project(window.__world.camera);
  return { text: document.querySelector(".overlay__enter").textContent, enter: enter.toJSON(), globe: [((globe.x + 1) / 2) * innerWidth, ((1 - globe.y) / 2) * innerHeight] };
 });
 check(phone.text === "aterrizar" && phone.enter.left >= 0 && phone.enter.right <= 390 && phone.enter.bottom < 844, `en móvil vertical el botón dice «${phone.text}» y cabe entero (de x ${phone.enter.left.toFixed(0)} a ${phone.enter.right.toFixed(0)}, hasta y ${phone.enter.bottom.toFixed(0)})`);
 check(phone.globe[0] > 0 && phone.globe[0] < 390 && phone.globe[1] > 0 && phone.globe[1] < 844, `y el planeta de destino se ve (centro en ${phone.globe.map((v) => v.toFixed(0)).join(", ")})`);
 await page.screenshot({ path: `${out}bienvenida-movil-${tag}.jpg`, type: "jpeg", quality: 90 });
 await page.close();
}

await browser.close();
if (failed) process.exitCode = 1;

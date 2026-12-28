// El circuito en pantallas táctiles: en vertical (360×800 y 412×915) y en apaisado (915×412), conduciendo.
// Nada del marcador se monta, lo del porfolio se esconde, el coche cabe entero abajo sin que lo tapen los mandos y se miden los fps con el límite normal
// node tests/e2e/circuito-movil.mjs [carpeta/] [360x800]
import { check, open, wait } from "./common.mjs";
import { installPilot, placeCar, steerPilot } from "./piloto.mjs";
import { PIT_GATE } from "../../src/worlds/cosmic/layout.js";
import { sampleAt } from "../../src/worlds/cosmic/circuit/track.js";

const folder = process.argv.slice(2).find((one) => one.includes("/"));
const only = process.argv.slice(2).find((one) => /^\d+x\d+$/.test(one));
const SCREENS = [[360, 800], [412, 915], [915, 412]].filter(([w, h]) => !only || only === `${w}x${h}`);
const PARTS = { board: ".circuit__board", gauge: ".circuit__gauge", radio: ".circuit__radio", top: ".circuit__top", wheel: ".circuit__wheel", handbrake: ".circuit__pedal--handbrake", brake: ".circuit__pedal--brake", throttle: ".circuit__pedal--throttle" };
const HIDDEN = { "energía y logros": ".quick", "ir a…": ".woody-menu, .orbit-menu", "joystick de andar": ".touch__stick" };
const prepare = (page) => page.evaluateOnNewDocument(() => localStorage.setItem("planeta-logros", JSON.stringify({ version: 1, unlocked: { "primeros-pasos": 1 }, counts: {}, sets: {} })));
const overlap = (a, b) => Math.min(a.right, b.right) - Math.max(a.left, b.left) > 1 && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 1;

for (const [width, height] of SCREENS) {
 const tag = `${width}×${height}`, tall = height > width;
 const t = await open({ mobile: true, viewport: { width, height, deviceScaleFactor: 2.625, isMobile: true, hasTouch: true, isLandscape: !tall }, query: "?world=cosmic", prepare });
 await t.page.tap(".overlay__enter").catch(() => {});
 await t.enter().catch(() => {});
 await t.put(PIT_GATE.x, PIT_GATE.z, { settle: 1200 });
 await t.page.waitForFunction(async () => Boolean((await import("/src/worlds/cosmic/circuit/state.js")).race.enter), { timeout: 30000 });
 await t.evaluate(async () => (await import("/src/worlds/cosmic/circuit/state.js")).race.enter());
 await t.page.waitForSelector(".circuit__count b", { timeout: 6000 }).catch(() => {});
 await wait(1400);
 const lights = await t.evaluate(() => {
  const box = (selector) => { const r = document.querySelector(selector)?.getBoundingClientRect(); return r ? { left: r.left, top: r.top, right: r.right, bottom: r.bottom } : null; };
  return { lights: box(".circuit__lights"), count: box(".circuit__count b"), board: box(".circuit__board"), gauge: box(".circuit__gauge"), radio: box(".circuit__radio"), top: box(".circuit__top") };
 });
 if (folder) await t.page.screenshot({ path: `${folder}semaforo-${width}x${height}.jpg`, type: "jpeg", quality: 82 });
 const blocked = ["board", "gauge", "radio", "top"].filter((name) => lights.lights && lights[name] && overlap(lights.lights, lights[name]));
 check(Boolean(lights.lights && lights.count) && blocked.length === 0 && lights.count.left >= 0 && lights.count.right <= width, `${tag}: el semáforo y la cuenta atrás caben sin pisar el marcador${blocked.length ? ` — pisan: ${blocked.join(", ")}` : ""}`);
 await t.page.waitForFunction(async () => (await import("/src/worlds/cosmic/circuit/state.js")).race.hud.stage === "racing", { timeout: 15000 });
 await installPilot(t);
 const start = sampleAt(-12);
 await placeCar(t, { x: start.x, z: start.z, heading: start.heading, speed: 10 });
 await steerPilot(t, true);
 await wait(3500);
 const seen = await t.evaluate(({ PARTS, HIDDEN }) => {
  const shown = (node) => node && getComputedStyle(node).visibility !== "hidden" && getComputedStyle(node).display !== "none" && node.getBoundingClientRect().width > 0;
  const box = (node) => { const r = node.getBoundingClientRect(); return { left: r.left, top: r.top, right: r.right, bottom: r.bottom }; };
  const parts = Object.fromEntries(Object.entries(PARTS).map(([name, selector]) => [name, shown(document.querySelector(selector)) ? box(document.querySelector(selector)) : null]));
  const left = Object.entries(HIDDEN).filter(([, selector]) => [...document.querySelectorAll(selector)].some(shown)).map(([name]) => name);
  // Lo demás que quede pintado encima del mundo con el coche en marcha
  const others = [...document.querySelectorAll("body > #root > *, body > #root nav, body > #root button")].filter((node) => shown(node) && !node.closest(".circuit") && !node.matches("canvas, .experience, .experience *") && !node.querySelector("canvas") && getComputedStyle(node).position !== "static" && node.getBoundingClientRect().height < innerHeight / 2).map((node) => ({ name: node.className || node.tagName, ...box(node) }));
  return { parts, left, others };
 }, { PARTS, HIDDEN });
 const car = await t.evaluate(async () => {
  const { race } = await import("/src/worlds/cosmic/circuit/state.js");
  const { camera } = window.__world, body = race.car;
  if (!body || !camera) return null;
  body.updateMatrixWorld();
  camera.updateMatrixWorld();
  const Vector = body.position.constructor, xs = [], ys = [];
  for (const x of [-0.95, 0.95]) for (const y of [0, 1.15]) for (const z of [-1.8, 1.8]) {
   const p = new Vector(x, y, z).applyMatrix4(body.matrixWorld).project(camera);
   xs.push(((p.x + 1) / 2) * innerWidth);
   ys.push(((1 - p.y) / 2) * innerHeight);
  }
  return { left: Math.min(...xs), right: Math.max(...xs), top: Math.min(...ys), bottom: Math.max(...ys), fov: camera.fov, ratio: window.__world.renderer.getPixelRatio() };
 });
 if (folder) await t.page.screenshot({ path: `${folder}conduciendo-${width}x${height}.jpg`, type: "jpeg", quality: 82 });
 const names = Object.keys(PARTS).filter((name) => seen.parts[name]);
 check(names.length === Object.keys(PARTS).length, `${tag}: están el marcador, la velocidad, la radio, «Pista» y «Pausa», el volante y los tres pedales (${names.length} de ${Object.keys(PARTS).length})`);
 const clashes = names.flatMap((a, i) => names.slice(i + 1).filter((b) => overlap(seen.parts[a], seen.parts[b])).map((b) => `${a}/${b}`));
 check(clashes.length === 0, `${tag}: nada del circuito se monta${clashes.length ? ` — ${clashes.join(", ")}` : ""}`);
 const off = names.filter((name) => seen.parts[name].left < 0 || seen.parts[name].right > width || seen.parts[name].top < 0 || seen.parts[name].bottom > height);
 check(off.length === 0, `${tag}: todo cabe en la pantalla${off.length ? ` — se sale: ${off.join(", ")}` : ""}`);
 check(seen.left.length === 0, `${tag}: conduciendo no quedan Energía, Logros ni «Ir a…»${seen.left.length ? ` — siguen: ${seen.left.join(", ")}` : ""}`);
 const over = seen.others.filter((one) => names.some((name) => overlap(one, seen.parts[name]))).map((one) => String(one.name).split(" ")[0]);
 check(over.length === 0, `${tag}: nada de fuera pisa lo del circuito${over.length ? ` — ${[...new Set(over)].join(", ")}` : ""}`);
 if (seen.parts.wheel && seen.parts.throttle) {
  const { wheel, throttle, brake, handbrake } = seen.parts;
  check(wheel.right < width / 2 + 20 && [throttle, brake, handbrake].every((one) => one && one.left > wheel.right), `${tag}: la dirección a la izquierda sin nada encima; gas, freno y mano a la derecha`);
  const size = (one) => (one.right - one.left) * (one.bottom - one.top);
  check(size(throttle) > size(brake) * 1.3 && Math.min(size(brake), size(handbrake)) >= 52 * 52, `${tag}: el gas es el grande y los otros dos no bajan de 52 px`);
 }
 if (car) {
  const whole = car.left >= 0 && car.right <= width && car.top >= 0 && car.bottom <= height;
  const hidden = ["wheel", "handbrake", "brake", "throttle"].filter((name) => seen.parts[name] && overlap(car, seen.parts[name]));
  const share = (car.bottom - car.top) / height, across = (car.right - car.left) / width;
  check(whole && hidden.length === 0, `${tag}: el coche se ve entero y no lo tapan los mandos${hidden.length ? ` — lo pisan: ${hidden.join(", ")}` : ""} (de ${Math.round(car.top)} a ${Math.round(car.bottom)} px)`);
  if (tall) check(share < 0.34 && car.top > height * 0.45 && across < 0.62, `${tag}: en vertical el coche ocupa ${Math.round(share * 100)} % del alto y ${Math.round(across * 100)} % del ancho, en la mitad de abajo, con pista por delante`);
  const look = await t.evaluate(async () => {
   const { gloss } = await import("/src/worlds/cosmic/circuit/car.js");
   const shade = window.__world.scene.getObjectByName("sombra de contacto");
   return { gloss: gloss.value, shade: Boolean(shade?.visible), sharp: window.__world.sharp ?? null };
  });
  check(car.ratio >= 1.25 && look.sharp?.smooth !== undefined, `${tag}: conduciendo se dibuja a ×${car.ratio}${look.sharp?.smooth ? " con suavizado de bordes" : " sin suavizado"} (campo de visión ${car.fov.toFixed(0)}°)`);
  check(look.gloss === 1 && look.shade, `${tag}: la carrocería lleva brillo y el coche su sombra de contacto`);
 } else check(false, `${tag}: no se encuentra el coche`);
 const fps = await t.evaluate(() => new Promise((resolve) => {
  let frames = 0;
  const start = performance.now();
  const tick = () => (++frames, performance.now() - start < 4000 ? requestAnimationFrame(tick) : resolve(Math.round((frames / (performance.now() - start)) * 1000)));
  requestAnimationFrame(tick);
 }));
 check(fps >= 30, `${tag}: conduciendo va a ${fps} fps con el límite normal`);
 if (tall && width === 360) {
  // Un móvil que no llega: con el procesador frenado baja de 30 fps y el dibujo cede un escalón en vez de ir a tirones
  const client = await t.page.createCDPSession();
  const before = await t.evaluate(() => window.__world.renderer.getPixelRatio());
  await client.send("Emulation.setCPUThrottlingRate", { rate: 20 });
  await wait(9000);
  const slow = await t.evaluate(() => ({ ratio: window.__world.renderer.getPixelRatio(), smooth: window.__world.sharp?.smooth }));
  await client.send("Emulation.setCPUThrottlingRate", { rate: 1 });
  check(slow.ratio < before, `${tag}: si el móvil va justo la resolución cede (de ×${before} a ×${slow.ratio}${slow.smooth ? ", aún con suavizado" : ", ya sin suavizado"})`);
 }
 await steerPilot(t, false);
 await t.page.tap(".circuit__top .cinema__button:last-child");
 await wait(500);
 const pause = await t.evaluate(() => { const r = document.querySelector(".circuit__pause")?.getBoundingClientRect(); return r ? { left: r.left, top: r.top, right: r.right, bottom: r.bottom } : null; });
 if (folder) await t.page.screenshot({ path: `${folder}pausa-${width}x${height}.jpg`, type: "jpeg", quality: 82 });
 check(Boolean(pause) && pause.left >= 0 && pause.right <= width && pause.top >= 0 && pause.bottom <= height, `${tag}: «Pausa» abre su menú entero en pantalla`);
 await t.evaluate(async () => (await import("/src/worlds/cosmic/circuit/state.js")).race.exit());
 await wait(600);
 const back = await t.evaluate(() => ({ ratio: window.__world.renderer.getPixelRatio(), quick: Boolean(document.querySelector(".quick")), stick: Boolean(document.querySelector(".touch__stick")), sharp: window.__world.sharp }));
 check(back.ratio <= 1.25 && back.quick && back.stick && !back.sharp, `${tag}: al bajar del coche vuelve lo del porfolio y la resolución de siempre (×${back.ratio})`);
 await t.done();
}

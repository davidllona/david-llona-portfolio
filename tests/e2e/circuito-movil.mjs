// El circuito en pantallas táctiles se conduce en horizontal (800×360, 915×412 y 640×360): nada del marcador se monta, lo del porfolio se esconde,
// el coche cabe entero abajo entre los mandos, los dos pulgares funcionan a la vez y se miden los fps con el límite normal.
// En vertical (412×915) sale el aviso de girar: la salida espera a que se gire y, a media carrera, girar a vertical pausa
// node tests/e2e/circuito-movil.mjs [carpeta/] [800x360 | aviso]
import { check, open, wait } from "./common.mjs";
import { installPilot, placeCar, steerPilot } from "./piloto.mjs";
import { PIT_GATE } from "../../src/worlds/cosmic/layout.js";
import { sampleAt } from "../../src/worlds/cosmic/circuit/track.js";
import { CIRCUIT } from "../../src/content/circuito.js";

const folder = process.argv.slice(2).find((one) => one.includes("/"));
const only = process.argv.slice(2).find((one) => /^\d+x\d+$|^aviso$/.test(one));
const SCREENS = [[800, 360], [915, 412], [640, 360]].filter(([w, h]) => !only || only === `${w}x${h}`);
const PARTS = { board: ".circuit__board", gauge: ".circuit__gauge", radio: ".circuit__radio", top: ".circuit__top", wheel: ".circuit__wheel", handbrake: ".circuit__pedal--handbrake", brake: ".circuit__pedal--brake", throttle: ".circuit__pedal--throttle" };
const HANDS = ["wheel", "handbrake", "brake", "throttle"];
const HIDDEN = { "energía y logros": ".quick", "ir a…": ".woody-menu, .orbit-menu", "joystick de andar": ".touch__stick" };
const prepare = (page) => page.evaluateOnNewDocument(() => localStorage.setItem("planeta-logros", JSON.stringify({ version: 1, unlocked: { "primeros-pasos": 1 }, counts: {}, sets: {} })));
const overlap = (a, b) => Math.min(a.right, b.right) - Math.max(a.left, b.left) > 1 && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 1;
const screen = (width, height) => ({ width, height, deviceScaleFactor: 2.625, isMobile: true, hasTouch: true, isLandscape: width > height });
const shot = (t, name) => folder && t.page.screenshot({ path: `${folder}${name}.jpg`, type: "jpeg", quality: 82 });
const state = (t) => t.evaluate(async () => {
 const { race } = await import("/src/worlds/cosmic/circuit/state.js");
 const notice = document.querySelector(".circuit__rotate")?.getBoundingClientRect();
 return { stage: race.hud.stage, time: race.hud.time, speed: race.hud.speed, paused: race.paused, driving: race.driving, notice: notice ? { width: notice.width, height: notice.height } : null, words: document.querySelector(".circuit__rotate h2")?.textContent ?? null, leave: document.querySelector(".circuit__rotate button")?.textContent.trim() ?? null, menu: Boolean(document.querySelector(".circuit__pause")), count: document.querySelector(".circuit__count b")?.textContent ?? null };
});

async function board(t, width, height) {
 await t.page.tap(".overlay__enter").catch(() => {});
 await t.enter().catch(() => {});
 await t.put(PIT_GATE.x, PIT_GATE.z, { settle: 1200 });
 await t.page.waitForFunction(() => window.__world.circuit?.sim, { timeout: 30000 });
 await t.evaluate(async () => (await import("/src/worlds/cosmic/circuit/state.js")).race.enter());
}
const racing = (t) => t.page.waitForFunction(async () => (await import("/src/worlds/cosmic/circuit/state.js")).race.hud.stage === "racing", { timeout: 15000 });

for (const [width, height] of SCREENS) {
 const tag = `${width}×${height}`;
 const t = await open({ mobile: true, viewport: screen(width, height), query: "?world=cosmic", prepare });
 await board(t);
 await t.page.waitForSelector(".circuit__count b", { timeout: 6000 }).catch(() => {});
 await wait(1400);
 const lights = await t.evaluate(() => {
  const box = (selector) => { const r = document.querySelector(selector)?.getBoundingClientRect(); return r ? { left: r.left, top: r.top, right: r.right, bottom: r.bottom } : null; };
  return { lights: box(".circuit__lights"), count: box(".circuit__count b"), board: box(".circuit__board"), gauge: box(".circuit__gauge"), radio: box(".circuit__radio"), top: box(".circuit__top") };
 });
 await shot(t, `semaforo-${width}x${height}`);
 const blocked = ["board", "gauge", "radio", "top"].filter((name) => lights.lights && lights[name] && overlap(lights.lights, lights[name]));
 check(Boolean(lights.lights && lights.count) && blocked.length === 0 && !(await state(t)).notice, `${tag}: en horizontal no hay aviso y el semáforo cabe sin pisar el marcador${blocked.length ? ` — pisa: ${blocked.join(", ")}` : ""}`);
 await racing(t);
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
  const probe = document.createElement("i");
  probe.style.cssText = "position:fixed;left:env(safe-area-inset-left);right:env(safe-area-inset-right);bottom:env(safe-area-inset-bottom);top:0";
  document.body.append(probe);
  const safe = box(probe);
  probe.remove();
  return { parts, left, others, safe };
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
 await shot(t, `conduciendo-${width}x${height}`);
 const names = Object.keys(PARTS).filter((name) => seen.parts[name]);
 check(names.length === Object.keys(PARTS).length, `${tag}: están el marcador, la velocidad, la radio, «Pista» y «Pausa», la dirección y los tres pedales (${names.length} de ${Object.keys(PARTS).length})`);
 const clashes = names.flatMap((a, i) => names.slice(i + 1).filter((b) => overlap(seen.parts[a], seen.parts[b])).map((b) => `${a}/${b}`));
 check(clashes.length === 0, `${tag}: nada del circuito se monta${clashes.length ? ` — ${clashes.join(", ")}` : ""}`);
 const off = names.filter((name) => seen.parts[name].left < seen.safe.left || seen.parts[name].right > seen.safe.right || seen.parts[name].top < 0 || seen.parts[name].bottom > seen.safe.bottom);
 check(off.length === 0, `${tag}: todo cabe dentro de la zona segura${off.length ? ` — se sale: ${off.join(", ")}` : ""}`);
 check(seen.left.length === 0, `${tag}: conduciendo no quedan Energía, Logros ni «Ir a…»${seen.left.length ? ` — siguen: ${seen.left.join(", ")}` : ""}`);
 const over = seen.others.filter((one) => names.some((name) => overlap(one, seen.parts[name]))).map((one) => String(one.name).split(" ")[0]);
 check(over.length === 0, `${tag}: nada de fuera pisa lo del circuito${over.length ? ` — ${[...new Set(over)].join(", ")}` : ""}`);
 const { board: lap, gauge, radio, top, wheel, throttle, brake, handbrake } = seen.parts;
 if (names.length === Object.keys(PARTS).length) {
  check(lap.right < width / 3 && lap.top < 30 && gauge.left > (width * 2) / 3 && gauge.top < 30 && Math.abs((radio.left + radio.right) / 2 - width / 2) < 8 && radio.top < 30, `${tag}: vuelta arriba a la izquierda, velocidad arriba a la derecha y la radio pequeña en el centro (${Math.round(radio.right - radio.left)} px)`);
  check(top.right < width / 2 && top.bottom < height / 2, `${tag}: «Pista» y «Pausa» juntas en la esquina de arriba a la izquierda, bajo el marcador`);
  check(wheel.right < width / 2 && [throttle, brake, handbrake].every((one) => one.left > width / 2), `${tag}: la dirección sola a la izquierda; gas, freno y mano a la derecha`);
  const size = (one) => [one.right - one.left, one.bottom - one.top];
  const least = Math.min(...HANDS.flatMap((name) => size(seen.parts[name])));
  check(least >= 56 && size(throttle)[0] * size(throttle)[1] > size(brake)[0] * size(brake)[1] * 1.5, `${tag}: ninguna zona de toque baja de 56 px (la menor, ${Math.round(least)}) y el gas es el grande`);
  check(brake.right < throttle.left && handbrake.bottom < brake.top && throttle.right > brake.right, `${tag}: el freno al lado del gas y el freno de mano encima, separados`);
 }
 if (car) {
  const whole = car.left >= 0 && car.right <= width && car.top >= 0 && car.bottom <= height;
  const hidden = HANDS.filter((name) => seen.parts[name] && overlap(car, seen.parts[name]));
  const middle = (car.left + car.right) / 2;
  check(whole && hidden.length === 0, `${tag}: el coche se ve entero y no lo tapan los mandos${hidden.length ? ` — lo pisan: ${hidden.join(", ")}` : ""} (de ${Math.round(car.top)} a ${Math.round(car.bottom)} px)`);
  check(car.top > height * 0.58 && middle > width / 3 && middle < (width * 2) / 3, `${tag}: queda en el tercio de abajo y centrado, con pista por delante (empieza al ${Math.round((car.top / height) * 100)} % del alto)`);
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
 await steerPilot(t, false);
 const client = await t.page.createCDPSession();
 if (wheel && throttle) {
  // Un pulgar en la dirección y otro en el gas, a la vez
  const steer = { x: (wheel.left + wheel.right) / 2, y: (wheel.top + wheel.bottom) / 2, id: 1 }, gas = { x: (throttle.left + throttle.right) / 2, y: (throttle.top + throttle.bottom) / 2, id: 2 };
  await client.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [steer] });
  await client.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [steer, gas] });
  await client.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ ...steer, x: steer.x + 60 }, gas] });
  await wait(300);
  const both = await t.evaluate(async () => ({ ...(await import("/src/worlds/cosmic/circuit/state.js")).race.touch }));
  await client.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  await wait(200);
  const none = await t.evaluate(async () => ({ ...(await import("/src/worlds/cosmic/circuit/state.js")).race.touch }));
  check(both.steer > 0.5 && both.throttle && none.steer === 0 && !none.throttle, `${tag}: los dos pulgares a la vez: dirección ${both.steer.toFixed(2)} con el gas pisado, y al soltar todo vuelve a cero`);
 }
 if (width === 640) {
  // Un móvil que no llega: con el procesador frenado baja de 30 fps y el dibujo cede un escalón en vez de ir a tirones
  await steerPilot(t, true);
  const before = await t.evaluate(() => window.__world.renderer.getPixelRatio());
  await client.send("Emulation.setCPUThrottlingRate", { rate: 20 });
  await wait(9000);
  const slow = await t.evaluate(() => ({ ratio: window.__world.renderer.getPixelRatio(), smooth: window.__world.sharp?.smooth }));
  await client.send("Emulation.setCPUThrottlingRate", { rate: 1 });
  await steerPilot(t, false);
  check(slow.ratio < before, `${tag}: si el móvil va justo la resolución cede (de ×${before} a ×${slow.ratio}${slow.smooth ? ", aún con suavizado" : ", ya sin suavizado"})`);
 }
 await t.page.tap(".circuit__top .cinema__button:last-child");
 await wait(500);
 const pause = await t.evaluate(() => { const r = document.querySelector(".circuit__pause")?.getBoundingClientRect(); return r ? { left: r.left, top: r.top, right: r.right, bottom: r.bottom } : null; });
 await shot(t, `pausa-${width}x${height}`);
 check(Boolean(pause) && pause.left >= 0 && pause.right <= width && pause.top >= 0 && pause.bottom <= height, `${tag}: «Pausa» abre su menú entero en pantalla`);
 await t.evaluate(async () => (await import("/src/worlds/cosmic/circuit/state.js")).race.exit());
 await wait(600);
 const back = await t.evaluate(() => ({ ratio: window.__world.renderer.getPixelRatio(), quick: Boolean(document.querySelector(".quick")), stick: Boolean(document.querySelector(".touch__stick")), sharp: window.__world.sharp }));
 check(back.ratio <= 1.25 && back.quick && back.stick && !back.sharp, `${tag}: al bajar del coche vuelve lo del porfolio y la resolución de siempre (×${back.ratio})`);
 await t.done();
}

if (!only || only === "aviso") {
 // Sacar el coche en vertical → aviso → girar → cuenta atrás → girar a vertical → pausa
 const tall = [412, 915], wide = [915, 412];
 const t = await open({ mobile: true, viewport: screen(...tall), query: "?world=cosmic", prepare });
 await board(t);
 await wait(900);
 let now = await state(t);
 await shot(t, "aviso-412x915");
 check(Boolean(now.notice) && now.notice.width >= tall[0] && now.notice.height >= tall[1] && now.words === CIRCUIT.rotate, `en vertical, al sacar el coche sale el aviso a pantalla completa: «${now.words}»`);
 check(now.leave === CIRCUIT.pause.leave && (await t.evaluate(() => { const r = document.querySelector(".circuit__rotate button").getBoundingClientRect(); return r.top > 0 && r.bottom < innerHeight && document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2)?.closest("button") === document.querySelector(".circuit__rotate button"); })), `el aviso lleva a la vista y encima de todo el botón «${now.leave}»`);
 const turning = await t.evaluate(() => getComputedStyle(document.querySelector(".circuit__phone")).animationName);
 check(turning === "circuit-turn", "con el icono del móvil girando");
 await wait(4500);
 now = await state(t);
 check(now.stage === "lights" && now.time === 0 && now.speed < 1 && now.paused, `pasados cinco segundos en vertical sigue sin darse la salida: coche quieto y crono a cero (${now.stage}, ${now.time.toFixed(2)} s)`);
 await t.page.setViewport(screen(...wide));
 await wait(500);
 now = await state(t);
 check(!now.notice && now.stage === "lights" && !now.paused && now.count === "3", `al girar se va el aviso y empieza la cuenta atrás desde ${now.count}`);
 await shot(t, "girado-915x412");
 await racing(t);
 await installPilot(t);
 await steerPilot(t, true);
 await wait(2500);
 const moving = (await state(t)).speed;
 await t.page.setViewport(screen(...tall));
 await wait(600);
 now = await state(t);
 const clock = now.time;
 await shot(t, "aviso-en-carrera-412x915");
 check(moving > 10 && now.paused && Boolean(now.notice) && now.stage === "racing", `a media carrera (${moving.toFixed(0)} km/h), girar a vertical pausa y vuelve el mismo aviso`);
 await wait(1500);
 check((await state(t)).time === clock, "y el crono no corre mientras tanto");
 await t.page.setViewport(screen(...wide));
 await wait(500);
 now = await state(t);
 check(!now.notice && now.paused && now.menu, "de vuelta en horizontal queda la pausa de la carrera, con su menú");
 await t.evaluate(async () => (await import("/src/worlds/cosmic/circuit/state.js")).race.resume());
 await wait(1200);
 now = await state(t);
 check(!now.paused && now.time > clock, "y al seguir, la carrera continúa");
 await steerPilot(t, false);
 await t.page.setViewport(screen(...tall));
 await wait(600);
 await t.page.tap(".circuit__rotate button");
 await wait(800);
 now = await state(t);
 const out = await t.evaluate(() => ({ quick: Boolean(document.querySelector(".quick")), hidden: window.__world.player.hidden }));
 check(!now.driving && now.stage === "off" && !now.notice && out.quick && !out.hidden, "«Salir del circuito» desde el aviso baja del coche y devuelve el porfolio en vertical");
 await t.done();
}

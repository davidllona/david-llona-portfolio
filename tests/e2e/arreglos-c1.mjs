import { open, check, wait } from "./common.mjs";

const VIEWS = {
 ancho: { viewport: { width: 1920, height: 800 } },
 movil: { mobile: true, viewport: { width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true } },
};
const only = process.argv[2];

const until = async (t, test, timeout = 40000) => {
 const from = Date.now();
 while (Date.now() - from < timeout) {
  if (await t.evaluate(test)) return true;
  await wait(200);
 }
 return false;
};

async function start(name, options = {}) {
 const view = VIEWS[name];
 const t = await open({ ...view, ...options });
 if (view.mobile) await t.page.tap(".overlay__enter");
 else await t.page.click(".overlay__enter");
 await t.page.waitForFunction(() => window.__world.rig.intro === 0, { timeout: 20000 });
 await wait(1200);
 return t;
}

const labelsOnScreen = (t) =>
 t.evaluate(() => {
  const w = window.__world, camera = w.camera;
  const found = [];
  w.space.sky.traverse((o) => {
   const size = o.geometry?.parameters;
   if (!o.isMesh || !size?.width || o.material.opacity < 0.5 || o.name.startsWith("foto de")) return;
   const corners = [[-0.5, -0.5], [0.5, 0.5]].map(([x, y]) => o.localToWorld(camera.position.clone().set(x * size.width, y * size.height, 0)).project(camera));
   found.push(corners.every((c) => Math.abs(c.x) <= 1 && Math.abs(c.y) <= 1));
  });
  return found;
 });

async function orbit(name) {
 const t = await start(name);
 await t.put(0, 5.6, { settle: 600 });
 await t.page.keyboard.press("KeyE");
 const seen = [];
 while (!(await t.evaluate(() => window.__world.ship.flight.phase === "orbit" && window.__world.rig.space === 1))) {
  seen.push(...(await labelsOnScreen(t)));
  await wait(120);
 }
 await wait(2600);
 seen.push(...(await labelsOnScreen(t)));
 check(seen.every(Boolean), `${name}: ninguna etiqueta de la órbita se ve cortada durante la subida (${seen.length} muestras)`);
 const buttons = await t.evaluate(() => [...document.querySelectorAll(".orbit-menu button")].map((b) => b.firstChild.textContent));
 const fits = await t.evaluate(() => [...document.querySelectorAll(".orbit-menu button")].every((b) => { const r = b.getBoundingClientRect(); return r.left >= 0 && r.right <= innerWidth && r.bottom <= innerHeight; }));
 check(buttons.includes("The Twisted Moon") && buttons.includes("The Cosmic Lab") && fits, `${name}: en órbita se ve el selector entero (${buttons.join(" · ")})`);
 const bodies = await t.evaluate(() => {
  const camera = window.__world.camera;
  const out = [];
  window.__world.space.sky.traverse((o) => o.name.startsWith("foto de") && out.push(o.getWorldPosition(camera.position.clone()).project(camera)));
  return out.map((p) => Math.abs(p.x) < 1 && Math.abs(p.y) < 1);
 });
 check(bodies.length === 2 && bodies.every(Boolean), `${name}: los dos planetas de destino están en pantalla`);
 await t.shot(`c1-${name}-orbita`);
 await t.evaluate(() => [...document.querySelectorAll(".orbit-menu button")].find((b) => b.firstChild.textContent === "The Cosmic Lab").click());
 check(await until(t, () => window.__world.voyage.phase !== "idle", 6000), `${name}: el botón del selector arranca el viaje`);
 check(await until(t, () => window.__world.world().id === "cosmic" && window.__world.ship.flight.phase === "orbit", 90000), `${name}: llega a la órbita de The Cosmic Lab`);
 await wait(3500);
 await t.shot(`c1-${name}-orbita-mundo3`);
 await t.done();
}

async function counters(name) {
 const legacy = { version: 1, gears: ["alquimista", "invernadero"], running: false, guided: true, lantern: true };
 const t = await start(name, {
  query: "?world=twisted",
  prepare: (page) => page.evaluateOnNewDocument((legacy) => sessionStorage.setItem("luna-reloj", JSON.stringify(legacy)), legacy),
 });
 const counter = () => t.text(".quick__gears b");
 check((await counter()) === "2/4", `${name}: los engranajes de sessionStorage se conservan (${await counter()})`);
 const stored = await t.evaluate(() => [JSON.parse(localStorage.getItem("luna-reloj"))?.gears.length, sessionStorage.getItem("luna-reloj")]);
 check(stored[0] === 2 && stored[1] === null, "y pasan a localStorage");
 const set = await t.evaluate(() => JSON.parse(localStorage.getItem("planeta-logros")).sets["cuatro-engranajes"]);
 check(set?.length === 2, `y el logro lleva la misma cuenta (${set?.length} de 4)`);
 await t.shot(`c1-${name}-contador-migrado`);
 await t.browser.close();

 const unlocked = { version: 1, unlocked: { "cuatro-engranajes": 1, "mente-inquieta": 1 }, counts: {}, sets: { "cuatro-engranajes": ["alquimista", "casa-arbol", "casita", "invernadero"], "mente-inquieta": ["dosia"] } };
 const keep = async (page) =>
  page.evaluateOnNewDocument((saved) => {
   if (sessionStorage.getItem("sembrado")) return;
   sessionStorage.setItem("sembrado", "1");
   localStorage.setItem("planeta-logros", JSON.stringify(saved));
  }, unlocked);
 const u = await start(name, { query: "?world=twisted", prepare: keep });
 const gears = await u.text(".quick__gears b");
 check(gears === "4/4", `${name}: con el logro «Cuatro engranajes» conseguido, el contador dice ${gears}`);
 await u.shot(`c1-${name}-contador-logro`);
 await u.evaluate(() => document.querySelector(".quick__trophy").click());
 await wait(400);
 await u.evaluate(() => [...document.querySelectorAll(".achievements__reset button")].find((b) => /Reiniciar/.test(b.textContent)).click());
 await Promise.all([u.page.waitForNavigation({ waitUntil: "load" }), u.evaluate(() => [...document.querySelectorAll(".achievements__reset button")].find((b) => /^Sí,/.test(b.textContent.trim())).click())]);
 await u.page.waitForFunction(() => !document.querySelector("#loader"), { timeout: 90000 });
 await u.page.evaluate(() => document.querySelector(".overlay__enter").click());
 await u.page.waitForFunction(() => window.__world.rig.intro === 0, { timeout: 20000 });
 check((await u.text(".quick__gears b")) === "0/4", `${name}: al reiniciar los logros el contador vuelve a 0/4`);
 await u.done();
}

async function pointer(name) {
 const t = await start(name);
 await t.put(-5.2, 0.3, { settle: 900 });
 await t.evaluate(() => window.__world.section("Proyectos"));
 await wait(300);
 const sides = name === "movil" ? [-12.2, 0.3] : [-5.2, 7.2];
 await t.evaluate(([x, z]) => window.__world.woody.position.set(x, window.__world.world().height(x, z), z), sides);
 await wait(500);
 const state = await t.evaluate(() => {
  const marker = document.querySelector(".woody-pointer");
  const r = marker.querySelector(".woody-pointer__paw").getBoundingClientRect();
  return { on: marker.classList.contains("woody-pointer--on"), box: [r.left, r.top, r.right, r.bottom].map(Math.round), guiding: window.__world.woodyBrain.mode };
 });
 const inside = state.box[0] >= 0 && state.box[1] >= 0 && state.box[2] <= VIEWS[name].viewport.width && state.box[3] <= VIEWS[name].viewport.height;
 check(state.guiding === "guide" && state.on && inside, `${name}: con Woody fuera de cuadro sale el indicador en el borde (${state.box.join(", ")})`);
 await t.shot(`c1-${name}-indicador`);
 await t.evaluate(() => window.__world.woody.position.set(-3.6, 0, 0.3));
 await wait(500);
 check(!(await t.evaluate(() => document.querySelector(".woody-pointer").classList.contains("woody-pointer--on"))), `${name}: con Woody en cuadro el indicador se esconde`);
 await t.done();
}

async function menu(name) {
 const t = await start(name);
 const label = await t.text(".woody-menu__button");
 check(/Ir a…/.test(label), `${name}: el botón dice «${label.trim()}»`);
 await t.shot(`c1-${name}-boton`);
 await t.evaluate(() => document.querySelector(".woody-menu__button").click());
 await wait(400);
 await t.shot(`c1-${name}-menu`);
 await t.evaluate(() => [...document.querySelectorAll(".woody-menu__list button")].find((b) => b.textContent === "Ver el CV").click());
 await wait(1400);
 const card = await t.evaluate(() => ({ title: document.querySelector(".modal__title")?.textContent, href: document.querySelector(".modal__link")?.getAttribute("href") }));
 check(/CV/.test(card.title ?? "") && card.href === "/cv/CV_David_Llona_ES.pdf", `${name}: «Ver el CV» abre la carta del CV (${card.title})`);
 await t.shot(`c1-${name}-cv`);
 await t.done();
}

for (const name of Object.keys(VIEWS)) {
 if (!only || only === "orbita") await orbit(name);
 if (!only || only === "contadores") await counters(name);
 if (!only || only === "indicador") await pointer(name);
 if (!only || only === "menu") await menu(name);
}

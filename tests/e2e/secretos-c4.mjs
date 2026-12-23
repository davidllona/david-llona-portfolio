import { BASE, open, check, wait } from "./common.mjs";
import { BASKET, GARDEN, WIND_CHIME } from "../../src/worlds/living/layout.js";
import { BELL, PUMPKINS, RECORD_PLAYER, STOP_PROPS, TELESCOPE } from "../../src/worlds/twisted/layout.js";
import { ACHIEVEMENTS } from "../../src/achievements/list.js";

const VIEWS = {
 ancho: { viewport: { width: 1920, height: 800 } },
 movil: { mobile: true, viewport: { width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true } },
};
const [name = "ancho", only] = process.argv.slice(2);
const view = VIEWS[name];
const shot = (t, what) => t.shot(`c4-${name}-${what}`);

async function start(query = "", keep = false) {
 const t = await open({ ...view, query, prepare: keep ? (page) => page.evaluateOnNewDocument(() => sessionStorage.setItem("e2e-conservar", "1")) : undefined });
 if (view.mobile) await t.page.tap(".overlay__enter");
 else await t.page.click(".overlay__enter");
 await t.page.waitForFunction(() => window.__world.rig.intro === 0, { timeout: 20000 });
 await wait(1500);
 return t;
}
const use = async (t) => {
 if (!view.mobile) return t.page.keyboard.press("KeyE");
 await t.page.waitForSelector(".touch__action", { timeout: 4000 }).catch(() => {});
 const at = await t.center(".touch__action");
 if (at) await t.page.touchscreen.tap(...at);
};
const unlocked = (t, id) => t.evaluate((id) => Boolean(JSON.parse(localStorage.getItem("planeta-logros") ?? "{}").unlocked?.[id]), id);
const until = async (t, test, timeout = 30000) => {
 const from = Date.now();
 while (Date.now() - from < timeout) {
  if (await t.evaluate(test)) return true;
  await wait(250);
 }
 return false;
};

async function panel() {
 const t = await start();
 await t.evaluate(() => document.querySelector(".quick__trophy").click());
 await wait(600);
 const list = await t.evaluate(() => [...document.querySelectorAll(".achievement")].map((li) => ({ name: li.querySelector(".achievement__name").textContent, state: li.querySelector(".achievement__state").textContent })));
 // Los guiños no salen en el panel hasta encontrarlos
 const shown = ACHIEVEMENTS.filter((one) => !one.wink), secrets = shown.filter((one) => one.secret).length;
 check(list.length === shown.length && !list.some((one) => /Próximamente/.test(one.state)), `panel: ${list.length} logros, ninguno «Próximamente»`);
 check(list.filter((one) => one.name === "???").length === secrets, `panel: los ${secrets} secretos salen como «???» con su pista`);
 await shot(t, "panel");
 await t.done();
}

async function basket() {
 const t = await start();
 const grab = async () => {
  await t.evaluate(() => window.__world.court.home());
  await t.put(BASKET.ballStand.x + 0.9, BASKET.ballStand.z + 0.6, { withWoody: false, settle: 350 });
  await use(t);
  await wait(400);
 };
 const spot = () => t.put(BASKET.hoop.x - 0.62 - 4.6, BASKET.hoop.z, { withWoody: false, settle: 400 });
 await t.evaluate(() => { const c = window.__world.court; c.blocker.active = c.marker.active = false; });
 for (let i = 0; i < 5; i++) {
  await grab();
  await spot();
  await t.evaluate(() => window.__world.court.shoot(0));
  await wait(2600);
 }
 check(await unlocked(t, "mano-caliente"), "Mano caliente: cinco canastas seguidas dan el logro");
 await shot(t, "mano-caliente");
 await grab();
 await spot();
 await t.evaluate(() => {
  const w = window.__world, c = w.court;
  c.marker.x = w.player.position.x + 1.1;
  c.marker.z = w.player.position.z;
  c.shoot(0);
 });
 await wait(900);
 await shot(t, "contra-todo-pronostico");
 await wait(2000);
 check(await unlocked(t, "contra-todo-pronostico"), "Contra todo pronóstico: canasta con el defensor encima");
 await t.done();
}

async function garden() {
 const t = await start();
 const [ax, az] = GARDEN.bridge.from, [bx, bz] = GARDEN.bridge.to;
 await t.put((ax + bx) / 2, (az + bz) / 2, { withWoody: false, settle: 300 });
 await t.evaluate(([x, z]) => window.__world.woody.position.set(x, window.__world.world().height(x, z), z - 1.2), [ax, az]);
 await wait(10500);
 const koi = await t.evaluate(() => window.__world.goldenKoi);
 check(koi.shown > 0 && (await unlocked(t, "paciencia-de-estanque")), `El koi dorado: tras 10 s quieto en el puente asoma (${koi.shown.toFixed(2)})`);
 await t.evaluate((mobile) => { const koi = window.__world.goldenKoi; Object.assign(window.__world.rig, { focus: { x: koi.x, y: 0.3, z: koi.z }, distance: mobile ? 0.55 : 0.4, tilt: 0.5 }); }, Boolean(view.mobile));
 await wait(1200);
 await shot(t, "koi-dorado");
 await t.evaluate(() => Object.assign(window.__world.rig, { focus: null, distance: 1, tilt: 0 }));
 await t.put(WIND_CHIME.x, WIND_CHIME.z + 1.6, { settle: 800 });
 for (let i = 0; i < 3; i++) {
  await use(t);
  await wait(500);
 }
 await wait(600);
 check(await unlocked(t, "viento-a-favor"), "El carillón: tres toques seguidos tocan la canción");
 await shot(t, "carillon");
 await t.done();
}

async function siesta() {
 const t = await start();
 await t.evaluate(() => window.__world.bench.sit());
 await wait(2500);
 await t.evaluate(() => (window.__world.bench.state.idle = 59));
 await wait(5500);
 const night = await t.evaluate(() => document.documentElement.dataset.momento);
 check(night === "night" && (await unlocked(t, "siesta-en-la-meseta")), `Siesta en la meseta: al minuto sentado se hace de noche (${night})`);
 await shot(t, "siesta");
 if (view.mobile) {
  const at = await t.center(".touch__zone");
  await t.page.touchscreen.touchStart(at[0], at[1] + 40);
  await t.page.touchscreen.touchMove(at[0], at[1] - 40);
  await wait(600);
  await t.page.touchscreen.touchEnd();
 } else await t.hold("KeyW", 500);
 await wait(3000);
 const back = await t.evaluate(() => document.documentElement.dataset.momento);
 check(back === "day", `y al moverse vuelve la hora real (${back})`);
 await t.done();
}

async function moon() {
 const t = await start("?world=twisted");
 const prank = PUMPKINS.reduce((best, one) => (Math.hypot(one.x - 11.1, one.z + 5.6) < Math.hypot(best.x - 11.1, best.z + 5.6) ? one : best));
 await t.put(prank.x + 1.2, prank.z + 0.6, { settle: 900 });
 await shot(t, "calabaza-antes");
 await use(t);
 await wait(500);
 await shot(t, "calabaza-vuelta");
 await wait(800);
 check(await unlocked(t, "truco-o-trato"), "La calabaza que ríe: se da la vuelta con la acción");
 await t.put(RECORD_PLAYER.x - 0.3, RECORD_PLAYER.z - 1.1, { settle: 1500 });
 await use(t);
 await wait(2500);
 const record = await t.evaluate(() => ({ wag: window.__world.woody?.wag }));
 check(await unlocked(t, "melomano"), "Melómano: el tocadiscos suena");
 await shot(t, "tocadiscos");
 await use(t);
 await t.evaluate(() => {
  const q = window.__world.quest;
  ["alquimista", "casita", "invernadero"].forEach((id) => q.collect(id));
  q.start();
 });
 await t.put(STOP_PROPS.spyglass.x + 0.25, STOP_PROPS.spyglass.z + 1.3, { withWoody: false, settle: 900 });
 await use(t);
 await t.page.waitForSelector(".sky-guide", { timeout: 5000 }).catch(() => {});
 await wait(2200);
 const stars = await t.evaluate(() => window.__world.canisMajor.points.map((p) => [p.x, p.y, p.z]));
 for (const star of stars) {
  const at = await t.screen(...star);
  if (view.mobile) await t.page.touchscreen.tap(...at);
  else await t.page.mouse.click(...at);
  await wait(400);
 }
 await wait(500);
 check(await unlocked(t, "mitologo"), "Mitólogo: con el catalejo de la torre, las estrellas unidas en orden dibujan el Can Mayor");
 await shot(t, "can-mayor");
 const closed = await until(t, () => !document.querySelector(".sky-guide") && window.__world.rig.focus === null, 8000);
 check(closed, "el cielo se cierra solo y la cámara vuelve al jugador");
 await t.put(TELESCOPE.x + 1.2, TELESCOPE.z + 1.2, { settle: 900 });
 await use(t);
 const card = await until(t, () => Boolean(document.querySelector(".modal__card")), 8000);
 check(card, "el observatorio enseña el planeta y abre su carta, con su viaje");
 await t.page.keyboard.press("Escape");
 await wait(700);
 await t.put(BELL.x + 1.5, BELL.z + 5, { withWoody: false, settle: 300 });
 const struck = await until(t, () => window.__world.midnight.phase === "striking", 75000);
 await wait(4500);
 check(struck && (await unlocked(t, "medianoche-magica")), "Medianoche mágica: quieto junto a la torre, el reloj da las doce");
 await shot(t, "medianoche");
 console.log(`     (Woody mueve la cola con el disco: ${record.wag})`);
 await t.done();
}

async function worlds() {
 const t = await start();
 await t.evaluate(() => sessionStorage.setItem("e2e-conservar", "1"));
 for (const world of ["", "world=twisted&", "world=cosmic&"]) {
  if (world) {
   await t.page.goto(`${BASE}?${world}hora=12:00&temporada=ninguna`, { waitUntil: "load" });
   await t.page.waitForFunction(() => !document.querySelector("#loader"), { timeout: 90000 });
   await t.page.waitForFunction(() => { const enter = document.querySelector(".overlay__enter"); return enter && !enter.disabled; }, { timeout: 90000 });
   if (view.mobile) await t.page.tap(".overlay__enter");
   else await t.page.click(".overlay__enter");
   await t.page.waitForFunction(() => window.__world.rig.intro === 0, { timeout: 20000 });
   await wait(1500);
  }
  // En The Cosmic Lab se aparece a 6 m de la nave, dentro de su radio, y subir a ella gana a acariciar a Woody
  if (world.includes("cosmic")) {
   const exit = await t.evaluate(() => window.__world.player.position.toArray());
   await t.put(exit[0] - 2.5, exit[2], { withWoody: false, settle: 400 });
  }
  await t.evaluate(() => { const w = window.__world; w.woody.position.set(w.player.position.x + 1.2, w.player.position.y, w.player.position.z); });
  await wait(800);
  await use(t);
  await wait(2500);
 }
 check(await unlocked(t, "explorador-galactico"), "Explorador galáctico: pisar los tres mundos");
 check(await unlocked(t, "companeros-de-aventura"), "Compañeros de aventura: acariciar a Woody en los tres mundos");
 // La prueba acaba en The Cosmic Lab: se sube a la nave junto a la salida de su plataforma
 const spawn = await t.evaluate(() => window.__world.world().spawn);
 // La nave solo se ofrece cuando se ve, y en vertical desde la salida queda en el borde: dos pasos hacia ella
 await t.put(spawn.x + 2, spawn.z, { withWoody: false, settle: 600 });
 if (view.mobile) await until(t, () => document.querySelector(".touch__action")?.textContent.includes("nave"), 6000);
 await use(t);
 await until(t, () => window.__world.ship.flight.phase === "orbit" && window.__world.rig.space === 1, 25000);
 await wait(1100);
 await shot(t, "orbita-brillo");
 await wait(2600);
 if (view.mobile) await t.evaluate(() => document.querySelector(".orbit-menu__land").click());
 else await use(t);
 const frames = [];
 await until(t, () => window.__world.woody && window.__world.ship.flight.phase === "idle", 20000);
 for (let i = 0; i < 4; i++) {
  frames.push(await t.evaluate(() => ({ lead: window.__world.woody.leadOut ?? 0, hidden: window.__world.player.hidden })));
  await shot(t, `woody-sale-${i + 1}`);
  await wait(320);
 }
 check(frames.some((f) => f.hidden && f.lead > 0), `al aterrizar, Woody sale el primero (${frames.map((f) => `${f.lead.toFixed(2)}${f.hidden ? "·oculto" : ""}`).join(" ")})`);
 await t.done();
}

const PARTS = { panel, basket, garden, siesta, moon, worlds };
for (const [part, run] of Object.entries(PARTS)) if (!only || only === part) await run();

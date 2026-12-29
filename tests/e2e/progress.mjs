import { open, check, wait } from "./common.mjs";
import { ACHIEVEMENTS } from "../../src/achievements/list.js";

const TOTAL = ACHIEVEMENTS.length;
// Los guiños no salen en la vitrina hasta encontrarlos
const SHOWN = ACHIEVEMENTS.filter((one) => !one.wink);
const SECRETS = SHOWN.filter((one) => one.secret).length;

const t = await open();
const { page } = t;
const sounds = () => t.evaluate(() => ({ ...window.__world.audio.played }));
const saved = () => t.evaluate(() => JSON.parse(localStorage.getItem("planeta-logros") ?? "{}"));
const has = async (id) => Boolean((await saved()).unlocked?.[id]);
const counter = () => t.text(".quick__trophy span");
const { living, cabinFront } = await import("../../src/worlds/living/layout.js");
const { PROJECT_CABINS, BASKET, PAD } = await import("../../src/worlds/living/layout.js");

check((await t.evaluate(() => window.__world.audio.state())) === "sin crear", "antes del primer gesto no hay contexto de audio");
await t.enter();
check((await t.evaluate(() => window.__world.audio.state())) === "running", "al entrar, el audio arranca");
check((await counter()) === `0/${TOTAL}` && !(await has("primeros-pasos")), `se empieza con 0/${TOTAL}`);

await t.hold("KeyS", 1200);
check(await has("primeros-pasos"), "andar desbloquea «Primeros pasos»");
check(/Primeros pasos/.test((await t.achievement()) ?? "") && !(await page.$(".achievement-toast")), `sale el aviso, como tarjeta 3D: "${await t.achievement()}"`);
let played = await sounds();
check(played["step-path"] > 0 && played.achievement === 1, `suenan los pasos (camino: ${played["step-path"]}) y el logro`);
await t.put(-24, 12, { settle: 300 });
await t.hold("KeyA", 900);
await page.keyboard.press("Space");
await wait(1300);
played = await sounds();
check(played["step-grass"] > 0 && played.jump > 0 && played.land > 0, `hierba (${played["step-grass"]}), salto y caída suenan`);
await t.put(23, 0.2, { settle: 300 });
await t.hold("KeyD", 700);
check((await sounds())["step-wood"] > 0, "en el puente los pasos suenan a madera");

for (const [i, area] of living.areas.entries()) {
 await t.put(area.x, area.z, { withWoody: false, settle: 600 });
 if (i === 4) check(!(await has("explorador")) && (await saved()).sets.explorador.length === 5, "con 5 zonas de 6, «Explorador» sigue sin conseguir");
}
check(await has("explorador"), "con las seis zonas, «Explorador»");

await t.put(cabinFront(PROJECT_CABINS[1]).x, cabinFront(PROJECT_CABINS[1]).z, { withWoody: false, settle: 500 });
check(!(await has("primer-contacto")), "estar delante de la cabaña no da «Primer contacto»");
await page.keyboard.press("KeyE");
await wait(400);
check((await has("primer-contacto")) && (await sounds())["ui-open"] > 0, "abrir la ficha sí, y suena la interfaz");
await page.keyboard.press("Escape");
await wait(300);

for (let i = 0; i < 3; i++) {
 await t.put(-6, 8, { settle: 700 });
 if (await t.speech()) {
  await page.keyboard.press("KeyE");
  await wait(300);
 }
 const hint = await t.hint();
 await page.keyboard.press("KeyE");
 await wait(3800);
 if (process.env.E2E_DEBUG) console.log("caricia", i, hint, JSON.stringify((await saved()).counts));
 if (i === 1) check(!(await has("mejor-amigo")) && (await saved()).counts["mejor-amigo"] === 2, "dos caricias: 2 de 3");
}
check((await has("mejor-amigo")) && (await sounds()).pet === 3, "tres caricias: «Mejor amigo»");

await t.put(BASKET.ballStand.x + 0.9, BASKET.ballStand.z + 0.6, { withWoody: false, settle: 500 });
let score = 0;
await t.evaluate(() => { const c = window.__world.court; c.blocker.active = c.marker.active = false; });
for (let tries = 0; tries < 12 && !score; tries++) {
 await page.keyboard.press("KeyE");
 await wait(350);
 await t.put(BASKET.hoop.x - 3.2, BASKET.hoop.z, { withWoody: false, settle: 250 });
 check(tries > 0 || !(await has("primer-enceste")), "con el balón en la mano aún no hay logro");
 await page.keyboard.down("KeyE");
 await t.evaluate(() => new Promise((resolve) => {
  const started = performance.now();
  const look = () => {
   const b = window.__world.ball;
   if ((b.shot?.stage === "air" && b.timing >= -0.1) || performance.now() - started > 3000) resolve();
   else requestAnimationFrame(look);
  };
  look();
 }));
 await page.keyboard.up("KeyE");
 await wait(2600);
 score = await t.evaluate(() => window.__world.game.score);
 if (!score) {
  const ball = await t.evaluate(() => ({ x: window.__world.ball.position.x, z: window.__world.ball.position.z }));
  await t.put(ball.x + 0.7, ball.z + 0.4, { withWoody: false, settle: 250 });
 }
}
played = await sounds();
check(score === 1 && (await has("primer-enceste")) && played["ball-net"] === 1, `canasta real: «Primer enceste» y suena la red (botes: ${played["ball-floor"] ?? 0}, aro: ${played["ball-rim"] ?? 0})`);
check(played["ball-throw"] > 0 && played["ball-grab"] > 0, "coger y tirar el balón suenan");

await t.put(PAD.x, PAD.z + PAD.padRadius + 1.2, { withWoody: false, settle: 500 });
await page.keyboard.press("KeyE");
await wait(1200);
check((await has("viajero-espacial")) && (await sounds())["rocket-launch"] === 1, "despegar da «Viajero espacial» y ruge el cohete");

// Entre caricia y caricia Woody puede apoyarse o dar un lametón, que también tienen su logro
const won = Object.keys((await saved()).unlocked);
const due = ["primeros-pasos", "explorador", "primer-contacto", "primera-caricia", "mejor-amigo", "primer-enceste", "viajero-espacial"];
check((await counter()) === `${won.length}/${TOTAL}` && due.every((id) => won.includes(id)) && won.every((id) => due.includes(id) || ["punto-de-apoyo", "beso-de-perro"].includes(id)), `contador del menú: ${await counter()}`);
await page.click(".quick__trophy");
await wait(400);
const panel = await t.evaluate(() => ({
 total: document.querySelectorAll(".achievement").length,
 done: document.querySelectorAll(".achievement--unlocked").length,
 badges: document.querySelectorAll(".achievement svg.badge").length,
 distinct: new Set([...document.querySelectorAll(".achievement svg.badge g")].map((g) => g.innerHTML)).size,
 soon: [...document.querySelectorAll(".achievement__state")].filter((p) => p.textContent === "Próximamente").length,
 secret: [...document.querySelectorAll(".achievement__name")].filter((h) => h.textContent === "???").length,
}));
check(panel.total === SHOWN.length && panel.done === won.length && panel.soon === 0 && panel.secret === SECRETS, `vitrina: ${panel.total} logros, ${panel.done} conseguidos, ninguno «próximamente» y ${panel.secret} secretos como «???»`);
check(panel.badges === SHOWN.length && panel.distinct === SHOWN.length - SECRETS + 1, `cada logro tiene su propia insignia y los secretos, un «?» (${panel.distinct} dibujos distintos)`);
await t.shot("logros");
await page.keyboard.press("Escape");
await wait(300);

await t.evaluate(() => sessionStorage.setItem("e2e-conservar", "1"));
await page.reload({ waitUntil: "load" });
await page.waitForFunction(() => !document.querySelector("#loader") && !document.querySelector(".overlay__enter")?.disabled, { timeout: 40000 });
await wait(400);
await t.enter();
await t.hold("KeyS", 900);
check((await counter()) === `${won.length}/${TOTAL}` && !(await t.achievement()), `tras recargar: ${won.length}/${TOTAL} guardados y ningún aviso repetido`);

await page.keyboard.press("KeyM");
await wait(200);
const muted = await t.evaluate(() => [document.querySelector(".sound-toggle").getAttribute("aria-pressed"), JSON.parse(localStorage.getItem("planeta-audio")).muted]);
check(muted[0] === "false" && muted[1] === true, "M silencia y lo recuerda");
await page.click(".quick__trophy");
await wait(300);
await t.evaluate(() => [...document.querySelectorAll(".achievements__reset button")].find((b) => b.textContent === "Reiniciar progreso").click());
await wait(150);
check((await has("explorador")) === true, "reiniciar pide confirmación antes de borrar");
await t.evaluate(() => localStorage.setItem("woody-dicho", JSON.stringify(["bienvenida"])));
await Promise.all([page.waitForNavigation({ waitUntil: "load" }), t.evaluate(() => [...document.querySelectorAll(".achievements__reset button")].find((b) => b.textContent === "Sí, empezar de cero").click())]);
await page.waitForFunction(() => !document.querySelector("#loader") && !document.querySelector(".overlay__enter")?.disabled, { timeout: 40000 });
const left = await t.evaluate(() => ({ progress: localStorage.getItem("planeta-logros"), said: localStorage.getItem("woody-dicho"), muted: JSON.parse(localStorage.getItem("planeta-audio")).muted }));
await t.enter();
check(!left.progress && !left.said && left.muted === true && (await counter()) === `0/${TOTAL}`, `confirmado: se recarga y empieza de cero (0/${TOTAL}, Woody vuelve a saludar), pero el sonido sigue como estaba`);
await t.done();

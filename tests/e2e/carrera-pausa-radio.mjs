// La carrera del circuito por dentro: Esc abre la pausa de la carrera (no la del porfolio) y para el cronómetro; Seguir, Reiniciar y Salir del circuito;
// la radio suena al subir, la Q cambia de emisora y acaba apagándola; los rivales grabados salen con su nombre; la cámara no se aleja a toda velocidad.
// node tests/e2e/carrera-pausa-radio.mjs [movil] [carpeta/]
import { check, open, wait } from "./common.mjs";
import { installPilot, placeCar, steerPilot } from "./piloto.mjs";
import { PIT_GATE } from "../../src/worlds/cosmic/layout.js";
import { sampleAt } from "../../src/worlds/cosmic/circuit/track.js";

// Lo que deja la cámara detrás del coche (CHASE en chase.js: brazo y holgura)
const ARM = 3.9 + 0.35;
const mobile = process.argv.includes("movil");
const folder = process.argv.slice(2).find((one) => one.includes("/"));
const prepare = (page) => page.evaluateOnNewDocument(() => localStorage.setItem("planeta-logros", JSON.stringify({ version: 1, unlocked: { "primeros-pasos": 1 }, counts: {}, sets: {} })));
const t = await open({ mobile, query: "?world=cosmic", prepare });
if (mobile) await t.page.tap(".overlay__enter").catch(() => {});
await t.enter().catch(() => {});
const shot = (name) => folder && t.page.screenshot({ path: `${folder}${name}${mobile ? "-movil" : ""}.jpg`, type: "jpeg", quality: 84 });
const race = () => t.evaluate(async () => {
 const { race } = await import("/src/worlds/cosmic/circuit/state.js");
 return { driving: race.driving, paused: race.paused, stage: race.hud.stage, time: race.hud.time, clock: race.clock };
});
const tap = async (selector) => {
 if (mobile) {
  const at = await t.center(selector);
  if (at) await t.page.touchscreen.tap(...at);
 } else await t.page.click(selector);
 await wait(400);
};
const startOverlay = () => t.evaluate(() => Boolean(document.querySelector(".overlay:not(.overlay--hidden)")));
await installPilot(t);
await t.put(PIT_GATE.x, PIT_GATE.z, { settle: 1200 });
await t.page.waitForFunction(async () => Boolean((await import("/src/worlds/cosmic/circuit/state.js")).race.enter), { timeout: 30000 });
await t.evaluate(async () => (await import("/src/worlds/cosmic/circuit/state.js")).race.enter());
await t.page.waitForFunction(() => document.querySelector(".circuit__radio b"), { timeout: 15000 }).catch(() => {});
const station = () => t.evaluate(() => ({ name: document.querySelector(".circuit__radio b")?.textContent ?? null, off: Boolean(document.querySelector(".circuit__radio.is-off")) }));
check((await station()).name === "Bahía Rosa 99.1", `al subir suena la radio: «${(await station()).name}»`);
await wait(2500);
const heard = await t.evaluate(() => window.__radio?.playing?.meter?.() ?? 0);
check(heard > 0.001, `la canción se oye (${heard.toFixed(4)})`);
const music = await t.evaluate(() => window.__world.audio.extraLoops()["musica-1"]?.set ?? 0);
check(music < 0.02, `la música del mundo se aparta mientras suena la radio (${music})`);

if (mobile) await tap(".circuit__dial");
else await t.page.keyboard.press("KeyQ");
await wait(600);
check((await station()).name === "Neón 88.4", `cambiar de emisora: «${(await station()).name}»`);
for (let i = 0; i < 3; i++) mobile ? await tap(".circuit__dial") : (await t.page.keyboard.press("KeyQ"), await wait(300));
check((await station()).off, "tras la última emisora, la radio se apaga");
mobile ? await tap(".circuit__dial") : await t.page.keyboard.press("KeyQ");
await wait(400);
check((await station()).name === "Bahía Rosa 99.1", "y vuelve a la primera");

await t.page.waitForFunction(async () => (await import("/src/worlds/cosmic/circuit/state.js")).race.hud.stage === "racing", { timeout: 10000 });
await steerPilot(t, true);
await wait(3000);
const rivals = await t.evaluate(() => window.__world.rivals.map((one) => ({ name: one.name, visible: one.visible })));
check(rivals.some((one) => one.name === "rival Alien" && one.visible), `sale el rival del alien: ${JSON.stringify(rivals)}`);
await shot("carrera-rivales");

const before = await race();
if (mobile) await tap(".circuit__top .cinema__button:last-child");
else {
 // Una pulsación larga: la tecla se repite y ninguna repetición debe llegar a la pausa del porfolio
 await t.page.keyboard.down("Escape");
 for (let i = 0; i < 4; i++) await t.page.keyboard.down("Escape");
 await t.page.keyboard.up("Escape");
}
await wait(1200);
const paused = await race();
check(paused.paused && paused.driving, "Esc abre la pausa de la carrera");
check(!(await startOverlay()), "y no la pausa general del porfolio");
check(Boolean(await t.page.$(".circuit__pause")), "con el menú Seguir, Reiniciar y Salir del circuito");
const labels = await t.evaluate(() => [...document.querySelectorAll(".circuit__pause button")].map((one) => one.textContent.replace("Esc", "").trim()));
check(JSON.stringify(labels) === JSON.stringify(["Seguir", "Reiniciar", "Salir del circuito"]), `botones: ${labels.join(", ")}`);
await shot("pausa");
await wait(1500);
const still = await race();
check(Math.abs(still.time - paused.time) < 0.02 && paused.time > before.time - 0.1, `el cronómetro se para (${paused.time.toFixed(2)} → ${still.time.toFixed(2)})`);

if (mobile) await tap(".circuit__pause button");
else await t.page.keyboard.press("Escape");
await wait(1200);
const resumed = await race();
check(!resumed.paused && resumed.time > still.time + 0.5, `Seguir reanuda la carrera (${resumed.time.toFixed(2)} s)`);

// A toda velocidad la cámara no se queda atrás
const one = sampleAt(170);
await placeCar(t, { x: one.x, z: one.z, heading: one.heading, speed: 40 });
// Solo cuentan los momentos sin sacudida: un golpe contra el muro aparta la cámara a propósito.
// Se mide contra el coche que se pinta, no contra el paso de física siguiente, que a esta velocidad va casi un metro por delante
const samples = [];
for (let i = 0; i < 14; i++) {
 await wait(120);
 samples.push(await t.evaluate(async () => {
  const c = window.__world.camera.position, { race } = await import("/src/worlds/cosmic/circuit/state.js");
  const drawn = race.car.matrixWorld.elements;
  return { gap: Math.hypot(c.x - drawn[12], c.z - drawn[14]), speed: race.hud.speed, shake: window.__world.rig.shake };
 }));
}
const calm = samples.filter((one) => one.shake < 0.05);
const farthest = Math.max(...calm.map((one) => one.gap)), speed = Math.max(...calm.map((one) => one.speed));
check(calm.length > 3 && farthest < ARM + 0.3, `hasta ${speed.toFixed(0)} km/h la cámara va a ${farthest.toFixed(2)} m del coche como mucho`);
await shot("rapido");
await steerPilot(t, false);

mobile ? await tap(".circuit__top .cinema__button:last-child") : await t.page.keyboard.press("Escape");
await wait(500);
await tap(".circuit__pause button:nth-child(3)");
await wait(800);
const restarted = await race();
check(restarted.stage === "lights" && !restarted.paused, "Reiniciar vuelve al semáforo");

mobile ? await tap(".circuit__top .cinema__button:last-child") : await t.page.keyboard.press("Escape");
await wait(500);
await tap(".circuit__pause .cinema__button--leave");
await wait(1200);
const left = await race();
check(!left.driving && !(await startOverlay()), "Salir del circuito deja al astronauta fuera, sin pausa del porfolio");
check((await t.evaluate(() => window.__radio.now)) === null, "la radio se apaga al bajar");
await t.done();

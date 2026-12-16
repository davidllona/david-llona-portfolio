// El circuito del mundo 3: Rapier solo llega cerca del garaje; se entra con la E, semáforo, una vuelta entera con un piloto que sigue la línea media,
// derrape, un cono que sale despedido, vuelco y vuelta a la pista, R a mano y Esc para salir. Con «movil», el volante y los pedales táctiles
// node tests/e2e/circuito.mjs [movil] [carpeta/]
import { check, open, wait } from "./common.mjs";
import { GARAGE_DOOR } from "../../src/worlds/cosmic/layout.js";
import { CONES, across, nearest, sampleAt } from "../../src/worlds/cosmic/circuit/track.js";

const mobile = process.argv.includes("movil");
const folder = process.argv.slice(2).find((one) => one.includes("/"));
// Sin el aviso de «Primeros pasos», que taparía el marcador
const prepare = (page) => page.evaluateOnNewDocument(() => localStorage.setItem("planeta-logros", JSON.stringify({ version: 1, unlocked: { "primeros-pasos": 1 }, counts: {}, sets: {} })));
const t = await open({ mobile, query: "?world=cosmic", prepare });
if (mobile) await t.page.tap(".overlay__enter").catch(() => {});
await t.enter().catch(() => {});
setTimeout(() => {
 console.log("atascado");
 process.exit(2);
}, 300000);
const shot = (name) => folder && t.page.screenshot({ path: `${folder}${name}${mobile ? "-movil" : ""}.jpg`, type: "jpeg", quality: 84 });
const rapier = () => t.evaluate(() => performance.getEntriesByType("resource").some((one) => /rapier/i.test(one.name)));
const hud = () => t.evaluate(async () => (await import("/src/worlds/cosmic/circuit/state.js")).race.hud);
const car = () =>
 t.evaluate(() => {
  const { sim } = window.__world.circuit, body = sim.car.body, at = body.translation(), q = body.rotation();
  return { x: at.x, y: at.y, z: at.z, up: 1 - 2 * (q.x * q.x + q.z * q.z), slip: sim.state.slip, speed: sim.state.speed };
 });
const fps = () => t.evaluate(() => new Promise((resolve) => {
 let frames = 0;
 const start = performance.now();
 const tick = () => (++frames, performance.now() - start < 3000 ? requestAnimationFrame(tick) : resolve(Math.round((frames / (performance.now() - start)) * 1000)));
 requestAnimationFrame(tick);
}));
// Deja el coche en un punto y rumbo, parado
const place = (spot) => t.evaluate((spot) => {
 const { sim, run } = window.__world.circuit;
 sim.place(spot);
 const at = sim.car.body.translation();
 run.pose.from.set(at.x, at.y, at.z);
 run.pose.to.copy(run.pose.from);
 run.eye = null;
}, spot);

// El piloto de pruebas sigue la línea media, frena antes de las curvas cerradas y escribe en los mandos táctiles, que son analógicos
await t.evaluate(async () => {
 const T = await import("/src/worlds/cosmic/circuit/track.js");
 const { race } = await import("/src/worlds/cosmic/circuit/state.js");
 const { events } = await import("/src/experience/state.js");
 const pilot = { on: false, grip: 11, laps: [] };
 events.addEventListener("circuit", (event) => event.detail?.type === "lap" && pilot.laps.push(event.detail.time));
 let hint = null;
 const tick = () => {
  if (pilot.on && race.car) {
   const p = race.car.position, q = race.car.quaternion, near = T.nearest(p.x, p.z, hint), speed = race.hud.speed / 3.6;
   hint = near.s;
   const aim = T.sampleAt(near.s + 4 + speed * 0.35);
   const heading = Math.atan2(2 * (q.x * q.z + q.w * q.y), 1 - 2 * (q.x * q.x + q.y * q.y));
   const error = Math.atan2(Math.sin(Math.atan2(aim.x - p.x, aim.z - p.z) - heading), Math.cos(Math.atan2(aim.x - p.x, aim.z - p.z) - heading));
   let bend = 0;
   for (let k = 4; k < 30; k += 2) bend = Math.max(bend, Math.abs(T.sampleAt(near.s + k + speed * 0.4).curve));
   const limit = Math.min(34, Math.sqrt(pilot.grip / Math.max(bend, 1e-3)));
   Object.assign(race.touch, { steer: Math.max(-1, Math.min(1, error * 2.2)), throttle: speed < limit, brake: speed > limit + 2, handbrake: false });
  }
  requestAnimationFrame(tick);
 };
 tick();
 window.__piloto = pilot;
});
const pilot = (on) => t.evaluate(async (on) => {
 window.__piloto.on = on;
 if (!on) Object.assign((await import("/src/worlds/cosmic/circuit/state.js")).race.touch, { steer: 0, throttle: false, brake: false, handbrake: false });
}, on);

await wait(5500);
check(!(await rapier()), "lejos del garaje Rapier no se ha descargado");
await t.put(GARAGE_DOOR.x, GARAGE_DOOR.z, { settle: 1200 });
await t.page.waitForFunction(async () => Boolean((await import("/src/worlds/cosmic/circuit/state.js")).race.enter), { timeout: 30000 });
check(await rapier(), "junto al garaje Rapier ya está cargado");
await shot("0-garaje");
if (mobile) {
 const at = await t.center(".touch__action");
 if (at) await t.page.touchscreen.tap(...at);
} else await t.page.keyboard.press("KeyE");
await t.page.waitForSelector(".circuit__lights", { timeout: 4000 }).catch(() => {});
check(Boolean(await t.page.$(".circuit__lights")), "con la E se sube y sale el semáforo");
check(await t.evaluate(() => window.__world.player.hidden), "el astronauta se queda dentro del coche");
await wait(1200);
await shot("1-semaforo");
await t.page.waitForFunction(async () => (await import("/src/worlds/cosmic/circuit/state.js")).race.hud.stage === "racing", { timeout: 8000 });
const seat = await t.evaluate(() => window.__world.woody.pin);
check(seat && seat.y < 0.2 && Math.abs(seat.z - 13.9) < 0.5, "Woody espera sentado junto a la meta");

if (mobile) {
 check(Boolean(await t.page.$(".circuit__wheel")) && Boolean(await t.page.$(".circuit__pedal--throttle")), "en móvil hay volante deslizante y pedales");
 check(!(await t.page.$(".touch__stick")), "en móvil se esconde el joystick de andar");
 const gas = await t.center(".circuit__pedal--throttle");
 const client = await t.page.createCDPSession();
 await client.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x: gas[0], y: gas[1], id: 1 }] });
 await wait(2000);
 await client.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
 check((await car()).speed > 6, `el pedal de gas acelera (${(await car()).speed.toFixed(1)} m/s)`);
 await place({ x: -16.9, z: 22, heading: Math.PI / 2 });
}

await pilot(true);
await wait(4000);
await shot("2-recta");
const smooth = await fps();
check(smooth >= 50, `conduciendo va a ${smooth} fps`);
await t.page.waitForFunction(() => window.__piloto.laps.length > 0, { timeout: 70000 }).catch(() => {});
const laps = await t.evaluate(() => window.__piloto.laps);
check(laps.length === 1 && laps[0] > 15 && laps[0] < 45, `una vuelta entera cuenta (${laps[0]?.toFixed(2)} s)`);
check((await hud()).lap === 2 && (await hud()).best !== null, "el marcador pasa a la vuelta 2 y guarda la mejor");
check(await t.evaluate(() => Boolean(localStorage.getItem("circuito-fantasma"))), "la mejor vuelta queda guardada para el fantasma");
await wait(1500);
check(await t.evaluate(() => window.__world.scene.getObjectByName("fantasma de la mejor vuelta")?.visible), "en la vuelta 2 corre el fantasma");
const logros = await t.evaluate(() => JSON.parse(localStorage.getItem("planeta-logros")).unlocked);
check(Boolean(logros["primera-vuelta"]), "se gana «Primera vuelta»");
await pilot(false);

// Derrape en la recta: freno de mano con el volante girado y luego gas y volante suelto
await place({ x: -40, z: 22, heading: Math.PI / 2 });
await wait(400);
const drive = (keys, ms) => t.evaluate(async ({ keys, ms }) => {
 const { race } = await import("/src/worlds/cosmic/circuit/state.js");
 Object.assign(race.touch, keys);
 await new Promise((resolve) => setTimeout(resolve, ms));
}, { keys, ms });
await drive({ throttle: true }, 2400);
let most = 0;
await drive({ handbrake: true, steer: -1 }, 450);
await drive({ handbrake: false, steer: 0 }, 0);
for (let i = 0; i < 8; i++) {
 most = Math.max(most, Math.abs((await car()).slip));
 if (i === 2) await shot("3-derrape");
 await wait(100);
}
await drive({ throttle: false, steer: 0 }, 1200);
const points = await hud();
check(most > 0.3, `el freno de mano cruza el coche (${((most * 180) / Math.PI).toFixed(0)}°)`);
check(points.drift + points.chain > 0, `el derrape suma puntos (${points.drift + points.chain})`);

// Contra el primer cono de la chicane, de frente
const cone = CONES[0];
const near = nearest(cone.x, cone.z), from = across(sampleAt(near.s - 14), near.side);
await place({ ...from, heading: Math.atan2(cone.x - from.x, cone.z - from.z) });
await t.evaluate(() => window.__world.circuit.sim.resetLoose());
await wait(300);
await drive({ throttle: true }, 1900);
await shot("4-cono");
await drive({ throttle: false, brake: true }, 900);
await drive({ brake: false }, 0);
const coneNow = await t.evaluate(() => {
 const m = window.__world.circuit.sim.loose.cones[0].body.translation();
 return { x: m.x, z: m.z };
});
check(Math.hypot(coneNow.x - cone.x, coneNow.z - cone.z) > 0.5, `el cono sale despedido (${Math.hypot(coneNow.x - cone.x, coneNow.z - cone.z).toFixed(1)} m)`);

// Volcado: patas arriba vuelve a la pista a los dos segundos
await t.evaluate(() => {
 const { sim } = window.__world.circuit, body = sim.car.body, at = body.translation();
 body.setTranslation({ x: at.x, y: at.y + 1.2, z: at.z }, true);
 body.setRotation({ x: 0, y: 0, z: 1, w: 0 }, true);
 body.setLinvel({ x: 0, y: 0, z: 0 }, true);
});
await wait(900);
await shot("5-volcado");
check((await car()).up < 0, "el coche queda patas arriba");
await wait(2600);
const back = await car();
check(back.up > 0.9, `a los dos segundos vuelve derecho a la pista (arriba ${back.up.toFixed(2)})`);

// R lo devuelve a mano desde donde sea
await place({ x: -50, z: 12, heading: 0 });
await wait(300);
if (mobile) await t.evaluate(async () => (await import("/src/worlds/cosmic/circuit/state.js")).race.respawn());
else await t.page.keyboard.press("KeyR");
await wait(400);
const reset = await car();
check(Math.hypot(reset.x + 50, reset.z - 12) > 3, "la R lo devuelve al último punto de control");

if (mobile) await t.page.tap(".circuit__top .cinema__button--leave");
else await t.page.keyboard.press("Escape");
await wait(1200);
const after = await t.evaluate(async () => {
 const { race } = await import("/src/worlds/cosmic/circuit/state.js");
 const p = window.__world.player;
 return { driving: race.driving, hidden: p.hidden, frozen: p.frozen, x: p.position.x, z: p.position.z, pin: window.__world.woody.pin };
});
check(!after.driving && !after.hidden && !after.frozen && Math.hypot(after.x - GARAGE_DOOR.x, after.z - GARAGE_DOOR.z) < 1, "Esc deja al astronauta en la puerta del garaje");
check(after.pin === null, "Woody deja la meta");
check(!(await t.page.$(".circuit")), "se va el marcador del circuito");
await shot("6-fuera");
check(t.pageErrors.length === 0, `sin excepciones de página${t.pageErrors.length ? `: ${t.pageErrors[0]}` : ""}`);
console.log(t.logs.slice(0, 6).join("\n") || "sin errores ni avisos en consola");
await t.browser.close();
process.exit(0);

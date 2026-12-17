// El circuito del mundo 3: Rapier solo llega cerca del garaje; se entra con la E, semáforo, una vuelta entera con un piloto que sigue la línea media,
// el tablón de las vueltas junto al camino, el plano que se abre desde negro con el coche ya apoyado,
// la derecha gira a la derecha, no se sale de la pista, derrape que se acaba al soltar el freno de mano, un cono que sale despedido, vuelco y vuelta a la pista, R a mano y Esc para salir. Con «movil», el volante y los pedales táctiles
// node tests/e2e/circuito.mjs [movil] [carpeta/]
import { check, open, wait } from "./common.mjs";
import { installPilot, placeCar, pressFor, steerPilot } from "./piloto.mjs";
import { GARAGE_DOOR, LAP_BOARD } from "../../src/worlds/cosmic/layout.js";
import { CONES, RAIL, across, nearest, sampleAt } from "../../src/worlds/cosmic/circuit/track.js";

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
  return { x: at.x, y: at.y, z: at.z, up: 1 - 2 * (q.x * q.x + q.z * q.z), slip: sim.state.slip, speed: sim.state.speed, heading: Math.atan2(2 * (q.x * q.z + q.w * q.y), 1 - 2 * (q.x * q.x + q.y * q.y)) };
 });
const fps = () => t.evaluate(() => new Promise((resolve) => {
 let frames = 0;
 const start = performance.now();
 const tick = () => (++frames, performance.now() - start < 3000 ? requestAnimationFrame(tick) : resolve(Math.round((frames / (performance.now() - start)) * 1000)));
 requestAnimationFrame(tick);
}));
await installPilot(t);
const pilot = (on) => steerPilot(t, on);

await wait(5500);
check(!(await rapier()), "lejos del garaje Rapier no se ha descargado");
await t.put(GARAGE_DOOR.x, GARAGE_DOOR.z, { settle: 1200 });
await t.page.waitForFunction(async () => Boolean((await import("/src/worlds/cosmic/circuit/state.js")).race.enter), { timeout: 30000 });
check(await rapier(), "junto al garaje Rapier ya está cargado");
const act = async () => {
 if (!mobile) return t.page.keyboard.press("KeyE");
 const at = await t.center(".touch__action");
 if (at) await t.page.touchscreen.tap(...at);
};

await t.put(LAP_BOARD.x, LAP_BOARD.z + 1.4, { settle: 900 });
check((await t.hint()) === "Ver el top 10", `junto al tablón de las vueltas: "${await t.hint()}"`);
const painted = () => t.evaluate(() => window.__world.scene.getObjectByName("cara del tablón de las vueltas")?.material.map.version ?? 0);
const before = await painted();
await t.evaluate(async () => {
 const [{ circuitBoard }, { emit }] = await Promise.all([import("/src/game/scores.js"), import("/src/experience/state.js")]);
 await circuitBoard.saveScore("Piloto", 31000);
 emit(circuitBoard.channel, { type: "saved" });
});
check((await painted()) > before, "el tablón 3D se vuelve a pintar al guardar un tiempo");
await shot("0-tablon");
await act();
await t.page.waitForSelector(".score-top", { timeout: 8000 }).catch(() => null);
const top = await t.evaluate(() => ({ title: document.querySelector(".modal__title")?.textContent, rows: [...document.querySelectorAll(".card__ranking li")].map((li) => li.textContent) }));
check(top.title === "Top 10 · Vuelta rápida" && top.rows.some((row) => row.includes("Piloto") && row.includes("0:31.00")), `abre el top 10 de vueltas: ${JSON.stringify(top.rows)}`);
await t.page.keyboard.press("Escape");
await wait(500);

await t.put(GARAGE_DOOR.x, GARAGE_DOOR.z, { settle: 900 });
await shot("0-garaje");
await act();
check(await t.page.waitForSelector(".circuit__dip", { timeout: 1000 }).then(Boolean, () => false), "al subir, el plano se abre desde negro");
let bounce = 0;
for (let i = 0; i < 8; i++) {
 bounce = Math.max(bounce, (await hud()).speed);
 await wait(80);
}
check(bounce < 2, `el coche aparece ya apoyado en la parrilla, sin caer ni botar (${bounce.toFixed(1)} km/h)`);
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
 await placeCar(t, { x: -16.9, z: 22, heading: Math.PI / 2 });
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

// La derecha gira a la derecha: en escritorio con la flecha y en móvil con el volante. Por la recta hacia +x, a la derecha el rumbo baja
await placeCar(t, { x: -40, z: 22, heading: Math.PI / 2, speed: 12 });
await wait(300);
const straight = (await car()).heading;
if (mobile) await pressFor(t, { throttle: true, steer: 1 }, 600);
else {
 await t.page.keyboard.down("ArrowRight");
 await wait(600);
 await t.page.keyboard.up("ArrowRight");
}
await pressFor(t, { throttle: false, steer: 0 }, 0);
const turned = (await car()).heading - straight;
check(turned < -0.1, `${mobile ? "el volante a la derecha" : "la flecha derecha"} gira a la derecha (${((turned * 180) / Math.PI).toFixed(0)}°)`);

// De lado contra el borde a 70 km/h: el guardarraíl no deja salir de la pista, ni hacia dentro ni hacia fuera
let widest = 0;
for (const [s, side] of [[110, 1], [150, -1], [300, 1]]) {
 const one = sampleAt(s), from = across(one, -side * 2), to = across(one, side * 12);
 await placeCar(t, { ...from, heading: Math.atan2(to.x - from.x, to.z - from.z), speed: 20 });
 for (let i = 0; i < 10; i++) {
  await pressFor(t, { throttle: true }, 100);
  const at = await car();
  widest = Math.max(widest, nearest(at.x, at.z).distance);
 }
 await pressFor(t, { throttle: false }, 0);
}
check(widest < RAIL + 0.3, `no se sale de la pista (como mucho a ${widest.toFixed(1)} m de la línea media; el guardarraíl va a ${RAIL})`);

// Derrape en la recta: freno de mano con el volante girado y luego gas y volante suelto
await placeCar(t, { x: -40, z: 22, heading: Math.PI / 2 });
await wait(400);
await pressFor(t, { throttle: true }, 2400);
const launch = await t.evaluate(() => ({ speed: window.__world.circuit.sim.state.speed, gear: window.__world.circuit.sim.state.gear }));
check(launch.speed > 20 && launch.gear >= 1, `sale fuerte y cambia de marcha (${(launch.speed * 3.6).toFixed(0)} km/h en 2,4 s, ${launch.gear + 1}.ª)`);
let most = 0;
await pressFor(t, { handbrake: true, steer: -1 }, 450);
await pressFor(t, { handbrake: false, steer: 0 }, 0);
for (let i = 0; i < 8; i++) {
 most = Math.max(most, Math.abs((await car()).slip));
 if (i === 2) await shot("3-derrape");
 await wait(100);
}
const loose = Math.abs((await car()).slip);
await pressFor(t, { throttle: false, steer: 0 }, 1200);
const points = await hud();
check(most > 0.3, `el freno de mano cruza el coche (${((most * 180) / Math.PI).toFixed(0)}°)`);
check(loose < 0.15, `al soltar el freno de mano vuelve a agarrar (${((loose * 180) / Math.PI).toFixed(0)}° al rato)`);
check(points.drift + points.chain > 0, `el derrape suma puntos (${points.drift + points.chain})`);

// Contra el primer cono de la chicane, de frente
const cone = CONES[0];
const near = nearest(cone.x, cone.z), from = across(sampleAt(near.s - 14), near.side);
await placeCar(t, { ...from, heading: Math.atan2(cone.x - from.x, cone.z - from.z) });
await t.evaluate(() => window.__world.circuit.sim.resetLoose());
await wait(300);
await pressFor(t, { throttle: true }, 1900);
await shot("4-cono");
await pressFor(t, { throttle: false, brake: true }, 900);
await pressFor(t, { brake: false }, 0);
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
await placeCar(t, { x: -50, z: 12, heading: 0 });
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

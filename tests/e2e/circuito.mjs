// El circuito del mundo 3: Rapier solo llega cerca del foso; se entra con la E, semáforo, una vuelta entera con un piloto que sigue la línea media,
// los rivales grabados, la torre de tiempos junto al foso, el plano que se abre desde negro con el coche ya apoyado,
// la derecha gira a la derecha, no se sale de la pista, derrape que se acaba al soltar el freno de mano, la carrocería que no bota, vuelco y vuelta a la pista, R a mano y la pausa para salir. Con «movil», el volante y los pedales táctiles
// node tests/e2e/circuito.mjs [movil] [carpeta/]
import { check, open, wait } from "./common.mjs";
import { installPilot, placeCar, pressFor, steerPilot } from "./piloto.mjs";
import { PIT_GATE, TOWER, ahead } from "../../src/worlds/cosmic/layout.js";
import { LEAP, FINISH_SEAT, RAIL, SAMPLES, across, nearest, sampleAt } from "../../src/worlds/cosmic/circuit/track.js";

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
check(!(await rapier()), "lejos del foso Rapier no se ha descargado");
await t.put(PIT_GATE.x, PIT_GATE.z, { settle: 1200 });
await t.page.waitForFunction(async () => Boolean((await import("/src/worlds/cosmic/circuit/state.js")).race.enter), { timeout: 30000 });
check(await rapier(), "junto al foso Rapier ya está cargado");
const act = async () => {
 if (!mobile) return t.page.keyboard.press("KeyE");
 const at = await t.center(".touch__action");
 if (at) await t.page.touchscreen.tap(...at);
};

const tower = ahead(TOWER, TOWER.turn, 1.3);
await t.put(tower.x, tower.z, { settle: 900 });
check((await t.hint()) === "Ver el top 10", `delante de la torre de tiempos: "${await t.hint()}"`);
const painted = () => t.evaluate(() => window.__world.scene.getObjectByName("cara de la torre de tiempos")?.material.map.version ?? 0);
const before = await painted();
await t.evaluate(async () => {
 const [{ circuitBoard }, { emit }] = await Promise.all([import("/src/game/scores.js"), import("/src/experience/state.js")]);
 await circuitBoard.saveScore("Piloto", 131000);
 emit(circuitBoard.channel, { type: "saved" });
});
check((await painted()) > before, "la torre se vuelve a pintar al guardar un tiempo");
await shot("0-torre");
await act();
await t.page.waitForSelector(".score-top", { timeout: 8000 }).catch(() => null);
const top = await t.evaluate(() => ({ title: document.querySelector(".modal__title")?.textContent, rows: [...document.querySelectorAll(".card__ranking li")].map((li) => li.textContent) }));
check(top.title === "Top 10 · Tres vueltas" && top.rows.some((row) => row.includes("Piloto") && row.includes("2:11.00")), `abre el top 10 de carreras: ${JSON.stringify(top.rows)}`);
await t.page.keyboard.press("Escape");
await wait(500);

await t.put(PIT_GATE.x, PIT_GATE.z, { settle: 900 });
await shot("0-foso");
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
// La cuenta atrás: tres números con el coche quieto y el crono a cero; solo después se da la salida
const seen = [];
const counted = Date.now();
let moved = 0, ticked = 0, shown = false;
while (Date.now() - counted < 8000) {
 const now = await t.evaluate(async () => {
  const { race } = await import("/src/worlds/cosmic/circuit/state.js");
  return { stage: race.hud.stage, time: race.hud.time, speed: race.hud.speed, count: document.querySelector(".circuit__count b")?.textContent ?? null, toast: document.querySelector(".circuit__toast")?.textContent ?? null };
 });
 if (now.stage !== "lights") break;
 if (now.count && seen.at(-1) !== now.count) seen.push(now.count);
 moved = Math.max(moved, now.speed);
 ticked = Math.max(ticked, now.time);
 if (seen.length === 2 && !shown) {
  shown = true;
  await wait(350);
  await shot("1-semaforo");
 }
 await wait(60);
}
const waited = (Date.now() - counted) / 1000;
check(seen.join() === "3,2,1" && waited > 2 && moved < 2 && ticked === 0, `cuenta atrás ${seen.join(" · ")} en ${waited.toFixed(1)} s con el coche quieto (${moved.toFixed(1)} km/h) y el crono a cero`);
await t.page.waitForFunction(async () => (await import("/src/worlds/cosmic/circuit/state.js")).race.hud.stage === "racing", { timeout: 8000 });
check((await t.text(".circuit__toast")) === "¡Ya!", "y entonces, «¡Ya!»");
if (!mobile) {
 const strip = await t.evaluate(() => ({ groups: document.querySelectorAll("ul.circuit__help li").length, caps: document.querySelectorAll("ul.circuit__help kbd.key").length, small: Math.min(...[...document.querySelectorAll("ul.circuit__help .circuit__does")].map((one) => parseFloat(getComputedStyle(one).fontSize))) }));
 check(strip.groups >= 6 && strip.caps >= strip.groups && strip.small >= 14, `los controles van en ${strip.groups} grupos con ${strip.caps} teclas dibujadas y letra de ${strip.small} px`);
 await shot("1b-controles");
 await wait(6600);
 check(!(await t.page.$("ul.circuit__help")) && Boolean(await t.page.$("button.circuit__help--recogida")), "a los pocos segundos de salir la tira se recoge en un botón");
 await t.page.click("button.circuit__help--recogida");
 await wait(200);
 check(Boolean(await t.page.$("ul.circuit__help")), "y el botón la vuelve a sacar");
}
const seat = await t.evaluate(() => window.__world.woody.pin);
check(seat && seat.y < 0.2 && Math.hypot(seat.x - FINISH_SEAT.x, seat.z - FINISH_SEAT.z) < 0.5, "Woody espera sentado junto a la meta");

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
await t.page.waitForFunction(() => window.__piloto.laps.length > 0, { timeout: 100000 }).catch(() => {});
const laps = await t.evaluate(() => window.__piloto.laps);
check(laps.length === 1 && laps[0] > 30 && laps[0] < 75, `una vuelta entera cuenta (${laps[0]?.toFixed(2)} s)`);
check((await hud()).lap === 2 && (await hud()).best === 131, `el marcador pasa a la vuelta 2 y el récord sigue siendo el de tres vueltas (${(await hud()).best})`);
check(await t.evaluate(() => window.__world.rivals.some((one) => one.visible)), "con la carrera corre al menos un rival grabado");
const logros = await t.evaluate(() => JSON.parse(localStorage.getItem("planeta-logros")).unlocked);
check(Boolean(logros["primera-vuelta"]), "se gana «Primera vuelta»");
await pilot(false);

// La derecha gira a la derecha: en escritorio con la flecha y en móvil con el volante. Por la recta hacia +x, a la derecha el rumbo baja
const start = sampleAt(-12);
await placeCar(t, { x: start.x, z: start.z, heading: start.heading, speed: 12 });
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

// Salida desde parado en la recta
await placeCar(t, { x: start.x, z: start.z, heading: start.heading });
await wait(400);
await pressFor(t, { throttle: true }, 2400);
const launch = await t.evaluate(() => ({ speed: window.__world.circuit.sim.state.speed, gear: window.__world.circuit.sim.state.gear }));
check(launch.speed > 20 && launch.gear >= 1, `sale fuerte y cambia de marcha (${(launch.speed * 3.6).toFixed(0)} km/h en 2,4 s, ${launch.gear + 1}.ª)`);
// Derrape en la recta, ya lanzado y desde el borde contrario: cruzado 25°, el coche cambia de rumbo y llega a la otra valla en medio segundo.
// El tirón y la salida se cronometran dentro de la página, para que la latencia de la prueba no cuente
const drift = async (counter) => {
 await placeCar(t, { ...across(start, -4.5), heading: start.heading, speed: 16 });
 await wait(200);
 return t.evaluate(async (counter) => {
  const { race } = await import("/src/worlds/cosmic/circuit/state.js");
  const { state } = window.__world.circuit.sim;
  const during = (ms, each) => new Promise((resolve) => {
   const from = performance.now();
   const tick = () => {
    each?.();
    if (performance.now() - from >= ms) resolve();
    else requestAnimationFrame(tick);
   };
   tick();
  });
  let most = 0;
  Object.assign(race.touch, { throttle: false, handbrake: true, steer: -1 });
  await during(700, () => (most = Math.max(most, Math.abs(state.slip))));
  Object.assign(race.touch, { handbrake: false, steer: counter ? 1 : 0 });
  await during(counter ? 250 : 400);
  const left = Math.abs(state.slip);
  Object.assign(race.touch, { steer: 0 });
  return { most, left };
 }, counter);
};
const degrees = (angle) => ((angle * 180) / Math.PI).toFixed(0);
const loose = await drift(false);
await shot("3-derrape");
await pressFor(t, { throttle: false, steer: 0 }, 1200);
const points = await hud();
const counter = await drift(true);
check(loose.most > 0.3, `el freno de mano cruza el coche (${degrees(loose.most)}°)`);
check(loose.left < 0.1, `al soltar el freno de mano vuelve a agarrar: ${degrees(loose.left)}° a los 0,4 s`);
check(counter.left < 0.1, `con contravolante se alinea antes: ${degrees(counter.left)}° a los 0,25 s`);
check(points.drift + points.chain > 0, `el derrape suma puntos (${points.drift + points.chain})`);

// La carrocería se inclina poco al acelerar y al frenar, y llega a su sitio sin pasarse
const rocking = async (keys, ms) => {
 await t.evaluate(() => {
  const seen = (window.__cabeceo = []), { run } = window.__world.circuit, look = () => window.__cabeceo === seen && (seen.push(run.lean.pitch.value), requestAnimationFrame(look));
  look();
 });
 await pressFor(t, keys, ms);
 return t.evaluate(() => {
  const seen = window.__cabeceo;
  window.__cabeceo = null;
  // Cada vez que cambia de sentido es media oscilación
  let turns = 0, way = 0, edge = seen[0];
  for (const value of seen) {
   if (Math.abs(value - edge) < 0.002) continue;
   if (way && Math.sign(value - edge) !== way) turns += 1;
   way = Math.sign(value - edge);
   edge = value;
  }
  return { most: Math.max(...seen.map(Math.abs)), turns };
 });
};
const flat = sampleAt(-5);
await placeCar(t, { x: flat.x, z: flat.z, heading: flat.heading });
await wait(500);
const gas = await rocking({ throttle: true }, 1700), stop = await rocking({ throttle: false, brake: true }, 900);
await pressFor(t, { brake: false }, 0);
check(gas.most < 0.03 && stop.most < 0.04 && gas.turns <= 1 && stop.turns <= 2, `al acelerar se inclina ${((gas.most * 180) / Math.PI).toFixed(1)}° y al frenar ${((stop.most * 180) / Math.PI).toFixed(1)}°, sin botar (${gas.turns} y ${stop.turns} cambios de sentido)`);

// Los últimos metros de una vuelta marcha atrás, con la tecla de frenar; la vuelta entera la da tests/marcha-atras.mjs
await placeCar(t, { x: flat.x, z: flat.z, heading: flat.heading });
await t.evaluate((length) => {
 const { laps } = window.__world.circuit.run;
 laps.run.hint = null;
 Object.assign(laps.back, { s: null, gone: 20 - length, ahead: 0 });
}, SAMPLES.length);
await pressFor(t, { brake: true }, 4500);
const unlocked = await t.evaluate(() => JSON.parse(localStorage.getItem("planeta-logros")).unlocked);
check(Boolean(unlocked["marcha-atras"]), "cerrar una vuelta marcha atrás da el logro «Marcha atrás»");
await shot("5-marcha-atras");

// El salto grande a buen ritmo, sin turbo que empuje: vuela lo que da la velocidad, el marcador dice cuánto y el coche cae derecho
const ramp = sampleAt(LEAP.from - 10);
await placeCar(t, { x: ramp.x, z: ramp.z, heading: ramp.heading, speed: 30 });
await t.evaluate(async () => {
 window.__salto = null;
 (await import("/src/experience/state.js")).events.addEventListener("circuit", (event) => event.detail?.type === "leap" && (window.__salto = event.detail));
});
await pilot(true);
await wait(950);
await shot("5-salto");
await wait(450);
await shot("5-salto-aire");
const flown = await t.page.waitForFunction(() => window.__salto, { timeout: 6000 }).then((one) => one.jsonValue()).catch(() => null);
const landed = await car();
check(flown?.metres > 12 && landed.up > 0.9, `el salto grande vuela ${flown?.metres} m y cae derecho (arriba ${landed.up.toFixed(2)})`);
check((await t.page.$eval(".circuit__toast", (one) => one.textContent).catch(() => "")).includes(`${flown?.metres} m`), "el marcador dice los metros del salto");
await pilot(false);

// Volcado: patas arriba se pone de pie solo al segundo y medio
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
check(back.up > 0.9, `al segundo y medio se pone de pie solo (arriba ${back.up.toFixed(2)})`);

// R lo devuelve a mano desde donde sea
// En medio de la explanada, lejos de cualquier tramo de pista
await placeCar(t, { x: 30, z: 45, heading: 0 });
await wait(300);
if (mobile) await t.evaluate(async () => (await import("/src/worlds/cosmic/circuit/state.js")).race.respawn());
else await t.page.keyboard.press("KeyR");
await wait(400);
const reset = await car();
check(Math.hypot(reset.x - 30, reset.z - 45) > 3 && nearest(reset.x, reset.z).distance < 1, "la R lo devuelve al último punto de control");
await placeCar(t, { x: 30, z: 45, heading: 0 });
await wait(2200);
const alone = await car();
check(nearest(alone.x, alone.z).distance < 1.5, "y si se queda fuera de la barrera, vuelve solo");

if (mobile) await t.page.tap(".circuit__top .cinema__button:last-child");
else await t.page.keyboard.press("Escape");
await wait(500);
await t.page.click(".circuit__pause .cinema__button--leave");
await wait(1200);
const after = await t.evaluate(async () => {
 const { race } = await import("/src/worlds/cosmic/circuit/state.js");
 const p = window.__world.player;
 return { driving: race.driving, hidden: p.hidden, frozen: p.frozen, x: p.position.x, z: p.position.z, pin: window.__world.woody.pin };
});
check(!after.driving && !after.hidden && !after.frozen && Math.hypot(after.x - PIT_GATE.x, after.z - PIT_GATE.z) < 1, "Salir del circuito, desde la pausa, deja al astronauta junto al foso");
check(after.pin === null, "Woody deja la meta");
check(!(await t.page.$(".circuit")), "se va el marcador del circuito");
await shot("6-fuera");
check(t.pageErrors.length === 0, `sin excepciones de página${t.pageErrors.length ? `: ${t.pageErrors[0]}` : ""}`);
console.log(t.logs.slice(0, 6).join("\n") || "sin errores ni avisos en consola");
await t.browser.close();
process.exit(0);

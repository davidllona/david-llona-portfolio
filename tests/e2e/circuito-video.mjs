import fs from "node:fs";
import path from "node:path";
import { open, wait } from "./common.mjs";
import { installPilot, placeCar, pressFor, steerPilot } from "./piloto.mjs";
import { GARAGE_DOOR } from "../../src/worlds/cosmic/layout.js";
import { sampleAt } from "../../src/worlds/cosmic/circuit/track.js";

// Graba en fotogramas una conducción corta: salida con semáforo, derrape en la horquilla, conos y muro de la chicane y vuelco.
// node tests/e2e/circuito-video.mjs carpeta; luego tools/video.py los junta en un mp4
const [folder] = process.argv.slice(2);
const FPS = 25;
// La horquilla gira a la derecha entre los metros 171 y 203 de la pista: se entra lanzado a 17 m/s
const HAIRPIN = { from: 150, speed: 17, kick: { at: 170, ms: 450, speed: 17 }, out: 206 };
// Una recta libre de focos, pilas y neumáticos que se lleva los dos últimos conos de la chicane y acaba en el muro de fuera
const RAM = { from: { x: -24, z: 69.2 }, wall: { x: -59.3, z: 68.9 } };

const prepare = (page) => page.evaluateOnNewDocument(() => localStorage.setItem("planeta-logros", JSON.stringify({ version: 1, unlocked: { "primeros-pasos": 1 }, counts: {}, sets: {} })));
const t = await open({ query: "?world=cosmic", prepare });
await t.enter();
await installPilot(t);
await wait(5500);
await t.put(GARAGE_DOOR.x, GARAGE_DOOR.z, { settle: 1200 });
await t.page.waitForFunction(async () => Boolean((await import("/src/worlds/cosmic/circuit/state.js")).race.enter), { timeout: 30000 });

const cdp = await t.page.createCDPSession();
const shots = [];
cdp.on("Page.screencastFrame", ({ data, metadata, sessionId }) => {
 shots.push({ data, time: metadata.timestamp });
 cdp.send("Page.screencastFrameAck", { sessionId }).catch(() => {});
});
await cdp.send("Page.startScreencast", { format: "jpeg", quality: 82, maxWidth: 960, maxHeight: 600 });

const slip = () => t.evaluate(() => window.__world.circuit.sim.state.slip);
const along = () => t.evaluate(async () => {
 const T = await import("/src/worlds/cosmic/circuit/track.js"), p = window.__world.circuit.sim.car.body.translation();
 return T.nearest(p.x, p.z).s;
});

await wait(600);
await t.page.keyboard.press("KeyE");
await t.page.waitForFunction(async () => (await import("/src/worlds/cosmic/circuit/state.js")).race.hud.stage === "racing", { timeout: 8000 });
await steerPilot(t, true);
await wait(4500);

await t.evaluate((kick) => (window.__piloto.kick = kick), HAIRPIN.kick);
const entry = sampleAt(HAIRPIN.from);
await placeCar(t, { x: entry.x, z: entry.z, heading: entry.heading, speed: HAIRPIN.speed });
let most = 0;
for (let i = 0; i < 120 && (await along()) < HAIRPIN.out; i++) {
 most = Math.max(most, Math.abs(await slip()));
 await wait(80);
}
await wait(800);
await steerPilot(t, false);
await t.evaluate(() => (window.__piloto.kick = null));

await t.evaluate(() => window.__world.circuit.sim.resetLoose());
await placeCar(t, { ...RAM.from, heading: Math.atan2(RAM.wall.x - RAM.from.x, RAM.wall.z - RAM.from.z) });
await wait(500);
const coneFrom = await t.evaluate(() => window.__world.circuit.sim.loose.cones.map((one) => one.body.translation()));
await pressFor(t, { throttle: true }, 4200);
await pressFor(t, { throttle: false }, 1600);
const coneTo = await t.evaluate(() => window.__world.circuit.sim.loose.cones.map((one) => one.body.translation()));
const knocked = coneTo.filter((one, i) => Math.hypot(one.x - coneFrom[i].x, one.z - coneFrom[i].z) > 0.5).length;

const straight = sampleAt(300);
await placeCar(t, { x: straight.x, z: straight.z, heading: straight.heading });
await pressFor(t, { throttle: true }, 1500);
// Con el centro de masas tan bajo se endereza solo de cualquier vuelta: se lanza ya medio tumbado para que caiga de techo
await t.evaluate((heading) => {
 const body = window.__world.circuit.sim.car.body, at = body.translation(), half = Math.sin((100 * Math.PI) / 360), axis = { x: Math.sin(heading), z: Math.cos(heading) };
 body.setTranslation({ x: at.x, y: at.y + 1.6, z: at.z }, true);
 body.setRotation({ x: axis.x * half, y: 0, z: axis.z * half, w: Math.cos((100 * Math.PI) / 360) }, true);
 body.setAngvel({ x: axis.x * 3.5, y: 0, z: axis.z * 3.5 }, true);
 window.__vuelcos = 0;
 import("/src/experience/state.js").then(({ events }) => events.addEventListener("circuit", (event) => event.detail?.type === "respawn" && (window.__vuelcos += 1)));
}, straight.heading);
await pressFor(t, { throttle: false }, 3600);
const flipped = await t.evaluate(() => window.__vuelcos);
await steerPilot(t, true);
await wait(1800);
await cdp.send("Page.stopScreencast");

fs.rmSync(folder, { recursive: true, force: true });
fs.mkdirSync(folder, { recursive: true });
const first = shots[0].time, last = shots.at(-1).time;
for (let i = 0, k = 0; first + i / FPS <= last; i++) {
 while (k + 1 < shots.length && shots[k + 1].time <= first + i / FPS) k++;
 fs.writeFileSync(path.join(folder, `${String(i).padStart(4, "0")}.jpg`), Buffer.from(shots[k].data, "base64"));
}
console.log(`${shots.length} fotogramas en ${(last - first).toFixed(1)} s → ${folder}; derrape de ${((most * 180) / Math.PI).toFixed(0)}° en la horquilla, ${knocked} conos movidos, ${flipped} vuelta a la pista tras el vuelco`);
await t.browser.close();
process.exit(0);

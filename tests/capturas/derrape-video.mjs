import fs from "node:fs";
import path from "node:path";
import { open, wait } from "../e2e/common.mjs";
import { installPilot, placeCar, steerPilot } from "../e2e/piloto.mjs";
import { PIT_GATE } from "../../src/worlds/cosmic/layout.js";
import { sampleAt } from "../../src/worlds/cosmic/circuit/track.js";

// Graba en fotogramas un derrape con el freno de mano en la horquilla y dice cuánto tarda en agarrar al soltarlo.
// node tests/capturas/derrape-video.mjs carpeta; luego tools/video.py junta el antes y el después en un mp4
const [folder] = process.argv.slice(2);
const FPS = 25;
const HAIRPIN = { from: 316, speed: 16, kick: { at: 332, ms: 600, speed: 16 }, out: 362 };

const prepare = (page) => page.evaluateOnNewDocument(() => localStorage.setItem("planeta-logros", JSON.stringify({ version: 1, unlocked: { "primeros-pasos": 1 }, counts: {}, sets: {} })));
const t = await open({ query: "?world=cosmic", prepare });
await t.enter();
await installPilot(t);
await wait(5500);
await t.put(PIT_GATE.x, PIT_GATE.z, { settle: 1200 });
await t.page.waitForFunction(async () => Boolean((await import("/src/worlds/cosmic/circuit/state.js")).race.enter), { timeout: 30000 });
// Nada más llegar, la E puede caer antes de que salga el aviso del foso: se insiste hasta que se enciende el semáforo
const stage = () => t.evaluate(async () => (await import("/src/worlds/cosmic/circuit/state.js")).race.hud.stage);
for (let i = 0; i < 10 && (await stage()) === "off"; i++) {
 await t.page.keyboard.press("KeyE");
 await wait(700);
}
await t.page.waitForFunction(async () => (await import("/src/worlds/cosmic/circuit/state.js")).race.hud.stage === "racing", { timeout: 8000 });
await steerPilot(t, true);
await wait(2500);

const cdp = await t.page.createCDPSession();
const shots = [];
cdp.on("Page.screencastFrame", ({ data, metadata, sessionId }) => {
 shots.push({ data, time: metadata.timestamp });
 cdp.send("Page.screencastFrameAck", { sessionId }).catch(() => {});
});
await t.evaluate((kick) => {
 window.__piloto.kick = kick;
 const { state } = window.__world.circuit.sim, from = performance.now();
 window.__serie = [];
 const tick = () => {
  window.__serie.push([performance.now() - from, state.slip, state.handbrake]);
  if (window.__serie.length < 600) requestAnimationFrame(tick);
 };
 tick();
}, HAIRPIN.kick);
const entry = sampleAt(HAIRPIN.from);
await placeCar(t, { x: entry.x, z: entry.z, heading: entry.heading, speed: HAIRPIN.speed });
await cdp.send("Page.startScreencast", { format: "jpeg", quality: 82, maxWidth: 960, maxHeight: 600 });
await t.page.waitForFunction(async (out) => {
 const T = await import("/src/worlds/cosmic/circuit/track.js"), p = window.__world.circuit.sim.car.body.translation();
 return T.nearest(p.x, p.z).s > out;
}, { timeout: 15000 }, HAIRPIN.out);
await wait(1500);
await cdp.send("Page.stopScreencast");
await steerPilot(t, false);

const serie = await t.evaluate(() => window.__serie);
const released = serie.findIndex((one, i) => i > 0 && serie[i - 1][2] && !one[2]);
const most = Math.max(...serie.map((one) => Math.abs(one[1])));
const after = (ms) => Math.abs(serie.find((one) => one[0] >= serie[released][0] + ms)?.[1] ?? NaN);
const degrees = (angle) => ((angle * 180) / Math.PI).toFixed(0);

fs.rmSync(folder, { recursive: true, force: true });
fs.mkdirSync(folder, { recursive: true });
const first = shots[0].time, last = shots.at(-1).time;
for (let i = 0, k = 0; first + i / FPS <= last; i++) {
 while (k + 1 < shots.length && shots[k + 1].time <= first + i / FPS) k++;
 fs.writeFileSync(path.join(folder, `${String(i).padStart(4, "0")}.jpg`), Buffer.from(shots[k].data, "base64"));
}
console.log(`${(last - first).toFixed(1)} s → ${folder}; cruzado ${degrees(most)}°; al soltar: ${degrees(Math.abs(serie[released][1]))}°, a los 0,2 s ${degrees(after(200))}°, a los 0,4 s ${degrees(after(400))}°, a los 0,8 s ${degrees(after(800))}°`);
await t.browser.close();
process.exit(0);

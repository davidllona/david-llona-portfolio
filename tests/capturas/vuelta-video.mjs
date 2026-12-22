import fs from "node:fs";
import path from "node:path";
import { open, wait } from "../e2e/common.mjs";
import { installPilot, steerPilot } from "../e2e/piloto.mjs";
import { PIT_GATE } from "../../src/worlds/cosmic/layout.js";

// Graba en fotogramas una vuelta entera con el piloto de pruebas, desde el semáforo hasta cruzar la meta.
// node tests/capturas/vuelta-video.mjs carpeta; luego tools/video.py los junta en un mp4
const [folder] = process.argv.slice(2);
const FPS = 25;
const state = "/src/worlds/cosmic/circuit/state.js";

const prepare = (page) => page.evaluateOnNewDocument(() => localStorage.setItem("planeta-logros", JSON.stringify({ version: 1, unlocked: { "primeros-pasos": 1 }, counts: {}, sets: {} })));
const t = await open({ query: "?world=cosmic", prepare });
await t.enter();
await installPilot(t);
await wait(5500);
await t.put(PIT_GATE.x, PIT_GATE.z, { settle: 1200 });
await t.page.waitForFunction(async (state) => Boolean((await import(state)).race.enter), { timeout: 30000 }, state);

const cdp = await t.page.createCDPSession();
const shots = [];
cdp.on("Page.screencastFrame", ({ data, metadata, sessionId }) => {
 shots.push({ data, time: metadata.timestamp });
 cdp.send("Page.screencastFrameAck", { sessionId }).catch(() => {});
});
await t.evaluate(async (state) => (await import(state)).race.enter(), state);
await cdp.send("Page.startScreencast", { format: "jpeg", quality: 82, maxWidth: 960, maxHeight: 600 });
await t.page.waitForFunction(async (state) => (await import(state)).race.hud.stage === "racing", { timeout: 8000 }, state);
await steerPilot(t, true);
await t.page.waitForFunction(() => window.__piloto.laps.length > 0, { timeout: 120000 });
await wait(1200);
await cdp.send("Page.stopScreencast");

fs.rmSync(folder, { recursive: true, force: true });
fs.mkdirSync(folder, { recursive: true });
const first = shots[0].time, last = shots.at(-1).time;
for (let i = 0, k = 0; first + i / FPS <= last; i++) {
 while (k + 1 < shots.length && shots[k + 1].time <= first + i / FPS) k++;
 fs.writeFileSync(path.join(folder, `${String(i).padStart(4, "0")}.jpg`), Buffer.from(shots[k].data, "base64"));
}
console.log(`${shots.length} fotogramas en ${(last - first).toFixed(1)} s → ${folder}; vuelta de ${(await t.evaluate(() => window.__piloto.laps[0])).toFixed(2)} s`);
await t.browser.close();
process.exit(0);

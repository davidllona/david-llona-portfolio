// Graba la carrera del alien, el rival que siempre está: el piloto de pruebas da las tres vueltas y la carrera se guarda en alienRun.json
// node tests/e2e/grabar-alien.mjs
import fs from "node:fs";
import { open, wait } from "./common.mjs";
import { installPilot, steerPilot } from "./piloto.mjs";
import { PIT_GATE } from "../../src/worlds/cosmic/layout.js";

const prepare = (page) => page.evaluateOnNewDocument(() => localStorage.setItem("planeta-logros", JSON.stringify({ version: 1, unlocked: { "primeros-pasos": 1 }, counts: {}, sets: {} })));
const t = await open({ query: "?world=cosmic", prepare });
await t.enter();
await installPilot(t);
await t.put(PIT_GATE.x, PIT_GATE.z, { settle: 1200 });
await t.page.waitForFunction(async () => Boolean((await import("/src/worlds/cosmic/circuit/state.js")).race.enter), { timeout: 30000 });
await t.evaluate(async () => (await import("/src/worlds/cosmic/circuit/state.js")).race.enter());
await t.evaluate(() => (window.__piloto.grip = 12));
await steerPilot(t, true);
await t.page.waitForFunction(async () => (await import("/src/worlds/cosmic/circuit/state.js")).race.hud.stage === "done", { timeout: 400000, polling: 1000 });
await steerPilot(t, false);
const last = await t.evaluate(() => window.__world.circuit.run.last);
fs.writeFileSync(new URL("../../src/worlds/cosmic/circuit/alienRun.json", import.meta.url), `${JSON.stringify({ score: last.score, run: last.run })}\n`);
console.log(`carrera del alien: ${(last.score / 1000).toFixed(2)} s, ${last.run.length} caracteres`);
await wait(200);
await t.done();

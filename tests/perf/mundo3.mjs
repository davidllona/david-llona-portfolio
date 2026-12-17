// Fotogramas por segundo (sin límite) y llamadas de dibujo del mundo 3 en los mismos puntos, para comparar antes y después.
// node tests/perf/mundo3.mjs [movil]
import { open } from "../e2e/common.mjs";
import { installPilot, steerPilot } from "../e2e/piloto.mjs";
import { GARAGE_DOOR } from "../../src/worlds/cosmic/layout.js";

const POINTS = [["llegada", 0, 6.5], ["plaza", 0, -9], ["izquierda", -13, -10], ["derecha", 13, -10], ["fondo", 0, -24], ["antena", 0, -33]];
const mobile = process.argv.includes("movil");
const r = await open({ mobile, uncapped: true, query: "?world=cosmic" });
await r.enter();
const rows = [];
const measure = async (name) => {
 const fps = await r.fps(3);
 const { drawCalls, triangles } = await r.evaluate(async () => {
  await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
  return window.__world.renderer.info.render;
 });
 rows.push(`${name}: ${fps} fps, ${drawCalls} llamadas, ${Math.round(triangles / 1000)} k triángulos`);
};
for (const [name, x, z] of POINTS) {
 await r.put(x, z, { settle: 2400 });
 await measure(name);
}
// En el circuito, ya con Rapier, el coche y el piloto de pruebas dando la vuelta
await installPilot(r);
await r.put(GARAGE_DOOR.x, GARAGE_DOOR.z, { settle: 1200 });
await r.page.waitForFunction(async () => Boolean((await import("/src/worlds/cosmic/circuit/state.js")).race.enter), { timeout: 30000 });
await r.evaluate(async () => (await import("/src/worlds/cosmic/circuit/state.js")).race.enter());
await r.page.waitForFunction(async () => (await import("/src/worlds/cosmic/circuit/state.js")).race.hud.stage === "racing", { timeout: 8000 });
await steerPilot(r, true);
await new Promise((resolve) => setTimeout(resolve, 3000));
await measure("conduciendo");
console.log(`mundo 3 (${mobile ? "móvil 844 × 390 ×2" : "1440 × 900"}, sin límite)\n` + rows.join("\n"));
await r.browser.close();
process.exit(0);

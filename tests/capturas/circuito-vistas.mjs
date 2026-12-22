// Fotos del circuito al volante en varios puntos de la vuelta, con el coche lanzado: para ver el decorado y la cámara
// node tests/capturas/circuito-vistas.mjs carpeta/ [movil]
import { open, wait } from "../e2e/common.mjs";
import { installPilot, placeCar, steerPilot } from "../e2e/piloto.mjs";
import { PIT_GATE } from "../../src/worlds/cosmic/layout.js";
import { sampleAt } from "../../src/worlds/cosmic/circuit/track.js";

const folder = process.argv.slice(2).find((one) => one.includes("/")) ?? "./";
const mobile = process.argv.includes("movil");
const SPOTS = [[20, 30], [130, 38], [240, 30], [330, 22], [440, 30], [520, 34], [590, 38]];
const prepare = (page) => page.evaluateOnNewDocument(() => localStorage.setItem("planeta-logros", JSON.stringify({ version: 1, unlocked: { "primeros-pasos": 1 }, counts: {}, sets: {} })));
const t = await open({ mobile, query: "?world=cosmic", prepare });
if (mobile) await t.page.tap(".overlay__enter").catch(() => {});
await t.enter().catch(() => {});
await installPilot(t);
await t.put(PIT_GATE.x, PIT_GATE.z, { settle: 1200 });
await t.page.waitForFunction(async () => Boolean((await import("/src/worlds/cosmic/circuit/state.js")).race.enter), { timeout: 30000 });
await t.evaluate(async () => (await import("/src/worlds/cosmic/circuit/state.js")).race.enter());
await wait(5000);
for (const [s, speed] of SPOTS) {
 const one = sampleAt(s);
 await placeCar(t, { x: one.x, z: one.z, heading: one.heading, speed });
 await steerPilot(t, true);
 await wait(1500);
 await t.page.screenshot({ path: `${folder}vuelta-${s}${mobile ? "-movil" : ""}.jpg`, type: "jpeg", quality: 82 });
 await steerPilot(t, false);
}
await t.browser.close();

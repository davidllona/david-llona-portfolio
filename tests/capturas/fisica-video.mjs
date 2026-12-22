import fs from "node:fs";
import path from "node:path";
import { open } from "../e2e/common.mjs";

// Graba en fotogramas un caso de la revisión de física del mundo 3: node fisica-video.mjs caso carpeta
const [name, folder] = process.argv.slice(2);
const FPS = 25;

// Cada caso dice dónde empieza el astronauta, hacia dónde corre y cuánto rato empuja; se calcula en la página con el layout de verdad
const CASES = {
 coche: `const car = L.CARS[1];
  return { from: L.ahead(car, car.turn, -3.6, 1.98), to: car, push: 2.2, zoom: 0.3 };`,
 altavoz: `const car = L.CARS[1], gap = L.ahead(car, car.turn, 0.2, -1.2);
  return { from: L.ahead(car, car.turn, -3.2, -1.2), to: gap, push: 2.6, zoom: 0.3 };`,
 plantas: `return { from: { x: -2.1, z: -17.0 }, to: { x: -4.4, z: -18.1 }, push: 2.6, zoom: 0.3 };`,
 teseracto: `return { pocket: true, from: { x: L.POCKET.x + 0.3, z: L.POCKET.z + 1.2 }, to: { x: L.POCKET.x + 0.3, z: L.POCKET.z - 3.5 }, push: 2.4, zoom: 0.6 };`,
 geiser: `const at = L.GEYSERS[0];
  return { from: { x: at.x + 2.5, z: at.z + 2.5 }, look: { ...at, y: L.ground(at.x, at.z) + 0.6, distance: 0.42, yaw: 2.4 }, push: 0, hold: 3, zoom: 1 };`,
 palomitas: `const { POPCORN: at, BOOTH: booth } = L;
  return { from: L.ahead(at, booth.turn, -2.5, 3), look: { ...at, y: L.ground(at.x, at.z) + 0.4, distance: 0.3, yaw: Math.atan2(at.x - booth.x, at.z - booth.z) }, push: 0, hold: 10, zoom: 1 };`,
};

// Con «Primeros pasos» ya ganado no sale su aviso, que taparía al astronauta
const prepare = (page) => page.evaluateOnNewDocument(() => localStorage.setItem("planeta-logros", JSON.stringify({ version: 1, unlocked: { "primeros-pasos": 1 }, counts: {}, sets: {} })));
const t = await open({ query: "?world=cosmic&debug=colisiones", prepare });
await t.enter();
const plan = await t.evaluate(async (body) => {
 window.__layout = await import("/src/worlds/cosmic/layout.js");
 return new Function("L", body)(window.__layout);
}, CASES[name]);
// Al teseracto se llega desde el sofá: un gag forzado y la E para quedarse dentro
if (plan.pocket) {
 // El sofá guarda el plano que hubiera al sentarse y lo devuelve dentro: se espera a que acabe el de llegada
 await new Promise((resolve) => setTimeout(resolve, 5000));
 const sofa = await t.evaluate(() => { const { SOFA, ahead } = window.__layout; return ahead(SOFA, SOFA.turn, 1.2); });
 await t.put(sofa.x, sofa.z, { settle: 1200 });
 await t.evaluate(() => window.__world.sofa.next("teseracto"));
 await t.page.keyboard.press("KeyE");
 await new Promise((resolve) => setTimeout(resolve, 2600));
 await t.page.keyboard.press("KeyE");
 await t.page.waitForFunction(() => window.__world.sofa.state.inside && !window.__world.player.frozen, { timeout: 8000 });
}
await t.evaluate((at) => {
 const { player, world } = window.__world;
 player.position.set(at.x, world().height(at.x, at.z), at.z);
 player.velocity.set(0, 0, 0);
}, plan.from);
await new Promise((resolve) => setTimeout(resolve, 300));
await t.evaluate((plan) => {
 const { rig } = window.__world;
 rig.zoom = plan.zoom;
 if (plan.look) Object.assign(rig, { focus: plan.look, distance: plan.look.distance, yaw: plan.look.yaw, tilt: 0, lift: 1 });
 rig.cut = true;
}, plan);
await new Promise((resolve) => setTimeout(resolve, 600));

const cdp = await t.page.createCDPSession();
const shots = [];
cdp.on("Page.screencastFrame", ({ data, metadata, sessionId }) => {
 shots.push({ data, time: metadata.timestamp });
 cdp.send("Page.screencastFrameAck", { sessionId }).catch(() => {});
});
await cdp.send("Page.startScreencast", { format: "jpeg", quality: 82, maxWidth: 960, maxHeight: 600 });
await t.evaluate((plan) => new Promise((resolve) => {
 const { player, input } = window.__world;
 const to = plan.to ?? plan.from, dx = to.x - plan.from.x, dz = to.z - plan.from.z, length = Math.hypot(dx, dz) || 1;
 const start = performance.now();
 const tick = () => {
  const now = (performance.now() - start) / 1000;
  const pushing = now < plan.push;
  input.stick.x = pushing ? dx / length : 0;
  input.stick.y = pushing ? dz / length : 0;
  if (now < (plan.hold ?? plan.push + 0.6)) return requestAnimationFrame(tick);
  resolve(player.position.x);
 };
 requestAnimationFrame(tick);
}), plan);
await cdp.send("Page.stopScreencast");

fs.rmSync(folder, { recursive: true, force: true });
fs.mkdirSync(folder, { recursive: true });
const first = shots[0].time, last = shots.at(-1).time;
for (let i = 0, k = 0; first + i / FPS <= last; i++) {
 while (k + 1 < shots.length && shots[k + 1].time <= first + i / FPS) k++;
 fs.writeFileSync(path.join(folder, `${String(i).padStart(4, "0")}.jpg`), Buffer.from(shots[k].data, "base64"));
}
console.log(`${name}: ${shots.length} fotogramas en ${(last - first).toFixed(1)} s → ${folder}`);
await t.browser.close();

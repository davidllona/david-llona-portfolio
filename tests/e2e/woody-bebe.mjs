import { check, open, out, wait } from "./common.mjs";

// node tests/e2e/woody-bebe.mjs [rio|mar|luna|lab] [capturas]
const place = process.argv[2] ?? "mar";
const shots = process.argv.includes("capturas");
const AT = { mar: [-14, 37], rio: [28, 2], luna: [-6, -6], lab: [-3, 2] }[place];
const t = await open({ query: { luna: "?world=twisted", lab: "?world=cosmic" }[place] ?? "" });
const { page, evaluate } = t;
await t.enter();
await t.put(...AT, { settle: 0 });
// El sitio de descanso de antes del salto queda en la otra punta
await evaluate(() => (window.__world.woodyBrain.restSpot = null));
await evaluate(async () => {
 const { events } = await import("/src/experience/state.js");
 const w = window.__world, v = new w.THREE.Vector3();
 let mesh;
 w.woodyBody.traverse((node) => node.isSkinnedMesh && (mesh ??= node));
 const { skinIndex } = mesh.geometry.attributes, tip = [];
 for (let i = 0; i < skinIndex.count; i++) if (mesh.skeleton.bones[skinIndex.getX(i)].name === "tongue2") tip.push(i);
 Object.assign(w, { told: [], clips: [], laps: [], paws: [] });
 events.addEventListener("woody-act", (event) => w.told.push(event.detail.id));
 const tick = () => {
  const name = w.woodyClip(), { errand } = w.woodyBrain;
  if (w.clips.at(-1) !== name) w.clips.push(name);
  if (name === "Woody_DrinkLoop" && errand) {
   let low = Infinity;
   for (const i of tip) low = Math.min(low, mesh.getVertexPosition(i, v).applyMatrix4(mesh.matrixWorld).y);
   w.laps.push(low - errand.water.y);
   w.paws.push(w.woodyBody.position.y - w.woody.position.y);
  }
  requestAnimationFrame(tick);
 };
 tick();
});
let frame = 0;
const film = async (name) => {
 if (!shots) return;
 await evaluate(() => {
  const w = window.__world, d = w.woody.position, f = w.woody.facing, side = 2.3;
  w.film = { position: [d.x + Math.cos(f) * side - Math.sin(f) * 0.9, d.y + 0.95, d.z - Math.sin(f) * side - Math.cos(f) * 0.9], look: [d.x - Math.sin(f) * 0.3, d.y + 0.35, d.z - Math.cos(f) * 0.3], fov: 36 };
 });
 await wait(120);
 await page.screenshot({ path: `${out}bebe-${place}-${frame++}-${name}.jpg`, type: "jpeg", quality: 88 });
 await evaluate(() => (window.__world.film = null));
};
const reaches = (name, timeout = 18000) => page.waitForFunction((name) => window.__world.woodyClip() === name, { timeout }, name).then(() => true, () => false);

if (place === "lab") {
 await wait(10000);
 check(!(await evaluate(() => window.__world.clips)).some((name) => /Drink/.test(name)), "en The Cosmic Lab no hay río ni mar: no bebe");
} else {
 check(await reaches("Woody_DrinkDown"), "con el jugador quieto junto al agua, baja a beber");
 await wait(350);
 await film("baja");
 check(await reaches("Woody_DrinkLoop"), "bebe");
 for (let i = 0; i < 3; i++) {
  await wait(430);
  await film("bebe");
 }
 check(await reaches("Woody_DrinkUp"), "y levanta la cabeza");
 await wait(450);
 await film("sube");
 const { laps, paws, told } = await evaluate(() => ({ laps: window.__world.laps.slice(20), paws: window.__world.paws.slice(20), told: window.__world.told }));
 const cm = (list) => [Math.min(...list), Math.max(...list)].map((n) => +(n * 100).toFixed(1));
 const [low, high] = cm(laps), [sunk, raised] = cm(paws);
 check(low < 0.5 && low > -5 && high < 5, `la lengua toca el agua: su punta va de ${low} a ${high} cm sobre la superficie`);
 check(sunk > -5 && raised < 5, `sin despegar ni hundir las patas: de ${sunk} a ${raised} cm`);
 check(told.includes("drink"), "y queda anotado");
 await page.waitForFunction(() => window.__world.woodyBrain.mode === "follow", { timeout: 6000 }).catch(() => {});
 const inland = place === "luna" ? "KeyS" : "KeyD";
 await page.keyboard.down(inland);
 await wait(1500);
 await page.keyboard.up(inland);
 const back = await page.waitForFunction(() => window.__world.woody.position.distanceTo(window.__world.player.position) < 4, { timeout: 8000 }).then(() => true, () => false);
 check(back, "y vuelve contigo");
}
await t.done();

import { check, open, out, wait } from "./common.mjs";

// node tests/e2e/woody-caricias.mjs [mundo] [movil] [capturas]
const world = process.argv[2] ?? "living";
const mobile = process.argv.includes("movil");
const shots = process.argv.includes("capturas");
const SPOT = { living: [2, 38], twisted: null, cosmic: [-3, 2] };
const t = await open({ mobile, query: world === "living" ? "" : `?world=${world}` });
const { page, evaluate } = t;
if (mobile) await page.tap(".overlay__enter");
await t.enter().catch(() => {});
const [x, z] = SPOT[world] ?? (await evaluate(() => [window.__world.player.position.x, window.__world.player.position.z]));
await t.put(x, z, { settle: 1200 });
await evaluate(async () => {
 const { events } = await import("/src/experience/state.js");
 const w = window.__world;
 // Junto al mar se iría a beber a media prueba
 w.woodyThirst.wait = Infinity;
 w.told = [];
 w.clips = [];
 events.addEventListener("woody-act", (event) => w.told.push(event.detail.id));
 const tick = () => {
  if (w.clips.at(-1) !== w.woodyClip()) w.clips.push(w.woodyClip());
  requestAnimationFrame(tick);
 };
 tick();
});
const clip = () => evaluate(() => window.__world.woodyClip());
const told = () => evaluate(() => window.__world.told);
const hands = () => page.waitForFunction(() => !window.__world.player.gesture, { timeout: 8000 });
const press = async () => {
 await page.waitForFunction((mobile) => (mobile ? document.querySelector(".touch__action") : /Acariciar|barriga/.test(window.__world.ui3d.hint?.text ?? "")), { timeout: 8000 }, mobile);
 if (mobile) {
  const [px, py] = await t.center(".touch__action");
  await page.touchscreen.tap(px, py);
 } else await page.keyboard.press("KeyE");
};
const reaches = (name) => page.waitForFunction((name) => window.__world.woodyClip() === name, { timeout: 9000 }, name).then(() => true, () => false);
let frame = 0;
const film = async (name) => {
 if (!shots) return;
 await evaluate(() => {
  const w = window.__world, d = w.woody.position, f = w.woody.facing;
  const sx = Math.cos(f), sz = -Math.sin(f);
  w.film = { position: [d.x + sx * 3.4 - Math.sin(f) * 0.6, d.y + 1.5, d.z + sz * 3.4 - Math.cos(f) * 0.6], look: [d.x - Math.sin(f) * 0.4, d.y + 0.55, d.z - Math.cos(f) * 0.4], fov: 38 };
 });
 await wait(120);
 await page.screenshot({ path: `${out}caricias-${world}-${frame++}-${name}.jpg`, type: "jpeg", quality: 88 });
 await evaluate(() => (window.__world.film = null));
};

await press();
check(await reaches("Woody_PetHappy"), "la primera caricia le gusta: PetHappy");
await wait(700);
await film("primera");
await hands();
await press();
check(await reaches("Woody_LeanIn"), "si sigues, se apoya: LeanIn");
await wait(1000);
await film("se-apoya");
await hands();
await press();
check(await reaches("Woody_RollOver"), "si sigues más, se tumba y rueda");
await wait(500);
await film("rueda");
check(await reaches("Woody_BellyUp"), "y se queda panza arriba");
await wait(900);
const before = await told();
check(!before.includes("belly"), "panza arriba sin rascarle todavía no cuenta");
await evaluate(() => (window.__world.petHand = null));
await press();
const gaps = await evaluate(
 () =>
  new Promise((done) => {
   const w = window.__world, T = w.THREE, list = [], v = new T.Vector3(), start = performance.now();
   let mesh;
   w.woodyBody.traverse((node) => node.isSkinnedMesh && (mesh ??= node));
   // Solo el tronco: las patas cuelgan por encima y se mecen
   const { skinIndex, skinWeight } = mesh.geometry.attributes, trunk = [];
   for (let i = 0; i < skinIndex.count; i++) {
    let main = 0;
    for (let k = 1; k < 4; k++) if (skinWeight.getComponent(i, k) > skinWeight.getComponent(i, main)) main = k;
    if (/^(hips|spine|chest)$/.test(mesh.skeleton.bones[skinIndex.getComponent(i, main)].name)) trunk.push(i);
   }
   const tick = () => {
    const hand = w.petHand;
    if (hand && w.astroClip() === "Astro_PetWoody" && hand.weight > 0.97) {
     const palm = new T.Vector3(...hand.palm);
     let top = -Infinity;
     for (const i of trunk) {
      mesh.getVertexPosition(i, v).applyMatrix4(mesh.matrixWorld);
      if (Math.hypot(v.x - palm.x, v.z - palm.z) < 0.09) top = Math.max(top, v.y);
     }
     if (top > -Infinity) list.push(palm.y - top);
    }
    if (performance.now() - start > 1900) done(list);
    else setTimeout(tick, 80);
   };
   tick();
  }),
);
await film("panza");
const range = gaps.map((gap) => +(gap * 100).toFixed(1));
check(gaps.length > 4 && Math.min(...gaps) > -0.03 && Math.max(...gaps) < 0.13, `la mano le rasca la barriga: de ${Math.min(...range)} a ${Math.max(...range)} cm`);
for (let i = 0; i < 2; i++) {
 await hands();
 await press();
}
check((await clip()) === "Woody_BellyUp", "mientras le rascas, ahí sigue");
check(await reaches("Woody_RollBack"), "al parar, se da la vuelta");
await wait(500);
await film("vuelta");
check((await reaches("Woody_WakeUp")) && (await reaches("Woody_Shake")), "se levanta y se sacude");
await wait(450);
await film("sacudida");
await wait(1500);
const all = await told();
check(["lean", "belly", "shake"].every((id) => all.includes(id)), `y todo queda anotado: ${all.join(", ")}`);
const order = await evaluate(() => window.__world.clips.map((name) => name.replace("Woody_", "")).join(" → "));
console.log("     ", order);

if (!mobile && world === "living") {
 await evaluate(() => (window.__world.told.length = 0));
 await press();
 await reaches("Woody_PetHappy");
 await hands();
 await press();
 await reaches("Woody_LeanIn");
 await page.waitForFunction(() => window.__world.told.includes("lick"), { timeout: 9000 }).catch(() => {});
 check((await told()).includes("lick"), "si paras ahí, te da un lametón");

 await wait(1500);
 await evaluate(async () => (await import("/src/experience/state.js")).emit("guide", { to: "cohete" }));
 await wait(300);
 await page.keyboard.press("KeyE");
 await wait(500);
 check((await t.woody()).mode === "guide" && !/Pet|Lean/.test(await clip()), `guiando no se para a que le acaricien (${await clip()})`);
 await evaluate(async () => (await import("/src/experience/state.js")).emit("guide", {}));

 await t.put(x, z, { settle: 800 });
 await evaluate(() => Object.assign(window.__world, { told: Object.assign(window.__world.told, { length: 0 }) }).woodyActs && (window.__world.woodyActs.roll = 0));
 await page.waitForFunction(() => window.__world.woodyClip() === "Woody_Revolcon", { timeout: 40000 }).catch(() => {});
 check((await clip()) === "Woody_Revolcon", "si llevas un rato quieto, se revuelca él solo");
 await wait(1300);
 await film("revolcon");
 await page.keyboard.down("KeyA");
 await wait(1600);
 await page.keyboard.up("KeyA");
 await page.waitForFunction(() => !window.__world.woodyActs.name, { timeout: 9000 });
 await page.waitForFunction(() => window.__world.woodyBrain.posture !== "lie" && window.__world.woody.position.distanceTo(window.__world.player.position) < 4, { timeout: 9000 }).catch(() => {});
 const w = await t.woody(), p = await t.pos();
 check(w.posture !== "lie" && Math.hypot(w.x - p.x, w.z - p.z) < 5, `y luego vuelve contigo (${w.posture}, a ${Math.hypot(w.x - p.x, w.z - p.z).toFixed(1)} m)`);
}
await t.done();

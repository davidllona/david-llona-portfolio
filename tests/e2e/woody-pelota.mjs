import { check, open, out, wait } from "./common.mjs";

// node tests/e2e/woody-pelota.mjs [mundo] [movil] [capturas]
const world = process.argv[2] ?? "living";
const mobile = process.argv.includes("movil");
const shots = process.argv.includes("capturas");
const SPOT = { living: [2, 26], twisted: null, cosmic: [-3, 2] };
const t = await open({ mobile, query: world === "living" ? "" : `?world=${world}` });
const { page, evaluate } = t;
if (mobile) await page.tap(".overlay__enter");
await t.enter().catch(() => {});
if (SPOT[world]) await t.put(...SPOT[world], { settle: 700 });
await evaluate(async () => {
 const { events } = await import("/src/experience/state.js");
 const w = window.__world;
 Object.assign(w, { told: [], clips: [], jumps: [] });
 events.addEventListener("woody-act", (event) => w.told.push(event.detail.id));
 let last = null, node = null;
 const tick = () => {
  if (w.clips.at(-1) !== w.woodyClip()) w.clips.push(w.woodyClip());
  node ??= w.scene.getObjectByName("pelota de Woody");
  const now = performance.now();
  if (node?.visible) {
   const at = node.position.clone();
   if (last && now - last.now < 60) w.jumps.push({ speed: at.distanceTo(last.at) / Math.max(0.012, (now - last.now) / 1000), step: at.distanceTo(last.at), phase: w.woodyBall.phase, of: w.woodyBall.step });
   last = { at, now };
  } else last = null;
  requestAnimationFrame(tick);
 };
 tick();
});
const state = () => evaluate(() => {
 const w = window.__world, { step, phase, position } = w.woodyBall, p = w.player.position;
 return { step, phase, away: Math.hypot(position.x - p.x, position.z - p.z), up: position.y - w.world().height(position.x, position.z), mode: w.woodyBrain.mode, clip: w.woodyClip() };
});
const told = () => evaluate(() => window.__world.told);
const until = (fn, timeout = 22000) => page.waitForFunction(fn, { timeout }).then(() => true, () => false);
const toss = async () => {
 await until(() => !window.__world.player.gesture && !window.__world.woodyBall.step);
 if (mobile) {
  const [x, y] = await t.center(".touch__ball");
  await page.touchscreen.tap(x, y);
 } else await page.keyboard.press("KeyF");
 return until(() => window.__world.woodyBall.step, 1500);
};
let frame = 0;
const film = async (name) => {
 if (!shots) return;
 await evaluate(() => {
  const w = window.__world, d = w.woody.position, f = w.woody.facing;
  w.film = { position: [d.x + Math.cos(f) * 3.2 - Math.sin(f) * 0.8, d.y + 1.3, d.z - Math.sin(f) * 3.2 - Math.cos(f) * 0.8], look: [d.x - Math.sin(f) * 0.4, d.y + 0.65, d.z - Math.cos(f) * 0.4], fov: 40 };
 });
 await page.screenshot({ path: `${out}pelota-${world}-${String(frame++).padStart(2, "0")}-${name}.jpg`, type: "jpeg", quality: 86 });
 await evaluate(() => (window.__world.film = null));
};

check(await toss(), mobile ? "el botón la lanza" : "la F la lanza");
await until(() => window.__world.woodyBall.phase === "air");
await film("sale");
await until(() => ["pick", "leap"].includes(window.__world.woodyBall.step));
await wait(420);
await film("la-coge");
check(await until(() => window.__world.woodyBall.step === "return"), "la coge con la boca");
await wait(500);
await film("vuelve");
check((await state()).phase === "mouth", `y vuelve con ella (${(await state()).clip})`);
check(await until(() => window.__world.woodyBall.step === "drop"), "se para delante");
await wait(330);
await film("la-suelta");
check(await until(() => !window.__world.woodyBall.step), "y la suelta");
await wait(500);
await film("jadea");
const end = await state();
check(end.phase === "ground" && end.away < 1.9 && end.up < 0.35, `a tus pies: a ${end.away.toFixed(2)} m`);
check(await evaluate(() => window.__world.woodyLayer("mouth") === "Woody_Pant"), "y jadea");
let got = await told();
check(got.includes("throw") && got.includes("fetch"), `queda anotado: ${got.join(", ")}`);

let tries = 0;
while (!got.includes("catch") && tries < 9) {
 tries += 1;
 if (!(await toss())) break;
 await until(() => ["pick", "leap"].includes(window.__world.woodyBall.step));
 if ((await state()).step === "leap") {
  for (let i = 0; i < 4; i++) {
   await wait(60);
   await film("salta");
  }
 }
 await until(() => !window.__world.woodyBall.step);
 got = await told();
}
check(got.includes("catch"), `alguna la coge al vuelo (${got.filter((id) => id === "throw").length} lanzamientos)`);
const worst = await evaluate(() => window.__world.jumps.filter((one) => one.phase !== "hand" && one.step > 0.12).sort((a, b) => b.speed - a.speed)[0] ?? { speed: 0, step: 0 });
check(worst.speed < 24, `sin saltos: lo más rápido, ${worst.speed.toFixed(1)} m/s (${(worst.step * 100).toFixed(0)} cm en un fotograma, ${worst.phase}/${worst.of})`);
console.log("     ", await evaluate(() => window.__world.clips.map((name) => name.replace("Woody_", "")).join(" → ")));

if (!mobile && world === "living") {
 await evaluate(async () => (await import("/src/experience/state.js")).emit("guide", { to: "cohete" }));
 await wait(200);
 check(!(await toss()), "guiando no se lanza");
 await evaluate(async () => (await import("/src/experience/state.js")).emit("guide", {}));
}
await t.done();

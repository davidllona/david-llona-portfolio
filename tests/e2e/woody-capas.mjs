import { check, open, wait } from "./common.mjs";

const t = await open();
const { page, evaluate } = t;
await t.enter();

const watch = (group, seconds, { until = null, awake = false } = {}) =>
 evaluate(
  (group, seconds, until, awake) =>
   new Promise((done) => {
    const w = window.__world, seen = [], start = performance.now();
    const tick = () => {
     if (awake) w.woodyBrain.rest = 0;
     const name = w.woodyLayer(group), at = (performance.now() - start) / 1000;
     if (name !== seen.at(-1)?.name) seen.push({ name, at, clip: w.woodyClip() });
     if (at > seconds || (until && name === until)) done(seen);
     else requestAnimationFrame(tick);
    };
    tick();
   }),
  group,
  seconds,
  until,
  awake,
 );

const blinks = (await watch("eyes", 22, { awake: true })).filter((one) => one.name === "Woody_Blink").map((one) => one.at);
const gaps = blinks.slice(1).map((at, i) => at - blinks[i]).filter((gap) => gap > 1);
check(blinks.length >= 3 && gaps.every((gap) => gap > 2.8 && gap < 7.8) && new Set(gaps.map((gap) => gap.toFixed(1))).size === gaps.length, `parpadea a ratos irregulares: ${gaps.map((gap) => gap.toFixed(1)).join(", ")} s`);

const lid = () => evaluate(() => { let bone; window.__world.woodyBody.traverse((node) => node.name === "eyelid_upL" && (bone = node)); return bone.quaternion.toArray(); });
const open_ = await lid();
await page.waitForFunction(() => window.__world.woodyClip() === "Woody_Sleep", { timeout: 40000 });
await wait(1500);
const asleep = await watch("eyes", 9);
const shut = await lid();
check(asleep.every((one) => one.name === null), "dormido no parpadea");
check(2 * Math.acos(Math.min(1, Math.abs(open_.reduce((sum, v, i) => sum + v * shut[i], 0)))) > 0.5, "dormido tiene los ojos cerrados");

await evaluate(() => (window.__world.woodyFace.effort = 0.9));
check((await watch("mouth", 2)).every((one) => one.name !== "Woody_Pant"), "dormido tampoco jadea");

await t.put(2, 26, { settle: 300 });
await evaluate(() => (window.__world.woodyFace.effort = 0));
await page.keyboard.down("ShiftLeft");
for (const key of ["KeyD", "KeyW", "KeyA", "KeyS", "KeyD", "KeyW", "KeyA", "KeyS"]) {
 await page.keyboard.down(key);
 await wait(900);
 await page.keyboard.up(key);
}
await page.keyboard.up("ShiftLeft");
const effort = await evaluate(() => window.__world.woodyFace.effort);
const pant = await watch("mouth", 8, { until: "Woody_Pant", awake: true });
check(pant.at(-1).name === "Woody_Pant", `después de correr jadea (cansancio ${effort.toFixed(2)})`);
const calm = await watch("mouth", 9, { awake: true });
const closed = calm.find((one) => one.name === null)?.at ?? Infinity;
check(closed < 6.5 && calm.at(-1).name === null, `unos segundos y cierra la boca (a los ${closed.toFixed(1)} s)`);
check((await watch("mouth", 14, { awake: true })).every((one) => one.name === null), "en reposo la lleva cerrada");
await t.done();

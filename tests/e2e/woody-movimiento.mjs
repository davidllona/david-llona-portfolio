import { open, check, wait } from "./common.mjs";

// Cómo se mueve Woody: gira con las patas, no de golpe, y se sacude en onda
const t = await open({ query: "?hora=12:00" });
const { page, evaluate } = t;
await t.enter();
await t.put(3, 26, { settle: 1500 });
await evaluate(() => {
 const w = window.__world;
 w.woodyActs.roll = w.woodyThirst.wait = Infinity;
 w.track = [];
 let last = performance.now();
 const tick = (now) => {
  w.track.push({ dt: (now - last) / 1000, clip: w.woodyClip(), yaw: w.woodyBody.rotation.y });
  last = now;
  requestAnimationFrame(tick);
 };
 requestAnimationFrame(tick);
});

const circled = await evaluate(async () => {
 const w = window.__world, centre = w.woody.position.clone();
 Object.assign(w.woodyBrain, { posture: "stand", rest: 0 });
 const from = Math.atan2(w.player.position.x - centre.x, w.player.position.z - centre.z);
 w.track.length = 0;
 for (let i = 0; i <= 100; i++) {
  const angle = from + (i / 100) * Math.PI * 1.4;
  w.player.position.x = centre.x + Math.sin(angle) * 2;
  w.player.position.z = centre.z + Math.cos(angle) * 2;
  w.woodyBrain.rest = 0;
  await new Promise((resolve) => setTimeout(resolve, 33));
 }
 return w.track.splice(0);
});
check(circled.some(({ clip }) => /^Woody_Turn(Left|Right)$/.test(clip)), "si lo rodeas, se vuelve dando pasos en el sitio");

await page.keyboard.down("KeyW");
await wait(1800);
await page.keyboard.up("KeyW");
await page.keyboard.down("KeyS");
await wait(1800);
await page.keyboard.up("KeyS");
const run = await evaluate(() => window.__world.track.splice(0));
let fastest = 0;
[circled, run].forEach((track) =>
 track.slice(1).forEach(({ dt, yaw }, i) => {
  const turned = yaw - track[i].yaw;
  if (dt > 0.008 && dt < 0.05) fastest = Math.max(fastest, Math.abs(Math.atan2(Math.sin(turned), Math.cos(turned))) / dt);
 }),
);
check(fastest < 8.7, `nunca gira de golpe: como mucho a ${((fastest * 180) / Math.PI).toFixed(0)}°/s`);

const shake = await evaluate(async () => {
 const w = window.__world, bones = ["head", "chest", "hips", "frontpawL"].map((name) => w.woodyBody.getObjectByName(name));
 const pose = async (at) => {
  w.woodyStill = { clip: "Woody_Shake", at };
  await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
  return bones.map((bone) => ({ turn: bone.getWorldQuaternion(bone.quaternion.clone()), at: bone.getWorldPosition(bone.position.clone()) }));
 };
 const rest = await pose(0), list = [];
 for (let i = 1; i < 60; i++) list.push((await pose(i / 60)).map((one, k) => ({ turned: one.turn.angleTo(rest[k].turn), slid: one.at.distanceTo(rest[k].at) })));
 w.woodyStill = null;
 return list;
});
const most = (k, key) => Math.max(...shake.map((pose) => pose[k][key]));
check(most(0, "turned") > most(1, "turned") && most(1, "turned") > most(2, "turned"), "al sacudirse manda la cabeza y el lomo la sigue, cada vez menos");
check(most(3, "slid") < 0.06, `con las patas plantadas (${(most(3, "slid") * 100).toFixed(1)} cm)`);
await t.done();

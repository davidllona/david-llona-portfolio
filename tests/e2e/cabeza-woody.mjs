import { open, check, wait } from "./common.mjs";

const t = await open();
await t.enter();
await t.put(-5.2, 0.3, { withWoody: false, settle: 600 });
await t.evaluate(() => {
 const w = window.__world;
 w.woody.position.set(-5.2, w.world().height(-5.2, 2.3), 2.3);
 w.woody.facing = 0;
});
await wait(1500);

const record = (fast) =>
 t.evaluate(
  (fast) =>
   new Promise((resolve) => {
    const w = window.__world, out = [];
    const from = performance.now();
    const step = () => {
     const time = (performance.now() - from) / 1000;
     const angle = fast ? time * 2.4 : Math.PI - 0.9 + Math.sin(time * 0.9) * 0.8;
     const reach = fast ? 4 : 2.6;
     const x = w.woody.position.x - Math.sin(angle) * reach, z = w.woody.position.z - Math.cos(angle) * reach;
     w.player.position.set(x, w.world().height(x, z), z);
     w.player.velocity.set(fast ? 6 : 0, 0, 0);
     w.woody.post = { x: w.woody.position.x, z: w.woody.position.z, look: w.player.position };
     out.push(w.woodyLook ?? 0);
     if (time < 9) requestAnimationFrame(step);
     else {
      w.woody.post = null;
      resolve(out);
     }
    };
    step();
   }),
  fast,
 );

for (const [name, fast] of [["despacio, a su lado", false], ["corriendo a su alrededor", true]]) {
 const samples = await record(fast);
 let reversals = 0, jumps = 0, biggest = 0;
 for (let i = 2; i < samples.length; i++) {
  const a = samples[i] - samples[i - 1], b = samples[i - 1] - samples[i - 2];
  if (Math.abs(a) > 0.002 && Math.abs(b) > 0.002 && Math.sign(a) !== Math.sign(b)) reversals += 1;
  biggest = Math.max(biggest, Math.abs(a));
  if (Math.abs(a) > 0.06) jumps += 1;
 }
 const seconds = 9;
 check(reversals <= seconds * 1.5 && jumps === 0, `${name}: la cabeza de Woody gira sin vaivenes (${reversals} cambios de sentido en ${seconds} s, ${jumps} saltos, mayor paso ${biggest.toFixed(3)} rad)`);
 check(Math.max(...samples.map(Math.abs)) <= 0.56, `${name}: dentro del límite natural (${Math.max(...samples.map(Math.abs)).toFixed(2)} rad por hueso)`);
}
const { SCATTER } = await import("../../src/worlds/living/layout.js");
const lamp = SCATTER.lanterns.reduce((best, one) => (Math.hypot(one.x, one.z - 3) < Math.hypot(best.x, best.z - 3) ? one : best));
const settle = await t.evaluate(
 ({ x, z }) =>
  new Promise((resolve) => {
   const w = window.__world, turns = [];
   w.player.position.set(x + 0.75, w.world().height(x + 0.75, z), z + 0.2);
   w.woody.position.set(x - 3, w.world().height(x - 3, z + 2), z + 2);
   const from = performance.now();
   let last = null;
   const step = () => {
    const facing = w.woody.facing;
    if (last !== null) turns.push(Math.atan2(Math.sin(facing - last), Math.cos(facing - last)));
    last = facing;
    if (performance.now() - from < 7000) requestAnimationFrame(step);
    else resolve({ turns, gap: Math.hypot(w.woody.position.x - x, w.woody.position.z - z) });
   };
   step();
  }),
 lamp,
);
let flips = 0;
for (let i = 1; i < settle.turns.length; i++) if (Math.abs(settle.turns[i]) > 0.01 && Math.abs(settle.turns[i - 1]) > 0.01 && Math.sign(settle.turns[i]) !== Math.sign(settle.turns[i - 1])) flips += 1;
check(flips <= 6, `junto a una farola, Woody llega y se coloca sin bandazos del cuerpo (${flips} cambios de sentido del giro en 7 s)`);
check(settle.gap > 0.5, `y no se mete en la farola (queda a ${settle.gap.toFixed(2)} m del poste)`);
await t.done();

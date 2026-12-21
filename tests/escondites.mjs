// Halloween: que las calabazas escondidas, las de los caminos y las de las puertas se alcancen andando desde la salida de cada mundo.
// node tests/escondites.mjs
globalThis.window = { location: { search: "" } };
const { moveAgent, within } = await import("../src/worlds/collision.js");
const { SPOTS } = await import("../src/worlds/halloween/spots.js");
const { default: twisted } = await import("../src/worlds/twisted/layout.js");
const { default: cosmic } = await import("../src/worlds/cosmic/layout.js");
const { living } = await import("../src/worlds/living/layout.js");
const { CARVED } = await import("../src/worlds/twisted/halloween/places.js");
const { DOORSTEPS } = await import("../src/worlds/living/halloween/places.js");

const STEP = 0.35, REACH = 1.2, CLIMB = 1.2;
let failures = 0;
const check = (ok, text) => {
 if (!ok) failures += 1;
 console.log(`${ok ? "OK   " : "FALLO"} ${text}`);
};

function reachable(world) {
 const key = ({ x, z }) => `${Math.round(x / STEP)},${Math.round(z / STEP)}`;
 const start = { ...world.spawn, y: world.height(world.spawn.x, world.spawn.z) };
 const seen = new Map([[key(start), start]]), queue = [start];
 while (queue.length) {
  const from = queue.pop();
  for (let k = 0; k < 8; k++) {
   const to = { ...from };
   moveAgent(world, to, Math.cos((k * Math.PI) / 4) * STEP, Math.sin((k * Math.PI) / 4) * STEP);
   to.y = world.height(to.x, to.z);
   if (Math.abs(to.y - from.y) > CLIMB || seen.has(key(to))) continue;
   seen.set(key(to), to);
   queue.push(to);
  }
 }
 return [...seen.values()];
}

check(SPOTS.twisted.length === 9 && SPOTS.living.length === 2 && SPOTS.cosmic.length === 2, "13 escondites: 9, 2 y 2");
const extra = { twisted: CARVED, living: DOORSTEPS, cosmic: [] };
for (const [name, world] of Object.entries({ twisted, living, cosmic })) {
 const spots = [...SPOTS[name].map(([x, z], i) => ({ x, z, label: `escondite ${i + 1}`, r: 0.16 })), ...extra[name].map((one, i) => ({ ...one, label: `calabaza grande ${i + 1}`, r: 0.3 * one.scale }))];
 const inside = spots.filter((one) => world.colliders.some((c) => c.active !== false && within(c, one.x, one.z, c.r + one.r * 0.5)));
 check(!inside.length, `${name}: ninguna metida en un obstáculo ${inside.map((one) => one.label).join(", ")}`);
 world.colliders.push(...spots.map(({ x, z, r }) => ({ x, z, r })));
 const ground = reachable(world);
 for (const one of spots) {
  const y = world.height(one.x, one.z), near = ground.filter((p) => Math.hypot(p.x - one.x, p.z - one.z) < REACH && Math.abs(p.y - y) < 1);
  check(near.length >= 6, `${name}, ${one.label} (${one.x.toFixed(1)}, ${one.z.toFixed(1)}): ${near.length} sitios donde ponerse al lado`);
 }
 const zones = (world.guide ? Object.entries(world.guide.nodes) : []).filter(([, [x, z]]) => !ground.some((p) => Math.hypot(p.x - x, p.z - z) < 1.2)).map(([id]) => id);
 check(!zones.length, `${name}: las calabazas no cortan el paso a ningún sitio de la guía ${zones.join(", ")}`);
}
process.exit(failures ? 1 : 0);

// Recorre un mundo a pie sobre una rejilla, sin navegador, y busca bolsillos: sitios a los que se llega andando
// y de los que no se sale avanzando en al menos tres de las cuatro direcciones. El agua honda no cuenta como pared
// node tests/bolsillos.mjs [living|cosmic|twisted] [--lista]
// node tests/bolsillos.mjs living --tapar   cierra los que queden con topes pequeños y los deja en plugs.js del mundo
import fs from "node:fs";
import { pathToFileURL } from "node:url";
import { PLAYER_RADIUS, moveAgent, pushOut } from "../src/worlds/collision.js";

const CELL = 0.2, STEP = 0.08, WALK = 2.4, ESCAPE = 1.1;
const DIRECTIONS = [[1, 0], [-1, 0], [0, 1], [0, -1]];
const key = (i, j) => i * 8192 + j;
const at = (i, j) => ({ x: i * CELL, z: j * CELL });

const centre = (pocket) => pocket.reduce((sum, p) => [sum[0] + p[0] / pocket.length, sum[1] + p[1] / pocket.length], [0, 0]);

export function findPockets(world) {
 function stand(x, z) {
  const spot = { x, y: world.height(x, z), z };
  if (world.blocked(x, z, spot.y)) return null;
  for (let pass = 0; pass < 4 && pushOut(world, spot, PLAYER_RADIUS); pass++);
  return Math.hypot(spot.x - x, spot.z - z) < 0.02 ? spot : null;
 }
 // La orilla no es una pared: quien se para porque delante cubre el agua no está encerrado
 const wades = (x, z) => world.waterLevel !== undefined && world.height(x, z) < world.waterLevel - 0.4;
 function walk(from, dx, dz, length) {
  const position = { ...from };
  for (let done = 0; done < length; done += STEP) {
   moveAgent(world, position, dx * STEP, dz * STEP);
   position.y = world.height(position.x, position.z);
  }
  return position;
 }

 const start = [Math.round(world.spawn.x / CELL), Math.round(world.spawn.z / CELL)];
 const reached = new Set([key(...start)]);
 const queue = [start];
 while (queue.length) {
  const [i, j] = queue.pop();
  const here = { ...at(i, j), y: 0 };
  here.y = world.height(here.x, here.z);
  for (const [di, dj] of DIRECTIONS) {
   const next = key(i + di, j + dj);
   if (reached.has(next)) continue;
   const target = at(i + di, j + dj);
   if (!stand(target.x, target.z)) continue;
   const arrived = walk(here, di, dj, CELL);
   if (Math.hypot(arrived.x - target.x, arrived.z - target.z) > CELL * 0.5) continue;
   reached.add(next);
   queue.push([i + di, j + dj]);
  }
 }

 // Solo se prueba a andar desde donde hay algo cerca en dos direcciones o más: en campo abierto no hay bolsillo posible
 const hemmed = (i, j) => DIRECTIONS.filter(([di, dj]) => [1, 2, 3, 4, 5, 6].some((n) => !reached.has(key(i + di * n, j + dj * n)))).length >= 2;
 const trapped = [];
 for (const cell of reached) {
  const i = Math.round(cell / 8192), j = cell - i * 8192;
  if (!hemmed(i, j)) continue;
  const from = { ...at(i, j), y: 0 };
  from.y = world.height(from.x, from.z);
  let shut = 0;
  for (const [dx, dz] of DIRECTIONS) {
   const end = walk(from, dx, dz, WALK);
   if (Math.hypot(end.x - from.x, end.z - from.z) < ESCAPE && !wades(end.x + dx * 0.4, end.z + dz * 0.4)) shut += 1;
  }
  if (shut >= 3) trapped.push([from.x, from.z]);
 }

 const pockets = [];
 for (const point of trapped) {
  const near = pockets.find((pocket) => pocket.some((other) => Math.hypot(other[0] - point[0], other[1] - point[1]) < CELL * 2.5));
  if (near) near.push(point);
  else pockets.push([point]);
 }
 return { reached: reached.size, pockets: pockets.map((points) => ({ centre: centre(points), points })) };
}

// Un tope por bolsillo, del tamaño justo para que no quepa nadie; si al cerrarlo aparece otro al lado, otra vuelta
function plug(world, file) {
 const plugs = world.colliders.filter((one) => one.plug);
 const round = (value) => Math.round(value * 100) / 100;
 for (let pass = 0; pass < 12; pass++) {
  const { pockets } = findPockets(world);
  console.log(`   vuelta ${pass + 1}: ${pockets.length} bolsillos, ${plugs.length} topes`);
  if (!pockets.length) break;
  for (const { centre: [x, z], points } of pockets) {
   const grown = plugs.find((one) => Math.hypot(one.x - x, one.z - z) < 0.25);
   if (grown) {
    grown.r = round(Math.min(0.9, grown.r + 0.15));
    continue;
   }
   const reach = Math.max(...points.map((point) => Math.hypot(point[0] - x, point[1] - z)));
   const one = { x: round(x), z: round(z), r: round(Math.min(0.7, Math.max(0.1, reach - 0.3))), plug: true };
   plugs.push(one);
   world.colliders.push(one);
  }
 }
 fs.writeFileSync(file, `export const PLUGS = [\n${plugs.map(({ x, z, r }) => ` ${JSON.stringify({ x, z, r })},`).join("\n")}\n];\n`);
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
 const name = process.argv.slice(2).find((arg) => !arg.startsWith("--")) ?? "living";
 const listed = process.argv.includes("--lista");
 const module = await import(`../src/worlds/${name}/layout.js`);
 const world = module.default ?? module[name];
 if (process.argv.includes("--tapar")) plug(world, new URL(`../src/worlds/${name}/plugs.js`, import.meta.url));
 const found = findPockets(world), { reached } = found;
 // Un mundo puede declarar rincones que se dejan a propósito (NOOKS): no cuentan
 const nooks = module.NOOKS ?? [];
 const pockets = found.pockets.filter(({ centre: [x, z] }) => !nooks.some((nook) => Math.hypot(nook.x - x, nook.z - z) < nook.r));
 const ok = pockets.length === 0;
 console.log(`${ok ? "OK " : "MAL"} ${world.name}: ${reached} puntos alcanzables a pie (rejilla de ${CELL} m), ${pockets.length} bolsillos`);
 if (!ok || listed) for (const pocket of pockets) console.log(`     (${pocket.centre.map((v) => v.toFixed(1)).join(", ")}) · ${pocket.points.length} punto(s)`);
 process.exit(ok ? 0 : 1);
}

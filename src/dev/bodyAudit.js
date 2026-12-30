import * as THREE from "three";
import { within } from "../worlds/collision";
import { LIE, SIT, WOODY_RADIUS, floorRoom, roomFor } from "../characters/WoodyBrain";
import { drinkFrom } from "../characters/woodyDrink";
import { planThrow } from "../characters/fetch";

const w = window.__world;
const PAWS = 0.42, PITCH = 0.55, WADE = 0.24;
const YAWS = Array.from({ length: 8 }, (_, i) => (i / 8) * Math.PI * 2);
const DRINK_YAWS = Array.from({ length: 12 }, (_, i) => (i / 12) * Math.PI * 2);
// Cuántos puntos de la piel tienen que estar dentro de algo para contarlo: un mechón que roza no es atravesar
const THROUGH = 4;
// La pelota para entre dos nudos de la rejilla: vale que Woody alcance cualquiera de los de al lado
const AROUND = [[0, 0], [0.5, 0], [-0.5, 0], [0, 0.5], [0, -0.5]];
const SUNK = 0.12, AFLOAT = 0.12, WET = 0.03;
// Lo que el suelo que se ve puede separarse del que se pisa: la malla del terreno es de triángulos de un metro y hay bordillos de un palmo
const STEP_UP = 0.2, STEP_DOWN = 0.2, FLUSH = 0.05;
const FEET = [[0, 0], [0.12, 0], [-0.12, 0], [0, 0.12], [0, -0.12]];
const ray = new THREE.Raycaster(), from = new THREE.Vector3(), down = new THREE.Vector3(0, -1, 0);

function reach(world, start, step, extent, radius, agent) {
 const n = Math.round((extent * 2) / step) + 1, at = (i) => -extent + i * step;
 const free = (x, z) => !world.colliders.some((c) => c.active !== false && within(c, x, z, c.r + radius - 0.02));
 const reached = new Uint8Array(n * n), queue = [Math.round((start[0] + extent) / step) + Math.round((start[1] + extent) / step) * n], points = [];
 reached[queue[0]] = 1;
 while (queue.length) {
  const cell = queue.pop(), i = cell % n, j = (cell - i) / n;
  points.push([at(i), at(j)]);
  const fromY = world.height(at(i), at(j));
  for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
   const a = i + di, b = j + dj;
   if (a < 0 || b < 0 || a >= n || b >= n || reached[a + b * n] || world.blocked(at(a), at(b), fromY, agent) || !free(at(a), at(b))) continue;
   reached[a + b * n] = 1;
   queue.push(a + b * n);
  }
 }
 return { points, has: (x, z) => reached[Math.round((x + extent) / step) + Math.round((z + extent) / step) * n] === 1 };
}

function tiles({ grid, cell, extent, wide }, size = 0.5) {
 const set = new Set();
 for (const key of grid.keys()) set.add(`${Math.floor(((key % wide) * cell - extent) / size)},${Math.floor((Math.floor(key / wide) * cell - extent) / size)}`);
 return (x, z, around) => {
  for (let i = Math.floor((x - around) / size); i <= Math.floor((x + around) / size); i++) for (let j = Math.floor((z - around) / size); j <= Math.floor((z + around) / size); j++) if (set.has(`${i},${j}`)) return true;
  return false;
 };
}

const thin = (points, cell) => {
 const seen = new Set();
 return points.filter((p) => {
  const key = p.map((v) => Math.round(v / cell)).join();
  return !seen.has(key) && seen.add(key);
 });
};
const soles = (points) => {
 const lowest = new Map();
 for (const p of points) {
  if (p[1] > 0.1) continue;
  const key = `${Math.round(p[0] / 0.14)},${Math.round(p[2] / 0.14)}`;
  if (!lowest.has(key) || lowest.get(key)[1] > p[1]) lowest.set(key, p);
 }
 return [...lowest.values()];
};

export function stance(world, x, z, yaw) {
 const ax = -Math.sin(yaw), az = -Math.cos(yaw);
 const front = world.height(x + ax * PAWS, z + az * PAWS), rear = world.height(x - ax * PAWS, z - az * PAWS);
 return { y: Math.max((front + rear) / 2, world.height(x, z)), pitch: Math.max(-PITCH, Math.min(PITCH, Math.atan2(front - rear, PAWS * 2))) };
}

export function audit({ clouds, start, step = 0.5, extent = 50, anywhere = false, floorIds = [], box = null, parts = ["astro", "rest", "floor", "drink", "ball"] }) {
 const real = w.world(), probe = w.probe, began = performance.now();
 // La altura del terreno se pide cientos de millones de veces: se guarda en una malla de 10 cm y se interpola
 const CELL = 0.1, SIDE = Math.ceil((extent + 2) * 2 / CELL) + 2, heights = new Float32Array(SIDE * SIDE).fill(NaN), depths = new Float32Array(SIDE * SIDE).fill(NaN);
 const corner = (i, j) => {
  const k = i + j * SIDE;
  if (Number.isNaN(heights[k])) heights[k] = real.height(i * CELL - extent - 2, j * CELL - extent - 2);
  return heights[k];
 };
 const height = (x, z) => {
  const fx = (x + extent + 2) / CELL, fz = (z + extent + 2) / CELL, i = Math.floor(fx), j = Math.floor(fz), u = fx - i, v = fz - j;
  return (corner(i, j) * (1 - u) + corner(i + 1, j) * u) * (1 - v) + (corner(i, j + 1) * (1 - u) + corner(i + 1, j + 1) * u) * v;
 };
 const world = { ...real, height };
 const wetAt = (x, z) => {
  const k = Math.round((x + extent + 2) / CELL) + Math.round((z + extent + 2) / CELL) * SIDE;
  if (!Number.isNaN(depths[k])) return depths[k];
  const surface = real.waterSurface?.(x, z) ?? null;
  const { grid, cell, wide, layer } = probe.water;
  const column = grid.get(Math.floor((x + probe.water.extent) / cell) + Math.floor((z + probe.water.extent) / cell) * wide);
  return (depths[k] = surface !== null ? surface - real.height(x, z) : column ? (31 - Math.clz32(column)) * layer : 0);
 };
 const solidAt = (x, y, z, set = probe.solid) => {
  const key = Math.floor((x + set.extent) / set.cell) + Math.floor((z + set.extent) / set.cell) * set.wide, column = set.grid.get(key);
  if (!column) return null;
  const rel = y - height(x, z);
  return rel >= set.low && rel < set.top && column & (1 << Math.floor(rel / set.layer)) ? set.labels[set.owner.get(key)] : null;
 };
 const busy = tiles(probe.solid);
 // Bebiendo, el morro baja hasta el agua: no es un apoyo
 const body = Object.fromEntries(Object.entries(clouds).map(([name, points]) => [name, { skin: thin(points, 0.06), soles: soles(name === "drink" ? points.filter((p) => p[2] > -0.5) : points), frame: thin(points, 0.2) }]));
 const failures = [], counts = {};
 const count = (name) => (counts[name] = (counts[name] ?? 0) + 1);
 const fail = (who, kind, x, z, yaw, detail, amount) => failures.push({ who, kind, x: +x.toFixed(2), z: +z.toFixed(2), yaw: yaw === null ? null : +yaw.toFixed(2), detail, amount: +amount.toFixed(3) });

 function look(cloud, x, y, z, yaw, pitch, solids) {
  const cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch);
  const put = (p) => {
   const lz = p[1] * sp + p[2] * cp;
   return [x + p[0] * cy + lz * sy, y + p[1] * cp - p[2] * sp, z - p[0] * sy + lz * cy];
  };
  const found = { through: 0, label: null, sunk: 0, afloat: 0, wet: 0, deep: 0 };
  if (solids) {
   const labels = new Map();
   for (const p of cloud.skin) {
    const [wx, wy, wz] = put(p), label = solidAt(wx, wy, wz);
    if (!label) continue;
    found.through += 1;
    labels.set(label, (labels.get(label) ?? 0) + 1);
   }
   found.label = [...labels].sort((a, b) => b[1] - a[1])[0]?.[0] ?? null;
  }
  let high = 0;
  for (const p of cloud.soles) {
   const [wx, wy, wz] = put(p), gap = wy - world.height(wx, wz);
   if (gap > AFLOAT) high += 1;
   found.sunk = Math.max(found.sunk, -gap);
   found.wet = Math.max(found.wet, wetAt(wx, wz));
  }
  found.afloat = high / cloud.soles.length;
  for (const p of cloud.frame) {
   const [wx, wy, wz] = put(p);
   found.deep = Math.max(found.deep, world.height(wx, wz) - wy);
  }
  return found;
 }
 const report = (who, found, x, z, yaw, { floats = 0.5, dry = false } = {}) => {
  if (found.through >= THROUGH) fail(who, "dentro de un sólido", x, z, yaw, found.label, found.through);
  if (Math.max(found.sunk, found.deep) > SUNK) fail(who, "bajo el terreno", x, z, yaw, `${(Math.max(found.sunk, found.deep) * 100).toFixed(0)} cm`, Math.max(found.sunk, found.deep));
  if (found.afloat > floats) fail(who, "en el aire", x, z, yaw, `${(found.afloat * 100).toFixed(0)} % del apoyo sin suelo`, found.afloat);
  if (dry && found.wet > WET) fail(who, "sobre el agua", x, z, yaw, `${(found.wet * 100).toFixed(0)} cm de agua debajo`, found.wet);
 };

 const astro = reach(world, start, step, extent, 0.42, undefined);
 const dog = reach(world, start, step, extent, WOODY_RADIUS, { dog: true });
 if (box) for (const one of [astro, dog]) one.points = one.points.filter(([x, z]) => x >= box[0] && z >= box[1] && x <= box[2] && z <= box[3]);
 counts["puntos del astronauta"] = astro.points.length;
 counts["puntos de Woody"] = dog.points.length;

 if (parts.includes("astro")) {
  const targets = [], ids = new Set(floorIds);
  w.scene.traverse((o) => { if (o.isMesh && ids.has(o.id)) targets.push(o); });
  const column = [];
  for (let y = 0.25; y < 1.7; y += 0.1) for (let i = 0; i < 8; i++) column.push([Math.cos((i / 8) * Math.PI * 2) * 0.26, y, Math.sin((i / 8) * Math.PI * 2) * 0.26]);
  const seen = new Set();
  for (const [who, list] of [["astronauta", astro.points], ["Woody de pie", dog.points]]) {
   for (const [x, z] of list) {
    const y = world.height(x, z);
    if (who === "astronauta" && busy(x, z, 0.5)) {
     count("astronauta: columnas contra los sólidos");
     let through = 0, label = null;
     for (const p of column) {
      const hit = solidAt(x + p[0], y + p[1], z + p[2]);
      if (hit) { through += 1; label = hit; }
     }
     if (through >= THROUGH) fail(who, "dentro de un sólido", x, z, null, label, through);
    }
    if (seen.has(`${x},${z}`)) continue;
    seen.add(`${x},${z}`);
    count("suelo visible bajo los pies");
    // Entre dos tablas o en el canto de una roca un solo rayo cae por la rendija: vale el suelo más cercano a los pies de cinco
    let gap = Infinity, name = "";
    for (const [dx, dz] of FEET) {
     from.set(x + dx, y + 0.7, z + dz);
     ray.set(from, down);
     ray.far = 1.5;
     for (const hit of ray.intersectObjects(targets, false)) {
      const lift = hit.point.y - world.height(x + dx, z + dz);
      if (Math.abs(lift) < Math.abs(gap)) { gap = lift; name = hit.object.name || "el terreno"; }
     }
     if (Math.abs(gap) < FLUSH) break;
    }
    if (gap === Infinity) fail(who, "en el aire", x, z, null, "sin suelo visible debajo", 1);
    else if (gap > STEP_UP) fail(who, "bajo el terreno", x, z, null, `${name} queda ${(gap * 100).toFixed(0)} cm por encima de los pies`, gap);
    else if (gap < -STEP_DOWN) fail(who, "en el aire", x, z, null, `el suelo visible queda ${(-gap * 100).toFixed(0)} cm más abajo`, -gap);
   }
  }
 }

 for (const [x, z] of dog.points) {
  const near = busy(x, z, 1.5);
  const swims = wetAt(x, z) > WADE;
  for (const yaw of YAWS) {
   if (swims) continue;
   const ahead = { x: x - Math.sin(yaw) * 2, z: z - Math.cos(yaw) * 2 };
   const { y, pitch } = stance(world, x, z, yaw);
   // Donde se para a esperar: el juego le busca un sitio con hueco para el cuerpo entero
   if (parts.includes("rest") && roomFor(world, x, z, ahead)) {
    count("Woody de pie");
    report("Woody de pie", look(body.stand, x, y, z, yaw, pitch, near), x, z, yaw, { floats: 0.6 });
    for (const [who, cloud, size] of [["Woody sentado", body.sit, SIT], ["Woody tumbado", body.lie, LIE]]) {
     if (!anywhere && !floorRoom(world, x, z, yaw, size)) continue;
     count(who);
     report(who, look(cloud, x, y, z, yaw, pitch * 0.5, near), x, z, yaw, { dry: true });
    }
   }
   if (parts.includes("floor") && (anywhere || floorRoom(world, x, z, yaw))) {
    for (const [who, cloud] of [["Woody panza arriba", body.belly], ["Woody revolcándose", body.roll]]) {
     count(who);
     report(who, look(cloud, x, y, z, yaw, pitch, near), x, z, yaw, { dry: true });
    }
   }
  }
  if (!parts.includes("drink")) continue;
  for (const yaw of DRINK_YAWS) {
   const spot = drinkFrom(world, x, z, yaw);
   if (!spot || !roomFor(world, x, z, spot.water)) continue;
   count("Woody bebiendo");
   const { y, pitch } = stance(world, x, z, yaw);
   const found = look(body.drink, x, y + spot.dip, z, yaw, pitch, near);
   if (found.through >= THROUGH) fail("Woody bebiendo", "dentro de un sólido", x, z, yaw, found.label, found.through);
   if (found.sunk > SUNK) fail("Woody bebiendo", "bajo el terreno", x, z, yaw, `${(found.sunk * 100).toFixed(0)} cm`, found.sunk);
   if (found.afloat > 0.5) fail("Woody bebiendo", "en el aire", x, z, yaw, `${(found.afloat * 100).toFixed(0)} % del apoyo sin suelo`, found.afloat);
   if (found.wet > 0.12) fail("Woody bebiendo", "sobre el agua", x, z, yaw, `las patas en ${(found.wet * 100).toFixed(0)} cm de agua`, found.wet);
   const cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch);
   let lowest = null;
   for (const p of body.drink.skin) {
    if (p[2] > -0.6) continue;
    const lz = p[1] * sp + p[2] * cp, at = [x + p[0] * cy + lz * sy, y + spot.dip + p[1] * cp - p[2] * sp, z - p[0] * sy + lz * cy];
    if (!lowest || at[1] < lowest[1]) lowest = at;
   }
   const off = lowest[1] - spot.water.y;
   const reaches = [0, 0.1, 0.2].some((ahead) => wetAt(lowest[0] - Math.sin(yaw) * ahead, lowest[2] - Math.cos(yaw) * ahead) >= 0.01);
   if (!reaches || Math.abs(off) > 0.08) fail("Woody bebiendo", "el morro no llega al agua", x, z, yaw, reaches ? `el morro queda a ${(off * 100).toFixed(0)} cm de la superficie` : "sin agua bajo el morro", Math.abs(off));
  }
 }

 if (parts.includes("ball")) {
  const every = Math.round(1.5 / step);
  for (const [x, z] of astro.points) {
   if (Math.round((x + extent) / step) % every || Math.round((z + extent) / step) % every) continue;
   const position = { x, y: world.height(x, z), z };
   for (const facing of YAWS) {
    for (const wished of [5.5, 9.5]) {
     const path = planThrow(world, { position, facing }, { x: x + 0.9, z: z + 0.6 }, wished);
     if (!path) { count("pelota: tiros que el juego rechaza"); continue; }
     count("pelota: tiros");
     const { rest } = path;
     let through = null;
     for (const p of path.points) through ??= solidAt(p.x, p.y, p.z, probe.tall);
     if (through) fail("pelota", "atraviesa un sólido", x, z, facing, through, 1);
     if (!AROUND.some(([dx, dz]) => dog.has(rest.x + dx, rest.z + dz))) fail("pelota", "cae donde Woody no llega", rest.x, rest.z, null, `lanzada desde (${x.toFixed(1)}, ${z.toFixed(1)})`, 1);
     if (wetAt(rest.x, rest.z) > WET) fail("pelota", "cae al agua", rest.x, rest.z, null, `lanzada desde (${x.toFixed(1)}, ${z.toFixed(1)})`, 1);
    }
   }
  }
 }
 return { counts, failures, seconds: (performance.now() - began) / 1000 };
}

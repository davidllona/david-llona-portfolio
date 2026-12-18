// El circuito rodea la isla por el sur, el este y el oeste: una línea media cerrada de unos 620 m y su explanada alrededor.
// Va sin depender del resto del mundo para que el terreno (layout.js) pueda preguntarle dónde está
const POINTS = [
 [-8, 22], [12, 22], [32, 22], [41, 20.5], [46.5, 14],
 [49.5, 6], [50.8, 0], [54, -6], [57.2, -12], [58.5, -18], [57.2, -24], [54, -30], [50.8, -36], [50, -43], [54, -50], [62, -53], [70, -51], [76, -45],
 [78.5, -34], [79, -18], [78.5, 0], [77, 14], [73, 30], [64, 47], [56, 60],
 [44, 68], [33, 73], [25, 71.5], [19.5, 65], [17.5, 56], [16.5, 47], [14, 39], [9, 35], [3.5, 36.5], [0.5, 43], [0, 52], [-1, 62], [-5, 70], [-12, 74.5], [-19, 74.5], [-25.5, 72], [-32, 74], [-40, 71], [-49, 66], [-56, 59.5],
 [-61.5, 50], [-66, 37.5], [-70.5, 25], [-74.5, 13.9], [-77.3, 6], [-78.4, -4], [-76, -14], [-70.5, -21.5], [-64, -24], [-56, -21], [-51.5, -12], [-49.5, -2], [-47.5, 8], [-42, 16], [-30, 21.5],
];
export const TRACK = { width: 9, margin: 12, wall: 1, bank: 0.14 };
export const HALF = TRACK.width / 2;
export const RAIL = HALF + 2.4;
// El asfalto va unos centímetros por encima del suelo, que en la explanada es de triángulos grandes
export const LIFT = 0.04;

// Catmull-Rom centrípeta cerrada: no hace lazos aunque dos puntos queden muy juntos
function spline(points, step) {
 const out = [], n = points.length;
 const knot = (a, b) => Math.max(1e-4, Math.hypot(b[0] - a[0], b[1] - a[1]) ** 0.5);
 for (let i = 0; i < n; i++) {
  const p = [points[(i - 1 + n) % n], points[i], points[(i + 1) % n], points[(i + 2) % n]];
  const t = [0];
  for (let k = 1; k < 4; k++) t.push(t[k - 1] + knot(p[k - 1], p[k]));
  const parts = Math.ceil(Math.hypot(p[2][0] - p[1][0], p[2][1] - p[1][1]) / step);
  for (let k = 0; k < parts; k++) {
   const at = t[1] + ((t[2] - t[1]) * k) / parts;
   const lerp = (a, b, ta, tb) => [((tb - at) * a[0] + (at - ta) * b[0]) / (tb - ta), ((tb - at) * a[1] + (at - ta) * b[1]) / (tb - ta)];
   const a = [lerp(p[0], p[1], t[0], t[1]), lerp(p[1], p[2], t[1], t[2]), lerp(p[2], p[3], t[2], t[3])];
   const b = [lerp(a[0], a[1], t[0], t[2]), lerp(a[1], a[2], t[1], t[3])];
   out.push(lerp(b[0], b[1], t[1], t[2]));
  }
 }
 return out;
}

// Puntos cada metro exacto de recorrido, para que «s» sea la distancia desde la línea de meta
function resample(dense) {
 const out = [[...dense[0]]];
 let left = 1;
 for (let i = 0; i < dense.length; i++) {
  const a = dense[i], b = dense[(i + 1) % dense.length];
  let length = Math.hypot(b[0] - a[0], b[1] - a[1]), from = 0;
  while (length - from >= left) {
   from += left;
   const k = from / length;
   out.push([a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k]);
   left = 1;
  }
  left -= length - from;
 }
 if (Math.hypot(out.at(-1)[0] - out[0][0], out.at(-1)[1] - out[0][1]) < 0.5) out.pop();
 return out;
}

const smooth = (a, b, x) => {
 const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
 return t * t * (3 - 2 * t);
};
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));

const raw = resample(spline(POINTS, 0.25));
export const LENGTH = raw.length;
// Peralte en la curva del sureste, con entrada y salida suaves
const BANKED = { from: 254, to: 274, ramp: 8 };
export const SAMPLES = raw.map(([x, z], s) => {
 const [px, pz] = raw[(s - 1 + LENGTH) % LENGTH], [nx, nz] = raw[(s + 1) % LENGTH];
 const tx = (nx - px) / 2, tz = (nz - pz) / 2, length = Math.hypot(tx, tz);
 return { s, x, z, tx: tx / length, tz: tz / length, heading: Math.atan2(tx, tz) };
});
for (const one of SAMPLES) {
 const behind = SAMPLES[(one.s - 3 + LENGTH) % LENGTH], front = SAMPLES[(one.s + 3) % LENGTH];
 one.curve = wrap(front.heading - behind.heading) / 6;
}
// El peralte se inclina hacia dentro de la curva entera, también en las rampas de entrada y salida, aunque ahí la pista tuerza un poco al otro lado
const inward = Math.sign(SAMPLES[Math.round((BANKED.from + BANKED.to) / 2)].curve);
for (const one of SAMPLES) one.bank = inward * TRACK.bank * smooth(BANKED.from - BANKED.ramp, BANKED.from, one.s) * (1 - smooth(BANKED.to, BANKED.to + BANKED.ramp, one.s));

// Relieve: un cambio de rasante en la recta del este que a fondo casi despega el coche, y en la curva larga del oeste
// una rampa que acaba en un escalón y una bajada para aterrizar sin golpe
export const CREST = { s: 188, half: 22, high: 1.6 };
export const JUMP = { from: 450, lip: 470, land: 472, to: 498, high: 2.1, drop: 0.6 };
function jumpRise(s) {
 const { from, lip, land, to, high, drop } = JUMP;
 if (s <= from || s >= to) return 0;
 // La rampa todavía sube al llegar al borde: el coche sale algo hacia arriba
 const climb = (at) => high * smooth(from, lip + 3, at);
 if (s <= lip) return climb(s);
 if (s <= land) return climb(lip) - (drop * (s - lip)) / (land - lip);
 return (climb(lip) - drop) * ((to - s) / (to - land)) ** 2;
}
// Altura de la línea media en el metro «s», que puede tener decimales
export function riseAt(s) {
 const at = ((s % LENGTH) + LENGTH) % LENGTH, d = Math.abs(at - CREST.s);
 return (d < CREST.half ? (CREST.high * (1 + Math.cos((Math.PI * d) / CREST.half))) / 2 : 0) + jumpRise(at);
}

// «side» positivo a la derecha de la marcha
export const across = (one, side) => ({ x: one.x + one.tz * side, z: one.z - one.tx * side });
export const sampleAt = (s) => SAMPLES[((Math.round(s) % LENGTH) + LENGTH) % LENGTH];
// En el peralte la pista sube hacia fuera de la curva, desde el borde de dentro hasta el muro
export function bankHeight(one, side) {
 if (one.bank === 0) return 0;
 const out = -side * Math.sign(one.bank);
 return Math.max(0, out + HALF + 1) * Math.tan(Math.abs(one.bank));
}

export const roadHeight = (one, side) => bankHeight(one, side) + riseAt(one.s);

// El punto de la línea media más cercano; con «hint» busca solo alrededor, que es lo que hace falta cada fotograma
export function nearest(x, z, hint = null) {
 let best = 0, bestD = Infinity;
 const from = hint === null ? 0 : hint - 24, to = hint === null ? LENGTH - 1 : hint + 24;
 for (let k = from; k <= to; k++) {
  const i = ((k % LENGTH) + LENGTH) % LENGTH;
  const d = (SAMPLES[i].x - x) ** 2 + (SAMPLES[i].z - z) ** 2;
  if (d < bestD) [best, bestD] = [i, d];
 }
 const one = SAMPLES[best];
 return { s: best, side: (x - one.x) * one.tz - (z - one.z) * one.tx, distance: Math.sqrt(bestD) };
}

function insideLoop(x, z) {
 let inside = false;
 for (let i = 0, j = LENGTH - 1; i < LENGTH; j = i++) {
  const a = SAMPLES[i], b = SAMPLES[j];
  if (a.z > z !== b.z > z && x < ((b.x - a.x) * (z - a.z)) / (b.z - a.z) + a.x) inside = !inside;
 }
 return inside;
}

// La explanada en una rejilla de un metro: cuánto falta para su borde (positivo dentro) y a qué altura queda el suelo
export const GRID = (() => {
 const pad = TRACK.margin + 8;
 const minX = Math.floor(Math.min(...SAMPLES.map((p) => p.x)) - pad), maxX = Math.ceil(Math.max(...SAMPLES.map((p) => p.x)) + pad);
 const minZ = Math.floor(Math.min(...SAMPLES.map((p) => p.z)) - pad), maxZ = Math.ceil(Math.max(...SAMPLES.map((p) => p.z)) + pad);
 const cols = maxX - minX + 1, rows = maxZ - minZ + 1;
 const edge = new Float32Array(cols * rows), height = new Float32Array(cols * rows);
 for (let j = 0; j < rows; j++) {
  for (let i = 0; i < cols; i++) {
   const x = minX + i, z = minZ + j, near = nearest(x, z), one = SAMPLES[near.s];
   edge[j * cols + i] = insideLoop(x, z) ? TRACK.margin + near.distance : TRACK.margin - near.distance;
   if (near.distance > TRACK.margin + 2) continue;
   // Donde la pista sube, la explanada sube con ella hasta los guardarraíles y baja en talud hacia el muro
   const along = Math.max(-0.5, Math.min(0.5, (x - one.x) * one.tx + (z - one.z) * one.tz));
   height[j * cols + i] = bankHeight(one, near.side) + riseAt(near.s + along) * (1 - smooth(RAIL + 0.5, TRACK.margin - 1, near.distance));
  }
 }
 return { minX, minZ, cols, rows, edge, height };
})();

// Donde el suelo sube con la pista la malla del terreno va de metro en metro, que en el resto es de triángulos grandes y asomaría por el asfalto.
// «skip» quita los triángulos grandes y «fill» pone los pequeños, algo más allá para que no queden huecos entre las dos
function grow(mask, cells) {
 const { cols, rows } = GRID, out = new Uint8Array(mask.length);
 for (let j = 0; j < rows; j++) {
  for (let i = 0; i < cols; i++) {
   if (!mask[j * cols + i]) continue;
   for (let b = Math.max(0, j - cells); b <= Math.min(rows - 1, j + cells); b++) for (let a = Math.max(0, i - cells); a <= Math.min(cols - 1, i + cells); a++) out[b * cols + a] = 1;
  }
 }
 return out;
}
export const RAISED = (() => {
 const lifted = GRID.height.map((h) => (h > 0.01 ? 1 : 0));
 return { skip: grow(lifted, 3), fill: grow(lifted, 6) };
})();
export function raisedAt(mask, x, z) {
 const i = Math.floor(x - GRID.minX), j = Math.floor(z - GRID.minZ);
 return i >= 0 && j >= 0 && i < GRID.cols && j < GRID.rows && mask[j * GRID.cols + i] === 1;
}

function sampleGrid(values, x, z, outside) {
 const gx = x - GRID.minX, gz = z - GRID.minZ;
 if (gx < 0 || gz < 0 || gx >= GRID.cols - 1 || gz >= GRID.rows - 1) return outside;
 const i = Math.floor(gx), j = Math.floor(gz), fx = gx - i, fz = gz - j, at = (a, b) => values[(j + b) * GRID.cols + i + a];
 return (at(0, 0) * (1 - fx) + at(1, 0) * fx) * (1 - fz) + (at(0, 1) * (1 - fx) + at(1, 1) * fx) * fz;
}
// Metros hasta el borde de la explanada: dentro, positivo
export const fieldEdge = (x, z) => sampleGrid(GRID.edge, x, z, -50);
export const fieldHeight = (x, z) => sampleGrid(GRID.height, x, z, 0);

// El muro que cierra la explanada, por donde el borde vale TRACK.wall: cuadrados que marchan y tramos unidos en líneas
export function boundary(keep) {
 const level = TRACK.wall, { minX, minZ, cols, rows, edge } = GRID;
 const value = (i, j) => edge[j * cols + i] - level;
 const cut = (i0, j0, i1, j1) => {
  const a = value(i0, j0), b = value(i1, j1), k = a / (a - b);
  return [minX + i0 + (i1 - i0) * k, minZ + j0 + (j1 - j0) * k];
 };
 const pieces = [];
 for (let j = 0; j < rows - 1; j++) {
  for (let i = 0; i < cols - 1; i++) {
   const corners = [value(i, j), value(i + 1, j), value(i + 1, j + 1), value(i, j + 1)];
   const sides = [[i, j, i + 1, j], [i + 1, j, i + 1, j + 1], [i, j + 1, i + 1, j + 1], [i, j, i, j + 1]].filter((_, k) => corners[k] > 0 !== corners[(k + 1) % 4] > 0);
   if (sides.length === 2) pieces.push([cut(...sides[0]), cut(...sides[1])]);
   if (sides.length === 4) pieces.push([cut(...sides[0]), cut(...sides[1])], [cut(...sides[2]), cut(...sides[3])]);
  }
 }
 const key = (p) => `${p[0].toFixed(3)},${p[1].toFixed(3)}`;
 const ends = new Map();
 pieces.forEach((piece, n) => piece.forEach((p) => ends.set(key(p), [...(ends.get(key(p)) ?? []), n])));
 const used = new Set(), lines = [];
 for (let n = 0; n < pieces.length; n++) {
  if (used.has(n)) continue;
  used.add(n);
  const line = [...pieces[n]];
  for (let grow = true; grow; ) {
   grow = false;
   for (const [tip, put] of [[line.at(-1), (p) => line.push(p)], [line[0], (p) => line.unshift(p)]]) {
    const next = (ends.get(key(tip)) ?? []).find((m) => !used.has(m));
    if (next === undefined) continue;
    used.add(next);
    const [a, b] = pieces[next];
    put(key(a) === key(tip) ? b : a);
    grow = true;
   }
  }
  lines.push(line);
 }
 // Cada dos metros, y partido donde el muro no hace falta (donde la explanada da a la isla)
 const out = [];
 for (const line of lines) {
  let run = [], walked = 0;
  line.forEach((p, k) => {
   if (k) walked += Math.hypot(p[0] - line[k - 1][0], p[1] - line[k - 1][1]);
   if (!keep(p[0], p[1])) {
    if (run.length > 1) out.push(run);
    run = [];
    return;
   }
   if (!run.length || walked >= 2 || k === line.length - 1) {
    run.push(p);
    walked = 0;
   }
  });
  if (run.length > 1) out.push(run);
 }
 return out;
}

// Lo que se pone alrededor de la pista, medido en metros de recorrido
export const START = { s: 0, grid: -9 };
export const CHECKPOINTS = Array.from({ length: 24 }, (_, k) => Math.round((k * LENGTH) / 24));
export const STRAIGHT = { from: -14, to: 40, fence: RAIL };
export const CHICANE = { from: 386, to: 414 };
// Un túnel corto a la salida de la horquilla y dos placas de turbo: antes del cambio de rasante y a la salida de la curva del oeste, camino de la recta
export const TUNNEL = { from: 351, to: 369, high: 4.6 };
export const TURBOS = [168, 556];
const outside = (one) => -Math.sign(one.curve);
const sharp = (one) => Math.abs(one.curve) > 1 / 26;
const clearOf = (p, reach) => SAMPLES.every((one) => Math.hypot(one.x - p.x, one.z - p.z) > reach);
export const CURVES = SAMPLES.filter(sharp);
// Los pianos van en las curvas cerradas y tres metros antes y después
const KERBED = new Set(CURVES.flatMap((one) => [-3, -2, -1, 0, 1, 2, 3].map((k) => (one.s + k + LENGTH) % LENGTH)));
export const KERB = { from: HALF - 0.05, to: HALF + 0.85 };
// Lo que pisa una rueda a «side» metros de la línea media en el metro «s»: asfalto, piano o tierra
export function surfaceAt(s, side) {
 const out = Math.abs(side);
 if (out < KERB.from) return "road";
 return KERBED.has(s) && out < KERB.to ? "kerb" : out < KERB.from + 0.3 ? "road" : "sand";
}
const TYRED = new Set();
export const TYRE_WALLS = (() => {
 const runs = [];
 let run = [];
 for (const one of SAMPLES) {
  const p = across(one, outside(one) * RAIL);
  if (sharp(one) && clearOf(p, RAIL - 0.25)) run.push({ ...p, s: one.s });
  else if (run.length) (runs.push(run), (run = []));
 }
 if (run.length) runs.push(run);
 const kept = runs.filter((one) => one.length > 3);
 kept.flat().forEach((p) => TYRED.add(p.s));
 return kept;
})();
// Guardarraíles a los dos lados, con una franja de tierra antes. En la recta ya están las vallas: se solapan tres metros con ellas para no dejar hueco.
// Por fuera de las curvas cerradas, el muro de neumáticos hace de guardarraíl
export const RAILS = (() => {
 const fenced = (s) => {
  const k = (((s - STRAIGHT.from) % LENGTH) + LENGTH) % LENGTH;
  return k > 3 && k < STRAIGHT.to - STRAIGHT.from - 3;
 };
 const runs = [];
 for (const side of [1, -1]) {
  let run = [];
  for (const one of SAMPLES) {
   const p = across(one, side * RAIL);
   const tyred = TYRED.has(one.s) && side === outside(one);
   if (!fenced(one.s) && !tyred && clearOf(p, RAIL - 0.25)) run.push(p);
   else if (run.length) (runs.push(run), (run = []));
  }
  if (run.length) runs.push(run);
 }
 return runs.filter((one) => one.length > 1);
})();
// Pilas sueltas de neumáticos detrás de los muros de las curvas cerradas: en la tierra el coche se subiría encima y se quedaría colgado
export const TYRE_STACKS = (() => {
 const out = [];
 for (const one of SAMPLES) {
  if (!sharp(one) || one.s % 14) continue;
  const p = across(one, outside(one) * (RAIL + 1.1));
  if (clearOf(p, RAIL + 0.8) && out.every((q) => Math.hypot(q.x - p.x, q.z - p.z) > 9)) out.push({ ...p, turn: one.heading });
 }
 return out;
})();
// La chicane se marca con conos en los dos vértices
export const CONES = [CHICANE.from + 4, CHICANE.from + 10, CHICANE.to - 10, CHICANE.to - 4].flatMap((s) => {
 const one = sampleAt(s), side = Math.sign(one.curve) * (HALF - 0.6);
 return [across(one, side), across(sampleAt(s + 2), side)];
});
// Torres de luz por fuera, cada 30 m, donde no estorban ni a la pista ni a los muros
export const FLOODLIGHTS = (() => {
 const out = [];
 for (let s = 6; s < LENGTH; s += 30) {
  const one = sampleAt(s);
  for (const side of [1, -1]) {
   const p = across(one, side * (RAIL + 2.6));
   if (clearOf(p, RAIL + 1.4) && fieldEdge(p.x, p.z) > TRACK.wall + 1.2) {
    out.push({ ...p, toward: Math.atan2(one.x - p.x, one.z - p.z) });
    break;
   }
  }
 }
 return out;
})();
// Arcos de neón sobre la pista: el pie de dentro detrás del guardarraíl, el de fuera en la llanura, pasado el muro (la derecha de la marcha da siempre afuera)
export const ARCHES = [96, 222, 300, 528].map((s) => {
 const one = sampleAt(s), inner = RAIL + 0.9, outer = 13.5;
 return { s, inner, outer, feet: [across(one, -inner), across(one, outer)] };
});
// Las dos vallas de la recta
export const FENCES = [
 { side: STRAIGHT.fence, from: STRAIGHT.from, to: STRAIGHT.to },
 { side: -STRAIGHT.fence, from: STRAIGHT.from, to: STRAIGHT.to },
];
export const GRID_SPOT = sampleAt(START.grid);
// El foso, entre la parrilla y la isla: el deportivo da vueltas sobre una plataforma bajo un aro de luz y se sube por cualquier lado.
// «turn» mira hacia la pista
export const PIT = (() => {
 const radius = 2.7;
 return { ...across(GRID_SPOT, STRAIGHT.fence + radius + 1), turn: GRID_SPOT.heading - Math.PI / 2, radius, roof: 3.3, posts: 3 };
})();
// Woody espera sentado junto a la meta, detrás de la valla y mirando a la pista
export const FINISH_SEAT = { ...across(sampleAt(3), STRAIGHT.fence + 1.6), facing: Math.PI };

// El circuito, al norte del cohete: una línea media cerrada de unos 380 m y su explanada alrededor.
// Va sin depender del resto del mundo para que el terreno (layout.js) pueda preguntarle dónde está
const POINTS = [[-8, 22], [12, 22], [45, 22], [58, 27], [64, 38], [64, 50], [56, 60], [44, 68], [32, 74], [22, 72], [17.5, 62], [16.5, 50], [15.5, 42], [11, 36], [3.5, 36.5], [0, 44], [0.5, 54], [-1, 64], [-8, 72], [-17, 75], [-25, 72.5], [-33, 74.5], [-46, 67], [-58, 57], [-66, 44], [-66, 30], [-62, 24], [-48, 22], [-28, 22]];
export const TRACK = { width: 9, margin: 10.5, wall: 1, bank: 0.14 };
export const HALF = TRACK.width / 2;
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
// Peralte en la curva grande del noreste, con entrada y salida suaves
const BANKED = { from: 62, to: 96, ramp: 8 };
export const SAMPLES = raw.map(([x, z], s) => {
 const [px, pz] = raw[(s - 1 + LENGTH) % LENGTH], [nx, nz] = raw[(s + 1) % LENGTH];
 const tx = (nx - px) / 2, tz = (nz - pz) / 2, length = Math.hypot(tx, tz);
 return { s, x, z, tx: tx / length, tz: tz / length, heading: Math.atan2(tx, tz) };
});
for (const one of SAMPLES) {
 const behind = SAMPLES[(one.s - 3 + LENGTH) % LENGTH], front = SAMPLES[(one.s + 3) % LENGTH];
 one.curve = wrap(front.heading - behind.heading) / 6;
 one.bank = TRACK.bank * smooth(BANKED.from - BANKED.ramp, BANKED.from, one.s) * (1 - smooth(BANKED.to, BANKED.to + BANKED.ramp, one.s));
}

// «side» positivo a la derecha de la marcha
export const across = (one, side) => ({ x: one.x + one.tz * side, z: one.z - one.tx * side });
export const sampleAt = (s) => SAMPLES[((Math.round(s) % LENGTH) + LENGTH) % LENGTH];
// En el peralte la pista sube hacia fuera de la curva, desde el borde de dentro hasta el muro
export function bankHeight(one, side) {
 if (one.bank === 0) return 0;
 const out = -side * Math.sign(one.curve || 1);
 return Math.max(0, out + HALF + 1) * Math.tan(one.bank);
}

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
   height[j * cols + i] = near.distance < TRACK.margin + 2 ? bankHeight(one, near.side) : 0;
  }
 }
 return { minX, minZ, cols, rows, edge, height };
})();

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
export const CHECKPOINTS = Array.from({ length: 8 }, (_, k) => Math.round((k * LENGTH) / 8));
export const STRAIGHT = { from: -50, to: 46, fence: HALF + 2 };
export const CHICANE = { from: 236, to: 264 };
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
// Muros bajos de neumáticos por fuera de las curvas cerradas, a tres metros del borde
export const TYRE_WALLS = (() => {
 const runs = [];
 let run = [];
 for (const one of SAMPLES) {
  const p = across(one, outside(one) * (HALF + 3));
  if (sharp(one) && clearOf(p, HALF + 2.4)) run.push(p);
  else if (run.length) (runs.push(run), (run = []));
 }
 if (run.length) runs.push(run);
 return runs.filter((one) => one.length > 3);
})();
// Guardarraíles a los dos lados, pasados los pianos, para no salirse de la pista. En la recta ya están las vallas: se solapan tres metros con ellas para no dejar hueco
export const RAIL = HALF + 1.1;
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
   if (!fenced(one.s) && clearOf(p, RAIL - 0.25)) run.push(p);
   else if (run.length) (runs.push(run), (run = []));
  }
  if (run.length) runs.push(run);
 }
 return runs.filter((one) => one.length > 1);
})();
// Pilas sueltas de neumáticos en las escapatorias, a la salida de cada curva cerrada
export const TYRE_STACKS = (() => {
 const out = [];
 for (const one of SAMPLES) {
  if (!sharp(one) || one.s % 14) continue;
  const p = across(one, outside(one) * (HALF + 1.7));
  if (clearOf(p, HALF + 1.2) && out.every((q) => Math.hypot(q.x - p.x, q.z - p.z) > 9)) out.push({ ...p, turn: one.heading });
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
   const p = across(one, side * (HALF + 5.4));
   if (clearOf(p, HALF + 4.2) && fieldEdge(p.x, p.z) > TRACK.wall + 1.2) {
    out.push({ ...p, toward: Math.atan2(one.x - p.x, one.z - p.z) });
    break;
   }
  }
 }
 return out;
})();
// Las dos vallas de la recta; la del lado de la isla se abre donde está el garaje
export const FENCES = [
 { side: STRAIGHT.fence, from: STRAIGHT.from, to: STRAIGHT.to },
 { side: -STRAIGHT.fence, from: STRAIGHT.from, to: STRAIGHT.to },
];
export const GRID_SPOT = sampleAt(START.grid);
// El garaje cierra la recta por el lado de la isla, justo detrás de la parrilla: por detrás se entra andando y por delante sale el coche
export const GARAGE = (() => {
 const width = 6.4, depth = 6.4;
 return { ...across(GRID_SPOT, STRAIGHT.fence - 0.1 + depth / 2), turn: GRID_SPOT.heading - Math.PI / 2, width, depth, height: 3.4, door: 1.4 };
})();
// Woody espera sentado junto a la meta, detrás de la valla y mirando a la pista
export const FINISH_SEAT = { ...across(sampleAt(3), STRAIGHT.fence + 1.6), facing: Math.PI };

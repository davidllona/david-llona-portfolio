import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { merge, piece, randomFrom } from "../../living/kit/geometry";
import { edge, ground } from "../layout";
import { METAL, withLit } from "../models";
import { FONT } from "../canvas";
import { ARCHES, LENGTH, SAMPLES, TUNNEL, across, sampleAt } from "./track";

// Todo va por fuera del muro, en la llanura: ni el coche ni el astronauta llegan, así que nada de esto necesita choques
const box = (w, h, d) => new THREE.BoxGeometry(w, h, d).translate(0, h / 2, 0);
const drum = (top, bottom, tall, sides = 10) => new THREE.CylinderGeometry(top, bottom, tall, sides, 1).translate(0, tall / 2, 0);
const ball = (r, detail = 1) => new THREE.IcosahedronGeometry(r, detail);
const NEON = { pink: "#ff4fb0", cyan: "#62f6e6", lime: "#d8ff5c", gold: "#ffd84a" };

const outsideWall = (p, margin = 1.2) => edge(p.x, p.z) < -margin;
const clearOfTrack = (p, reach) => SAMPLES.every((one) => (one.x - p.x) ** 2 + (one.z - p.z) ** 2 > reach * reach);
const inTunnel = (s) => s > TUNNEL.from - 12 && s < TUNNEL.to + 12;
const facing = (p, one) => Math.atan2(one.x - p.x, one.z - p.z);

// Recorre la vuelta cada «every» metros y prueba a los dos lados, de cerca a lejos, hasta dar con sitio fuera del muro
function along({ every, offset = 0, from, to, spacing, taken = [] }) {
 const out = [];
 for (let s = offset; s < LENGTH; s += every) {
  if (inTunnel(s)) continue;
  const one = sampleAt(s);
  search: for (let d = from; d <= to; d += 1) {
   for (const side of s % (every * 2) < every ? [1, -1] : [-1, 1]) {
    const p = across(one, side * d);
    if (!outsideWall(p) || !clearOfTrack(p, from - 0.5) || [...out, ...taken].some((q) => Math.hypot(q.x - p.x, q.z - p.z) < spacing)) continue;
    out.push({ ...p, s, side, turn: facing(p, one) });
    break search;
   }
  }
 }
 return out;
}

export const STANDS = along({ every: 60, offset: 30, from: 13.5, to: 19, spacing: 24 });
export const SIGNS = along({ every: 38, offset: 8, from: 12.8, to: 17, spacing: 11, taken: STANDS });
export const SEARCHLIGHTS = along({ every: 55, offset: 50, from: 16, to: 30, spacing: 8, taken: [...STANDS, ...SIGNS] });
export const PALMS = along({ every: 21, offset: 14, from: 14, to: 22, spacing: 7, taken: [...STANDS, ...SIGNS, ...SEARCHLIGHTS] });
export const ROCKS = (() => {
 const random = randomFrom(0.27), out = [];
 for (const spot of along({ every: 12, offset: 3, from: 12.6, to: 20, spacing: 5, taken: [...STANDS, ...SIGNS] })) {
  const count = 1 + Math.floor(random() * 3);
  for (let k = 0; k < count; k++) {
   const p = { x: spot.x + (random() - 0.5) * 3.2, z: spot.z + (random() - 0.5) * 3.2 };
   if (outsideWall(p, 0.8)) out.push({ ...p, turn: random() * Math.PI * 2, scale: 0.5 + random() * 1.1, tint: random() });
  }
 }
 return out;
})();

// Una grada pequeña de tres escalones con tejadillo y neón en los cantos; mira hacia +z
export const STAND = { width: 8, step: 0.9, rise: 0.55, rows: 3 };
export function createStand() {
 const { width, step, rise, rows } = STAND, solid = [], lit = [];
 for (let k = 0; k < rows; k++) {
  solid.push(piece(box(width, rise * (k + 1), step), { bottom: "#211a36", top: "#4a4068", position: [0, 0, -k * step] }));
  lit.push(piece(box(width, 0.05, 0.06), { color: k % 2 ? NEON.cyan : NEON.pink, position: [0, rise * (k + 1), -k * step + step / 2] }));
 }
 const back = -(rows - 0.5) * step, roof = rise * rows + 2.3;
 for (const x of [-width / 2 + 0.2, width / 2 - 0.2]) solid.push(piece(box(0.18, roof, 0.18), { color: METAL.dark, position: [x, 0, back] }));
 solid.push(piece(box(width + 0.6, 0.14, rows * step + 0.8), { color: "#2a2244", position: [0, roof, -((rows - 1) * step) / 2 + 0.2], rotation: [-0.12, 0, 0] }));
 lit.push(piece(box(width + 0.6, 0.06, 0.08), { color: NEON.lime, position: [0, roof - 0.18, step + 0.25] }));
 return withLit(solid, lit, 1.1);
}
// Dónde se sienta cada alien de las gradas, en el sitio de la grada
export function standSeats(stand, random) {
 const { width, step, rise, rows } = STAND, out = [];
 for (let k = 0; k < rows; k++) {
  for (let i = 0; i < 7; i++) {
   if (random() < 0.18) continue;
   const x = -width / 2 + 0.7 + (i * (width - 1.4)) / 6 + (random() - 0.5) * 0.3, z = -k * step;
   const c = Math.cos(stand.turn), sn = Math.sin(stand.turn);
   out.push({ x: stand.x + x * c + z * sn, y: ground(stand.x, stand.z) + rise * (k + 1), z: stand.z - x * sn + z * c, turn: stand.turn + (random() - 0.5) * 0.5, scale: 0.85 + random() * 0.3 });
  }
 }
 return out;
}

// Un alien de grada: cuerpo de gota, cabeza grande, ojos negros y una antena encendida. El color lo pone cada copia
export function createFan() {
 return withLit(
  [
   piece(drum(0.16, 0.24, 0.5, 8), { bottom: "#b9b9b9", top: "#ffffff" }),
   piece(ball(0.27, 1), { color: "#ffffff", position: [0, 0.72, 0], scale: [1, 0.86, 0.92] }),
   ...[-1, 1].map((side) => piece(ball(0.085, 1), { color: "#0b0712", position: [side * 0.11, 0.76, 0.21], scale: [1, 1.25, 0.6] })),
   ...[-1, 1].map((side) => piece(drum(0.035, 0.045, 0.3, 5), { color: "#e0e0e0", position: [side * 0.24, 0.32, 0.04], rotation: [0, 0, side * -2.3] })),
   piece(drum(0.015, 0.02, 0.24, 4), { color: "#d0d0d0", position: [0, 0.92, 0] }),
  ],
  [piece(ball(0.05, 1), { color: "#ffffff", position: [0, 1.17, 0] })],
  1.4,
 );
}

export function createRock() {
 return merge([piece(ball(0.9, 1), { bottom: "#3a2a5c", top: "#7a63a8", jitter: 0.2, vary: 0.12, seed: 13, scale: [1.2, 0.75, 1] })]);
}

// El cartel: dos patas, un marco de neón y el panel, que lleva su palabra aparte en una textura
export const SIGN = { width: 5.2, height: 2, lift: 1.6 };
export function createSignFrame() {
 const { width, height, lift } = SIGN, solid = [], lit = [];
 for (const x of [-width / 2 + 0.4, width / 2 - 0.4]) solid.push(piece(box(0.16, lift + 0.1, 0.16), { color: METAL.dark, position: [x, 0, -0.1] }));
 solid.push(piece(box(width + 0.2, height + 0.2, 0.14), { color: "#140f26", position: [0, lift - 0.1, -0.12] }));
 for (const [w, h, x, y] of [[width + 0.2, 0.08, 0, lift - 0.1], [width + 0.2, 0.08, 0, lift + height + 0.02], [0.08, height + 0.2, -width / 2 - 0.06, lift - 0.1], [0.08, height + 0.2, width / 2 + 0.06, lift - 0.1]]) {
  lit.push(piece(box(w, h, 0.1), { color: "#ffffff", position: [x, y, -0.04] }));
 }
 return withLit(solid, lit, 1.5);
}

// Las palabras de los carteles, cada una en su celda de la textura: marcas inventadas del planeta y las emisoras de la radio
export const WORDS = [
 { text: "GLUP COLA", color: NEON.lime },
 { text: "NEÓN 88.4", color: NEON.pink },
 { text: "¡FRENA!", color: NEON.gold },
 { text: "ZORB", color: NEON.cyan },
 { text: "PÍXEL SOLAR", color: NEON.gold },
 { text: "TURBO", color: NEON.pink },
 { text: "COSMIC LAB", color: NEON.cyan },
 { text: "ÓRBITA FM", color: NEON.lime },
];
export const ATLAS = { columns: 2, rows: 4, cell: [512, 192] };
export function paintWords(ctx, width, height) {
 const [w, h] = ATLAS.cell;
 ctx.clearRect(0, 0, width, height);
 ctx.textAlign = "center";
 ctx.textBaseline = "middle";
 WORDS.forEach((word, i) => {
  const x = (i % ATLAS.columns) * w, y = Math.floor(i / ATLAS.columns) * h;
  ctx.fillStyle = "#120c24";
  ctx.fillRect(x, y, w, h);
  ctx.font = `800 84px ${FONT}`;
  ctx.shadowColor = word.color;
  ctx.shadowBlur = 22;
  ctx.fillStyle = word.color;
  ctx.fillText(word.text, x + w / 2, y + h / 2 + 4, w - 40);
  ctx.shadowBlur = 0;
  ctx.fillStyle = "#fff8ff";
  ctx.globalAlpha = 0.55;
  ctx.fillText(word.text, x + w / 2, y + h / 2 + 4, w - 40);
  ctx.globalAlpha = 1;
 });
}
// Todos los paneles en una sola malla, cada uno con las coordenadas de su palabra
export function createSignFaces(list) {
 const { width, height, lift } = SIGN, geometries = list.map((one, i) => {
  const plane = new THREE.PlaneGeometry(width, height), uv = plane.attributes.uv, cell = i % WORDS.length;
  const u = (cell % ATLAS.columns) / ATLAS.columns, v = 1 - (Math.floor(cell / ATLAS.columns) + 1) / ATLAS.rows;
  for (let k = 0; k < uv.count; k++) uv.setXY(k, u + uv.getX(k) / ATLAS.columns, v + uv.getY(k) / ATLAS.rows);
  return plane.translate(0, lift + height / 2 - 0.1, 0).rotateY(one.turn).translate(one.x, ground(one.x, one.z), one.z);
 });
 const whole = mergeGeometries(geometries);
 geometries.forEach((one) => one.dispose());
 return whole;
}

// El foco: una base con la lámpara; el haz va aparte, porque gira
export const SEARCH = { height: 1.6, beam: 34, wide: 2.6 };
export function createSearchlight() {
 return withLit(
  [piece(drum(0.7, 0.9, 0.5, 10), { color: "#2a2244" }), piece(drum(0.18, 0.24, SEARCH.height - 0.5, 8), { color: METAL.mid, position: [0, 0.5, 0] }), piece(drum(0.5, 0.42, 0.7, 12), { color: METAL.dark, position: [0, SEARCH.height, 0] })],
  [piece(drum(0.46, 0.46, 0.05, 12), { color: "#ffffff", position: [0, SEARCH.height + 0.7, 0] })],
  1.6,
 );
}
// El haz, un cono abierto que sale de la lámpara hacia arriba
export const createBeam = () => new THREE.CylinderGeometry(SEARCH.wide, 0.4, SEARCH.beam, 16, 1, true).translate(0, SEARCH.beam / 2, 0);

// El arco de neón: una curva por encima de la pista, de pie a pie, hecha de tramos rectos con dos hilos encendidos
export function createArches() {
 const solid = [], lit = [], up = new THREE.Vector3(0, 1, 0), way = new THREE.Vector3(), turn = new THREE.Quaternion(), tilt = new THREE.Euler();
 for (const arch of ARCHES) {
  const one = sampleAt(arch.s), base = Math.min(...arch.feet.map((p) => ground(p.x, p.z)));
  const centre = (arch.outer - arch.inner) / 2, radius = (arch.outer + arch.inner) / 2, high = 7.5, steps = 18, points = [];
  for (let k = 0; k <= steps; k++) {
   const a = Math.PI - (k * Math.PI) / steps, p = across(one, centre + Math.cos(a) * radius);
   points.push([p.x, base + Math.sin(a) * high, p.z]);
  }
  for (let k = 1; k < points.length; k++) {
   const [ax, ay, az] = points[k - 1], [bx, by, bz] = points[k], length = Math.hypot(bx - ax, by - ay, bz - az), mid = [(ax + bx) / 2, (ay + by) / 2, (az + bz) / 2];
   const rotation = tilt.setFromQuaternion(turn.setFromUnitVectors(up, way.set(bx - ax, by - ay, bz - az).normalize())).toArray().slice(0, 3);
   solid.push(piece(new THREE.BoxGeometry(0.5, length + 0.05, 0.5), { color: "#2a2244", position: mid, rotation }));
   for (const lift of [-0.3, 0.3]) lit.push(piece(new THREE.BoxGeometry(0.12, length + 0.05, 0.12), { color: k % 2 ? NEON.pink : NEON.cyan, position: [mid[0] + Math.sin(one.heading) * lift, mid[1], mid[2] + Math.cos(one.heading) * lift], rotation }));
  }
  for (const p of arch.feet) solid.push(piece(box(1.1, 0.5, 1.1), { color: "#211a36", position: [p.x, ground(p.x, p.z) - 0.1, p.z] }));
 }
 return withLit(solid, lit, 1.5);
}

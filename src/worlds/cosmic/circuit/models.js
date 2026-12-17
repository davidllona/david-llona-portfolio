import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { merge, piece } from "../../living/kit/geometry";
import { METAL, withLit } from "../models";
import { CURVES, FLOODLIGHTS, HALF, LENGTH, LIFT, SAMPLES, across, bankHeight, sampleAt } from "./track";

const ASPHALT = ["#2b2733", "#322d3b"];
const KERB = ["#e8303f", "#f2eef6"];
const LINE = "#ece8f4";
const TYRE = "#1d1a22";
const NEON = { wall: "#62f6e6", fence: "#ff4fb0", garage: "#d8ff5c" };
const box = (w, h, d) => new THREE.BoxGeometry(w, h, d).translate(0, h / 2, 0);
const drum = (top, bottom, tall, sides = 12) => new THREE.CylinderGeometry(top, bottom, tall, sides, 1).translate(0, tall / 2, 0);
const smooth = (a, b, x) => {
 const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
 return t * t * (3 - 2 * t);
};

// Cada torre alumbra un charco unos metros dentro de la pista; donde se pisan dos, manda el más fuerte
const POOLS = FLOODLIGHTS.map((one) => ({ x: one.x + Math.sin(one.toward) * 6.5, z: one.z + Math.cos(one.toward) * 6.5 }));
export const poolLight = (x, z) => POOLS.reduce((most, pool) => Math.max(most, 1 - smooth(2.5, 11, Math.hypot(x - pool.x, z - pool.z))), 0);

// Una banda a lo largo de la línea media, de «from» a «to» metros de lado, partida en «across» columnas
function band(samples, from, to, { columns = 1, lift = 0, color, closed = false }) {
 const positions = [], colors = [], lits = [], tint = new THREE.Color();
 const rows = samples.map((one) =>
  Array.from({ length: columns + 1 }, (_, k) => {
   const side = from + ((to - from) * k) / columns, p = across(one, side);
   return [p.x, bankHeight(one, side) + LIFT + lift, p.z];
  }),
 );
 const count = closed ? rows.length : rows.length - 1;
 for (let i = 0; i < count; i++) {
  const a = rows[i], b = rows[(i + 1) % rows.length];
  tint.set(color(samples[i], i));
  for (let k = 0; k < columns; k++) {
   for (const p of [a[k], b[k], a[k + 1], a[k + 1], b[k], b[k + 1]]) {
    positions.push(...p);
    colors.push(tint.r, tint.g, tint.b);
    lits.push(poolLight(p[0], p[2]));
   }
  }
 }
 const geometry = new THREE.BufferGeometry();
 geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
 geometry.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
 geometry.setAttribute("lit", new THREE.Float32BufferAttribute(lits, 1));
 return geometry;
}

// Los tramos seguidos de muestras que cumplen algo, para poner pianos solo en las curvas
function runsOf(test) {
 const runs = [];
 let run = [];
 for (const one of SAMPLES) {
  if (test(one)) run.push(one);
  else if (run.length) (runs.push(run), (run = []));
 }
 if (run.length) runs.push(run);
 return runs;
}

export function createTrackSurface() {
 const curved = new Set(CURVES.map((one) => one.s));
 const kerbs = runsOf((one) => curved.has(one.s) || curved.has((one.s + 3) % LENGTH) || curved.has((one.s - 3 + LENGTH) % LENGTH)).flatMap((run) =>
  [-1, 1].map((side) => band(run, side * (HALF - 0.05), side * (HALF + 0.85), { lift: 0.025, color: (one) => KERB[one.s % 2] })),
 );
 // La meta, a cuadros, y la casilla de salida pintada en la parrilla
 const finish = band([sampleAt(-1), sampleAt(0), sampleAt(1)], -HALF, HALF, { columns: 12, lift: 0.012, color: () => LINE });
 const colors = finish.attributes.color;
 for (let i = 0; i < colors.count; i++) {
  const cell = Math.floor(i / 6), dark = ((cell % 12) + Math.floor(cell / 12)) % 2;
  if (dark) colors.setXYZ(i, 0.04, 0.035, 0.05);
 }
 const parts = [
  band(SAMPLES, -HALF, HALF, { columns: 6, closed: true, color: (one) => ASPHALT[Math.floor(one.s / 7) % 2] }),
  ...[-1, 1].map((side) => band(SAMPLES, side * (HALF - 0.55), side * (HALF - 0.35), { lift: 0.01, closed: true, color: () => LINE })),
  ...kerbs,
  finish,
  ...[-1, 1].map((side) => band([sampleAt(-11), sampleAt(-7)], side * 1.7 - 0.08, side * 1.7 + 0.08, { lift: 0.012, color: () => LINE })),
  band([sampleAt(-7.2), sampleAt(-6.8)], -1.7, 1.7, { lift: 0.012, color: () => LINE }),
 ];
 const whole = mergeGeometries(parts);
 parts.forEach((one) => one.dispose());
 whole.computeVertexNormals();
 whole.computeBoundingSphere();
 return whole;
}

// Un tramo recto de «length» metros que va de «a» a «b», para muros y barandillas
const along = (a, b, y = 0) => ({ position: [(a.x + b.x) / 2, y, (a.z + b.z) / 2], rotation: [0, Math.atan2(b.x - a.x, b.z - a.z), 0], length: Math.hypot(b.x - a.x, b.z - a.z) });

// Muro bajo de hormigón con un hilo de neón por encima; el guardarraíl es el mismo, más bajo y fino
export function createBoundaryWalls(lines, heightAt, { tall = 0.95, thick = 0.55 } = {}) {
 const solid = [], lit = [];
 for (const line of lines) {
  for (let i = 1; i < line.length; i++) {
   const a = { x: line[i - 1][0], z: line[i - 1][1] }, b = { x: line[i][0], z: line[i][1] };
   const { position, rotation, length } = along(a, b, Math.min(heightAt(a.x, a.z), heightAt(b.x, b.z)) - 0.1);
   solid.push(piece(box(thick, tall, length + 0.05), { bottom: "#2a2340", top: "#4a4068", position, rotation }));
   lit.push(piece(box(Math.min(0.2, thick * 0.6), 0.06, length + 0.05), { color: NEON.wall, position: [position[0], position[1] + tall, position[2]], rotation }));
  }
 }
 return withLit(solid, lit, 0.8);
}

// Postes cada cuatro metros, tres barras y la de arriba encendida
export function createFences(runs, heightAt) {
 const solid = [], lit = [];
 for (const [a, b] of runs) {
  const { position, rotation, length } = along(a, b, heightAt(a.x, a.z));
  solid.push(piece(drum(0.06, 0.07, 1.6, 6), { color: METAL.mid, position: [a.x, position[1], a.z] }));
  for (const y of [0.45, 0.95]) solid.push(piece(box(0.05, 0.06, length), { color: METAL.light, position: [position[0], position[1] + y, position[2]], rotation }));
  lit.push(piece(box(0.07, 0.07, length), { color: NEON.fence, position: [position[0], position[1] + 1.5, position[2]], rotation }));
 }
 return withLit(solid, lit, 0.9);
}

// Un neumático tumbado; con franja clara en el canto para que se lea de noche
export function createTyre() {
 return merge([piece(drum(0.36, 0.36, 0.26, 14), { color: TYRE }), piece(drum(0.37, 0.37, 0.05, 14), { color: "#d9d4e4", position: [0, 0.105, 0] })]);
}

// Muro de neumáticos: pilas de dos, cada una medio paso más allá
export function createTyreWalls(runs, heightAt) {
 const pieces = [];
 for (const run of runs) {
  for (let i = 1; i < run.length; i++) {
   const a = run[i - 1], b = run[i], length = Math.hypot(b.x - a.x, b.z - a.z), steps = Math.max(1, Math.round(length / 0.72));
   for (let k = 0; k < steps; k++) {
    const x = a.x + ((b.x - a.x) * k) / steps, z = a.z + ((b.z - a.z) * k) / steps, y = heightAt(x, z);
    for (const level of [0, 1]) pieces.push(piece(drum(0.36, 0.36, 0.26, 10), { color: (k + level) % 2 ? TYRE : "#f2eef6", position: [x, y + level * 0.27, z] }));
   }
  }
 }
 return merge(pieces);
}

export const FLOOD = { height: 7.2, head: [1.6, 0.7, 0.3] };
export function createFloodlight() {
 const [w, h, d] = FLOOD.head;
 return withLit(
  [piece(drum(0.11, 0.16, FLOOD.height, 8), { bottom: METAL.dark, top: METAL.mid }), piece(box(w + 0.12, h + 0.12, d), { color: METAL.dark, position: [0, FLOOD.height, -0.06] })],
  [piece(box(w, h, 0.06), { color: "#f4f6ff", position: [0, FLOOD.height + 0.06, d / 2 - 0.02] })],
  1.4,
 );
}

// Paredes y tejado del garaje, abierto hacia la pista; un marco de neón alrededor de la boca
export function createGarage({ width, depth, height, door }) {
 const half = width / 2, wall = 0.2, solid = [], lit = [];
 const dark = { bottom: "#211a36", top: "#3d3260" };
 solid.push(piece(box(wall, height, depth), { ...dark, position: [-half, 0, 0] }), piece(box(wall, height, depth), { ...dark, position: [half, 0, 0] }));
 const side = (width - door) / 2;
 for (const sign of [-1, 1]) solid.push(piece(box(side, height, wall), { ...dark, position: [sign * (door / 2 + side / 2), 0, -depth / 2] }));
 solid.push(piece(box(door, height - 2.3, wall), { ...dark, position: [0, 2.3, -depth / 2] }));
 solid.push(piece(box(width + 0.5, 0.25, depth + 0.6), { color: "#2a2244", position: [0, height, 0.1] }));
 solid.push(piece(box(width - 0.2, 0.04, depth - 0.2), { color: "#3a3446", position: [0, 0.02, 0] }));
 for (const sign of [-1, 1]) lit.push(piece(box(0.12, height - 0.2, 0.12), { color: NEON.garage, position: [sign * (half - 0.05), 0, depth / 2] }));
 lit.push(piece(box(width, 0.12, 0.12), { color: NEON.garage, position: [0, height - 0.2, depth / 2] }));
 lit.push(piece(box(door + 0.2, 0.08, 0.08), { color: NEON.garage, position: [0, 2.3, -depth / 2 - 0.12] }));
 return withLit(solid, lit, 1.2);
}

// El tablón de las vueltas: dos postes, el panel y un marco de neón; la cara con los tiempos va aparte, en un lienzo
export function createLapBoard({ width, height, y }) {
 const dark = { bottom: "#211a36", top: "#3d3260" }, span = width / 2 - 0.16, solid = [], lit = [];
 for (const x of [-span, span]) solid.push(piece(drum(0.07, 0.09, y + height / 2, 8), { ...dark, position: [x, 0, -0.08] }));
 solid.push(piece(box(width, height, 0.12), { color: "#120c24", position: [0, y - height / 2, 0] }));
 for (const x of [-1, 1]) lit.push(piece(box(0.07, height + 0.07, 0.07), { color: NEON.fence, position: [(x * (width + 0.07)) / 2, y - height / 2 - 0.035, 0.04] }));
 for (const top of [0, 1]) lit.push(piece(box(width + 0.14, 0.07, 0.07), { color: NEON.fence, position: [0, y - height / 2 + top * height - 0.035, 0.04] }));
 return withLit(solid, lit, 1.2);
}


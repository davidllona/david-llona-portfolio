import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { merge, piece } from "../../living/kit/geometry";
import { METAL, withLit } from "../models";
import { hidesSign } from "./outfield";
import { CURVES, FLOODLIGHTS, HALF, KERB, LIFT, RAIL, RAILS, SAMPLES, STRAIGHT, TUNNEL, TURBOS, across, roadHeight, sampleAt, surfaceAt } from "./track";

const ASPHALT = ["#2b2733", "#322d3b"];
const KERB_COLORS = ["#e8303f", "#f2eef6"];
const LINE = "#ece8f4";
const TYRE = "#1d1a22";
const NEON = { wall: "#62f6e6", fence: "#ff4fb0", pit: "#d8ff5c" };
const box = (w, h, d) => new THREE.BoxGeometry(w, h, d).translate(0, h / 2, 0);
const drum = (top, bottom, tall, sides = 12) => new THREE.CylinderGeometry(top, bottom, tall, sides, 1).translate(0, tall / 2, 0);
const hoop = (r, thick, sides = 48) => new THREE.TorusGeometry(r, thick, 6, sides).rotateX(Math.PI / 2);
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
   return [p.x, roadHeight(one, side) + LIFT + lift, p.z];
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
 const kerbs = runsOf((one) => surfaceAt(one.s, KERB.from + 0.1) === "kerb").flatMap((run) =>
  [-1, 1].map((side) => band(run, side * KERB.from, side * KERB.to, { lift: 0.025, color: (one) => KERB_COLORS[one.s % 2] })),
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
   const { position, rotation, length } = along(a, b), from = heightAt(a.x, a.z) - 0.1, to = heightAt(b.x, b.z) - 0.1;
   // En las cuestas el tramo se inclina con el suelo, sin escalones
   const slope = new THREE.Matrix4().set(1, 0, 0, 0, 0, 1, (to - from) / length, (from + to) / 2, 0, 0, 1, 0, 0, 0, 0, 1);
   solid.push(piece(box(thick, tall, length + 0.05).applyMatrix4(slope), { bottom: "#2a2340", top: "#4a4068", position, rotation }));
   lit.push(piece(box(Math.min(0.2, thick * 0.6), 0.06, length + 0.05).translate(0, tall, 0).applyMatrix4(slope), { color: NEON.wall, position, rotation }));
  }
 }
 return withLit(solid, lit, 0.8);
}

// Postes cada cuatro metros, dos barras y la de arriba encendida; a la altura de la cintura, para que la recta no corte la vista de la llegada
export function createFences(runs, heightAt) {
 const solid = [], lit = [];
 for (const [a, b] of runs) {
  const { position, rotation, length } = along(a, b, heightAt(a.x, a.z));
  solid.push(piece(drum(0.05, 0.06, 1.05, 6), { color: METAL.mid, position: [a.x, position[1], a.z] }));
  solid.push(piece(box(0.05, 0.05, length), { color: METAL.light, position: [position[0], position[1] + 0.45, position[2]], rotation }));
  lit.push(piece(box(0.05, 0.05, length), { color: NEON.fence, position: [position[0], position[1] + 0.98, position[2]], rotation }));
 }
 return withLit(solid, lit, 0.8);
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

// El foso: la base, tres postes y un aro de neón encima. La plataforma que gira va aparte, con el coche
export function createPit({ radius, roof, posts }) {
 const solid = [piece(drum(radius + 0.25, radius + 0.35, 0.06, 48), { color: "#2a2244" })], lit = [piece(hoop(radius + 0.3, 0.035), { color: NEON.pit, position: [0, 0.07, 0] })];
 for (let k = 0; k < posts; k++) {
  const angle = (k * Math.PI * 2) / posts, x = Math.sin(angle) * (radius + 0.3), z = Math.cos(angle) * (radius + 0.3);
  solid.push(piece(drum(0.08, 0.11, roof, 8), { bottom: "#211a36", top: "#4a4068", position: [x, 0, z] }));
  lit.push(piece(box(0.04, roof - 0.6, 0.04), { color: NEON.wall, position: [x - Math.sin(angle) * 0.1, 0.3, z - Math.cos(angle) * 0.1] }));
 }
 solid.push(piece(hoop(radius + 0.3, 0.14), { color: "#2a2244", position: [0, roof, 0] }));
 lit.push(piece(hoop(radius + 0.3, 0.06), { color: NEON.pit, position: [0, roof - 0.16, 0] }), piece(hoop(radius - 0.4, 0.04), { color: NEON.fence, position: [0, roof + 0.05, 0] }));
 return withLit(solid, lit, 1.2);
}

// La plataforma giratoria: un disco con rayas encendidas para que se vea que da vueltas
export function createTurntable(radius) {
 const solid = [piece(drum(radius, radius, 0.03, 48), { color: "#3a3446" })], lit = [];
 for (let k = 0; k < 6; k++) lit.push(piece(box(0.06, 0.01, radius - 0.5), { color: NEON.pit, position: [0, 0.03, 0], rotation: [0, (k * Math.PI) / 3, 0] }));
 return withLit(solid, lit, 0.8);
}

// La torre de tiempos: un pilar oscuro con cantos de neón; las caras con los tiempos van aparte, en un lienzo
export function createTimingTower({ width, height, depth }) {
 const solid = [piece(box(width + 0.3, 0.3, depth + 0.3), { color: "#2a2244" }), piece(box(width, height, depth), { bottom: "#120c24", top: "#211a36", position: [0, 0.3, 0] })], lit = [];
 for (const x of [-1, 1]) for (const z of [-1, 1]) lit.push(piece(box(0.06, height, 0.06), { color: NEON.fence, position: [(x * width) / 2, 0.3, (z * depth) / 2] }));
 lit.push(piece(box(width + 0.12, 0.1, depth + 0.12), { color: NEON.pit, position: [0, height + 0.3, 0] }));
 return withLit(solid, lit, 1.2);
}

// El perfil del túnel, de muro a muro y en el sentido de las agujas visto desde la entrada: paredes rectas y bóveda
function tunnelProfile(wide, high) {
 const wall = 1.6, out = [[-wide, 0]];
 for (let k = 0; k <= 12; k++) {
  const a = Math.PI - (k * Math.PI) / 12;
  out.push([Math.cos(a) * wide, wall + Math.sin(a) * (high - wall)]);
 }
 out.push([wide, 0]);
 return out;
}
// Una piel que sigue la pista por el perfil; «inward» la gira para verla desde dentro
function skin(samples, profile, inward) {
 const positions = [], rows = samples.map((one) => profile.map(([side, y]) => {
  const p = across(one, side);
  return [p.x, roadHeight(one, 0) + y, p.z];
 }));
 for (let i = 1; i < rows.length; i++) {
  for (let k = 1; k < profile.length; k++) {
   const a = rows[i - 1][k - 1], b = rows[i][k - 1], c = rows[i - 1][k], d = rows[i][k];
   positions.push(...(inward ? [...a, ...c, ...b, ...b, ...c, ...d] : [...a, ...b, ...c, ...c, ...b, ...d]));
  }
 }
 const geometry = new THREE.BufferGeometry();
 geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
 return geometry;
}
// Un hilo de neón que recorre el perfil en el metro «s», un poco hacia dentro
function ring(one, profile, color) {
 return profile.slice(1, -1).map(([side, y], k, list) => {
  const next = list[k + 1];
  if (!next) return null;
  const a = across(one, side), b = across(one, next[0]), base = roadHeight(one, 0);
  const length = Math.hypot(b.x - a.x, next[1] - y, b.z - a.z), tilt = Math.atan2(next[1] - y, next[0] - side);
  return piece(new THREE.BoxGeometry(length, 0.07, 0.07), { color, position: [(a.x + b.x) / 2, base + (y + next[1]) / 2, (a.z + b.z) / 2], rotation: [0, one.heading, tilt] });
 }).filter(Boolean);
}

export function createTunnel() {
 const samples = [];
 for (let s = TUNNEL.from; s <= TUNNEL.to; s++) samples.push(sampleAt(s));
 const wide = RAIL + 0.35, inner = tunnelProfile(wide, TUNNEL.high), outer = tunnelProfile(wide + 0.35, TUNNEL.high + 0.35);
 const solid = [piece(skin(samples, inner, true), { bottom: "#1a1330", top: "#2a2244" }), piece(skin(samples, outer, false), { bottom: "#2a2244", top: "#3d3260" })];
 const lit = [];
 for (const one of [samples[0], samples.at(-1)]) lit.push(...ring(one, outer, NEON.fence));
 for (let k = 2; k < samples.length - 1; k += 3) lit.push(...ring(samples[k], tunnelProfile(wide - 0.08, TUNNEL.high - 0.08), k % 2 ? NEON.wall : NEON.fence));
 for (const side of [-1, 1]) {
  for (let k = 1; k < samples.length; k++) {
   const { position, rotation, length } = along(across(samples[k - 1], side * (wide - 0.1)), across(samples[k], side * (wide - 0.1)), roadHeight(samples[k], 0) + 1.05);
   lit.push(piece(box(0.06, 0.06, length + 0.02), { color: NEON.pit, position, rotation }));
  }
 }
 return withLit(solid, lit, 1.4);
}

// Las placas de turbo: una chapa oscura con tres flechas encendidas que apuntan hacia delante
export function createTurboPads() {
 const solid = [], lit = [];
 for (const s of TURBOS) {
  for (let k = 0; k < 6; k++) {
   const one = sampleAt(s + k), y = roadHeight(one, 0) + LIFT + 0.015;
   solid.push(piece(box(4.2, 0.012, 1.02), { color: "#141020", position: [one.x, y, one.z], rotation: [0, one.heading, 0] }));
   if (k % 2) continue;
   for (const side of [-1, 1]) {
    const p = across(one, side * 0.7);
    lit.push(piece(box(0.22, 0.014, 1.5), { color: NEON.pit, position: [p.x, y + 0.005, p.z], rotation: [0, one.heading - side * 0.65, 0] }));
   }
  }
 }
 return withLit(solid, lit, 1.6);
}

// Lo que pasa cerca de la pista y hace notar la velocidad: balizas sobre los guardarraíles, farolas y pórticos de neón sobre el asfalto
export const TRACKSIDE = { post: 7, lamp: 24, gantries: [120, 300] };
const outside = (one) => -Math.sign(one.curve);

function markerPosts(heightAt, solid, lit) {
 RAILS.forEach((run) =>
  run.forEach((p, i) => {
   if (i % TRACKSIDE.post) return;
   const y = heightAt(p.x, p.z);
   solid.push(piece(drum(0.05, 0.06, 1.15, 6), { color: METAL.dark, position: [p.x, y, p.z] }));
   lit.push(piece(drum(0.07, 0.07, 0.16, 6), { color: i % (TRACKSIDE.post * 2) ? NEON.wall : NEON.fence, position: [p.x, y + 1.15, p.z] }));
  }),
 );
}

// Las tablas de las curvas cerradas, una flecha en cada una, de cara a quien llega y detrás de los neumáticos: rojas y blancas como los pianos.
// «phase» son los metros de recorrido: la luz corre de tabla en tabla hacia donde sigue la pista
const ARROW = { every: 4, out: 0.75, size: 1.1, lift: 0.7, thick: 0.05 };
const rounded = (w, h, r) => {
 const shape = new THREE.Shape(), x = w / 2, y = h / 2;
 shape.moveTo(-x + r, -y).lineTo(x - r, -y).quadraticCurveTo(x, -y, x, -y + r).lineTo(x, y - r).quadraticCurveTo(x, y, x - r, y);
 return shape.lineTo(-x + r, y).quadraticCurveTo(-x, y, -x, y - r).lineTo(-x, -y + r).quadraticCurveTo(-x, -y, -x + r, -y);
};
const slab = (shape, depth) => new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false, curveSegments: 5 });
export function createArrows(heightAt) {
 const { size, lift, thick } = ARROW, parts = [];
 for (const one of CURVES) {
  const p = across(one, outside(one) * (RAIL + ARROW.out));
  if (one.s % ARROW.every || inTunnel(one.s, 4) || !clearOfTrack(p, RAIL + 0.4)) continue;
  // Un rumbo que crece es una curva a la izquierda, y quien llega ve la izquierda de la tabla en -x
  const point = -Math.sign(one.curve), y = lift + size / 2;
  const head = new THREE.Shape([[-0.24, 0.32], [0.02, 0.32], [0.28, 0], [0.02, -0.32], [-0.24, -0.32], [0.02, 0]].map(([x, h]) => new THREE.Vector2(x * point, h)));
  const board = withLit(
   [piece(box(0.09, lift + 0.2, 0.06), { color: METAL.dark, position: [0, -0.1, -thick - 0.05] }), piece(slab(rounded(size, size, 0.14), 0.02), { color: METAL.dark, position: [0, y, -thick - 0.02] }), piece(slab(rounded(size, size, 0.14), thick), { color: "#f2eef6", position: [0, y, -thick] }), piece(slab(rounded(size - 0.1, size - 0.1, 0.1), 0.01), { color: "#e8303f", position: [0, y, 0] })],
   [piece(slab(head, 0.015), { color: "#fff6e8", position: [0, y, 0.01] })],
  );
  board.rotateY(one.heading + Math.PI).translate(p.x, heightAt(p.x, p.z), p.z);
  board.setAttribute("phase", new THREE.BufferAttribute(new Float32Array(board.attributes.position.count).fill(one.s), 1));
  parts.push(board);
 }
 const whole = mergeGeometries(parts);
 parts.forEach((one) => one.dispose());
 return whole;
}

function lamps(heightAt, solid, lit) {
 for (let s = 12, k = 0; s < SAMPLES.length; s += TRACKSIDE.lamp, k++) {
  const one = sampleAt(s), side = k % 2 ? 1 : -1, p = across(one, side * (RAIL + 0.6));
  if (!clearOfTrack(p, RAIL + 0.3) || inTunnel(s, 3) || hidesSign(p)) continue;
  const y = heightAt(p.x, p.z), arm = across(one, side * (RAIL - 0.5));
  solid.push(piece(drum(0.06, 0.09, 4.6, 6), { color: METAL.mid, position: [p.x, y, p.z] }));
  solid.push(piece(box(0.06, 0.06, 1.2), { color: METAL.mid, position: [(p.x + arm.x) / 2, y + 4.55, (p.z + arm.z) / 2], rotation: [0, Math.atan2(arm.x - p.x, arm.z - p.z), 0] }));
  lit.push(piece(box(0.34, 0.08, 0.5), { color: "#f4f6ff", position: [arm.x, y + 4.45, arm.z], rotation: [0, one.heading, 0] }));
 }
}

function gantries(heightAt, solid, lit) {
 for (const s of TRACKSIDE.gantries) {
  const one = sampleAt(s), reach = s > STRAIGHT.from && s < STRAIGHT.to ? STRAIGHT.fence + 0.3 : RAIL + 0.3;
  const ends = [-1, 1].map((side) => across(one, side * reach)), y = Math.min(...ends.map((p) => heightAt(p.x, p.z))), top = 5.6;
  for (const p of ends) solid.push(piece(box(0.3, top, 0.3), { bottom: "#211a36", top: "#3d3260", position: [p.x, y, p.z] }));
  const width = reach * 2 + 0.3, turn = one.heading;
  solid.push(piece(box(width, 0.5, 0.4), { color: "#2a2244", position: [one.x, y + top, one.z], rotation: [0, turn, 0] }));
  for (const lift of [-0.06, 0.52]) lit.push(piece(box(width, 0.08, 0.44), { color: lift < 0 ? NEON.wall : NEON.fence, position: [one.x, y + top + lift, one.z], rotation: [0, turn, 0] }));
 }
}

const inTunnel = (s, margin) => s > TUNNEL.from - margin && s < TUNNEL.to + margin;
const clearOfTrack = (p, reach) => SAMPLES.every((one) => Math.hypot(one.x - p.x, one.z - p.z) > reach);

export function createTrackside(heightAt) {
 const solid = [], lit = [];
 markerPosts(heightAt, solid, lit);
 lamps(heightAt, solid, lit);
 gantries(heightAt, solid, lit);
 return withLit(solid, lit, 1.3);
}


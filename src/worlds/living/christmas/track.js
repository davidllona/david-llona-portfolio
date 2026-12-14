import * as THREE from "three";
import { height } from "../layout.js";

// Baja desde la cima de la colina del noroeste hasta el llano; pasa al sur del carillón y se cuela entre el arce y la casa roja
const ROUTE = [
 [-32.3, -18.9],
 [-29.6, -18.6],
 [-26.8, -17.4],
 [-24.2, -16.6],
 [-21, -16.7],
 [-17.4, -17.2],
];
export const HALF_WIDTH = 1.2;
// Medio ancho del trineo de patín a patín: lo que le queda para girar es HALF_WIDTH menos esto
export const SLED_HALF = 0.6;
export const BANK = { width: 0.45, height: 0.3 };
const STEP = 0.4;
const LIFT = 0.04;

function sample() {
 const curve = new THREE.CatmullRomCurve3(ROUTE.map(([x, z]) => new THREE.Vector3(x, 0, z)), false, "centripetal");
 const count = Math.ceil(curve.getLength() / STEP);
 return curve.getSpacedPoints(count).map((point, i, all) => {
  const next = all[Math.min(i + 1, all.length - 1)], previous = all[Math.max(i - 1, 0)];
  const dx = next.x - previous.x, dz = next.z - previous.z, span = Math.hypot(dx, dz);
  return { x: point.x, z: point.z, dx: dx / span, dz: dz / span, along: i * (curve.getLength() / count) };
 });
}

export const TRACK = sample();
export const LENGTH = TRACK.at(-1).along;
export const START = TRACK[0];

const REACH = HALF_WIDTH + BANK.width + 0.3;
export const BOUNDS = {
 x0: Math.min(...TRACK.map((point) => point.x)) - REACH,
 x1: Math.max(...TRACK.map((point) => point.x)) + REACH,
 z0: Math.min(...TRACK.map((point) => point.z)) - REACH,
 z1: Math.max(...TRACK.map((point) => point.z)) + REACH,
};
export const onTrack = (x, z) => TRACK.some((point) => (point.x - x) ** 2 + (point.z - z) ** 2 < REACH * REACH);

export function trackAt(along, offset = 0) {
 const t = Math.min(TRACK.length - 1.001, Math.max(0, along / (LENGTH / (TRACK.length - 1))));
 const a = TRACK[Math.floor(t)], b = TRACK[Math.floor(t) + 1], k = t - Math.floor(t);
 const dx = a.dx + (b.dx - a.dx) * k, dz = a.dz + (b.dz - a.dz) * k, span = Math.hypot(dx, dz);
 const x = a.x + (b.x - a.x) * k - (dz / span) * offset, z = a.z + (b.z - a.z) * k + (dx / span) * offset;
 return { x, z, y: height(x, z) + LIFT, dx: dx / span, dz: dz / span };
}

const SNOW = new THREE.Color("#e9f0f7"), PACKED = new THREE.Color("#c2d1e2"), GROOVE = new THREE.Color("#a7bad1"), RIDGE = new THREE.Color("#f4f8fc");

export function createTrackGeometry() {
 const across = [
  [-HALF_WIDTH - BANK.width, 0, SNOW],
  [-HALF_WIDTH - BANK.width * 0.5, BANK.height, RIDGE],
  [-HALF_WIDTH, 0.02, PACKED],
  [-HALF_WIDTH * 0.35, 0, GROOVE],
  [HALF_WIDTH * 0.35, 0, GROOVE],
  [HALF_WIDTH, 0.02, PACKED],
  [HALF_WIDTH + BANK.width * 0.5, BANK.height, RIDGE],
  [HALF_WIDTH + BANK.width, 0, SNOW],
 ];
 const positions = [], colors = [], index = [];
 TRACK.forEach((point, row) => {
  const ends = Math.min(1, point.along / 0.8, (LENGTH - point.along) / 0.8);
  for (const [offset, rise, tone] of across) {
   const x = point.x - point.dz * offset, z = point.z + point.dx * offset;
   positions.push(x, height(x, z) + LIFT + rise * ends, z);
   colors.push(tone.r, tone.g, tone.b);
  }
  if (row === 0) return;
  const a = (row - 1) * across.length, b = row * across.length;
  for (let k = 0; k < across.length - 1; k++) index.push(a + k, b + k, a + k + 1, a + k + 1, b + k, b + k + 1);
 });
 const geometry = new THREE.BufferGeometry();
 geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
 geometry.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
 geometry.setIndex(index);
 return geometry;
}

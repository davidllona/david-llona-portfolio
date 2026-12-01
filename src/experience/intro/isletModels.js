import * as THREE from "three";
import { blade, blob, merge, piece, randomFrom, tube } from "../../worlds/living/kit/geometry";
import { BARK, WOOD } from "../../worlds/living/kit/palette";

export const ISLET = { rx: 3.0, rz: 3.4, depth: 3.0 };
const lobes = (angle) => 1 + 0.13 * Math.sin(angle * 2 + 0.7) + 0.09 * Math.sin(angle * 3 + 2.2) + 0.05 * Math.sin(angle * 5 + 4.1) + 0.03 * Math.sin(angle * 9 + 1.3);
export const isletEdge = (x, z) => {
 const angle = Math.atan2(z / ISLET.rz, x / ISLET.rx);
 return Math.hypot(x / ISLET.rx, z / ISLET.rz) / lobes(angle);
};

const GRASS = ["#49633d", "#77a057"];
const MOSS = "#678049";
const STONE = "#9c8d82";
const ANGLES = 36;

function profile(random, count, rx, rz, outline) {
 const sections = Array.from({ length: count }, (_, i) => {
  const angle = ((i + (random() - 0.5) * 0.58) / count) * Math.PI * 2;
  return { angle, x: Math.cos(angle) * rx * outline(angle), z: Math.sin(angle) * rz * outline(angle) };
 });
 return (scale, y, { rough = 0.02, wave = 0.05, lean = [0, 0], dip = 0, offset = 0 } = {}) =>
  sections.map(({ angle, x, z }) => {
   const reach = scale * (1 + (random() - 0.5) * 2 * rough);
   const layer = 0.55 * Math.sin(2 * angle + offset) + 0.45 * Math.sin(5 * angle - offset);
   const height = y + wave * (layer * 0.75 + (random() - 0.5) * 0.5) + dip * Math.cos(angle - 0.65);
   return new THREE.Vector3(lean[0] + x * reach, height, lean[1] + z * reach);
  });
}

function builder(random) {
 const positions = [], colors = [];
 const a = new THREE.Color(), b = new THREE.Color(), c = new THREE.Color(), moss = new THREE.Color(MOSS);
 const face = (p, q, r, shade, lowY, highY, mossCover) => {
  for (const point of [p, q, r]) {
   const { x, y, z } = point;
   positions.push(x, y, z);
   const along = THREE.MathUtils.clamp((y - lowY) / (highY - lowY), 0, 1);
   const patch = Math.max(0, Math.sin(x * 2.4 + z * 1.6) * Math.cos(z * 2.2 - y * 1.3));
   c.copy(a).lerp(b, along).lerp(moss, patch * mossCover).multiplyScalar(shade);
   colors.push(c.r, c.g, c.b);
  }
 };
 const shade = (vary) => 1 + (random() - 0.5) * 2 * vary;
 return {
  band(upper, lower, low, high, { vary = 0.09, mossCover = 0 } = {}) {
   a.set(low);
   b.set(high);
   const lowY = Math.min(...lower.map((point) => point.y));
   const highY = Math.max(lowY + 0.06, ...upper.map((point) => point.y));
   for (let i = 0; i < upper.length; i++) {
    const j = (i + 1) % upper.length;
    face(upper[i], upper[j], lower[i], shade(vary), lowY, highY, mossCover);
    face(upper[j], lower[j], lower[i], shade(vary), lowY, highY, mossCover);
   }
  },
  fan(edge, centre, low, high, up) {
   a.set(low);
   b.set(high);
   const lowY = Math.min(centre.y, ...edge.map((point) => point.y));
   const highY = Math.max(lowY + 0.06, centre.y, ...edge.map((point) => point.y));
   for (let i = 0; i < edge.length; i++) {
    const j = (i + 1) % edge.length;
    face(edge[up ? j : i], edge[up ? i : j], centre, shade(0.08), lowY, highY, 0);
   }
  },
  geometry() {
   const geometry = new THREE.BufferGeometry();
   geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
   geometry.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
   return geometry;
  },
 };
}

export function createIslet() {
 const random = randomFrom(0.61);
 const build = builder(randomFrom(0.417));
 const ring = profile(random, ANGLES, ISLET.rx, ISLET.rz, lobes);
 const inner = ring(0.42, 0.023, { wave: 0.015 });
 const margin = ring(0.76, 0.04, { rough: 0.06, wave: 0.048 });
 const edge = ring(1, -0.008, { rough: 0.032, wave: 0.062 });
 build.fan(inner, new THREE.Vector3(0.1, 0.025, 0.1), "#667f48", "#789652", true);
 build.band(inner, margin, "#68894d", "#789c54", { mossCover: 0.2 });
 build.band(margin, edge, "#5d884d", GRASS[1], { mossCover: 0.35 });

 const turf = ring(1.011, -0.19, { rough: 0.05, wave: 0.11, dip: 0.03 });
 const soil = ring(0.949, -0.32, { rough: 0.08, wave: 0.14, dip: 0.05 });
 const rock = ring(0.966, -0.57, { rough: 0.105, wave: 0.16, dip: 0.08 });
 build.band(edge, turf, GRASS[0], "#749956", { mossCover: 0.46 });
 build.band(turf, soil, "#695c44", "#65734a", { mossCover: 0.63 });
 build.band(soil, rock, "#746657", "#9b7955", { mossCover: 0.46 });

 const shelves = [
  { radius: 0.87, y: -0.94, rough: 0.115, wave: 0.25, dip: 0.12, lean: [0.07, 0.04], offset: 0.6, low: "#827873", high: "#af9f8c", mossCover: 0.37 },
  { radius: 0.84, y: -1.1, rough: 0.1, wave: 0.24, dip: 0.12, lean: [0.08, 0.07], offset: 0.6, low: "#806c59", high: STONE },
  { radius: 0.68, y: -1.48, rough: 0.125, wave: 0.23, dip: 0.13, lean: [-0.06, 0.12], offset: 1.1, low: "#787178", high: "#aa9b90" },
  { radius: 0.54, y: -1.65, rough: 0.145, wave: 0.2, dip: 0.13, lean: [-0.12, 0.13], offset: 1.1, low: "#73645c", high: "#938176" },
  { radius: 0.45, y: -2.05, rough: 0.17, wave: 0.2, dip: 0.1, lean: [-0.2, 0.16], offset: 1.7, low: "#655f64", high: "#928986" },
  { radius: 0.22, y: -2.53, rough: 0.21, wave: 0.18, lean: [-0.31, 0.18], offset: 2, low: "#514d54", high: "#81736e" },
 ];
 const ledges = [rock];
 for (const { radius, y, low, high, mossCover, ...shape } of shelves) {
  const ledge = ring(radius, y, shape);
  build.band(ledges.at(-1), ledge, low, high, { vary: 0.13, mossCover });
  ledges.push(ledge);
 }
 build.fan(ledges.at(-1), new THREE.Vector3(-0.47, -ISLET.depth, 0.2), "#403f49", "#676068", false);

 const pieces = [build.geometry()];
 for (let i = 0; i < 11; i++) {
  const row = i % 3 === 0 ? 2 : 1;
  const at = ledges[row][(i * 13 + 3) % ANGLES];
  const size = 0.12 + random() ** 1.5 * 0.24;
  pieces.push(piece(i % 2 ? blob(0) : new THREE.DodecahedronGeometry(1, 0), { bottom: "#655d5d", top: i % 3 === 1 ? MOSS : STONE, jitter: 0.18, vary: 0.12, seed: i + 10, position: [at.x * 0.99, at.y, at.z * 0.99], scale: [size * 1.2, size * 0.75, size * 0.66], rotation: [i, i * 2, i] }));
 }
 pieces.push(
  piece(new THREE.DodecahedronGeometry(1, 0), { bottom: "#625e62", top: "#929369", jitter: 0.17, vary: 0.12, seed: 31, position: [-2.2, 0.085, 1.7], scale: [0.37, 0.24, 0.33] }),
  piece(blob(0), { bottom: "#6b6469", top: "#a8a095", jitter: 0.18, vary: 0.12, seed: 32, position: [2.25, 0.06, 1.9], scale: [0.26, 0.17, 0.24] }),
 );
 for (let i = 0; i < 14; i++) {
  const at = edge[(i * 13 + 2) % ANGLES];
  const facing = Math.atan2(at.z, at.x) + Math.PI / 2;
  for (let sprig = 0; sprig < 3; sprig++) {
   const around = (sprig - 1) * 0.105;
   const x = at.x * 0.993 + Math.cos(facing) * around, z = at.z * 0.993 + Math.sin(facing) * around;
   const height = 0.05 + random() * 0.12, spill = 0.06 + random() * 0.2;
   pieces.push(piece(blade([[x, at.y - 0.02, z], [x * 1.014, at.y + height, z * 1.014], [x * 1.03, at.y + height - spill, z * 1.03]], 0.047, { facing }), { bottom: "#526e42", top: "#9cac66", vary: 0.09, seed: i * 3 + sprig }));
  }
 }
 for (const [i, index] of [3, 7, 11, 16, 24, 31].entries()) {
  const at = soil[index], out = ledges[1][index], under = ledges[2][index];
  const points = [[at.x * 0.95, at.y + 0.13, at.z * 0.95], [at.x * 1.013, at.y - 0.11, at.z * 1.013], [out.x * 1.025, out.y - 0.04, out.z * 1.025], [under.x * 1.06, under.y - 0.16 - random() * 0.2, under.z * 1.06]];
  pieces.push(piece(tube(points, (t) => 0.066 * (1 - t) ** 1.2 + 0.007, { sides: 5, segments: 6 }), { bottom: "#544337", top: "#8f7250", vary: 0.11, seed: i }));
 }
 return merge(pieces);
}

export function createFloater(seed) {
 const random = randomFrom(seed);
 const build = builder(random);
 const ring = profile(random, 10, 0.95, 0.82, (angle) => 1 + Math.sin(3 * angle) * 0.15);
 const edge = ring(0.96, 0.45, { rough: 0.12, wave: 0.2 });
 const shank = ring(0.93, 0.23, { rough: 0.16, wave: 0.12 });
 const shoulder = ring(0.81, -0.05, { rough: 0.2, wave: 0.2, dip: 0.12 });
 const taper = ring(0.42, -0.57, { rough: 0.22, wave: 0.19, lean: [0.15, 0.02] });
 build.fan(edge, new THREE.Vector3(0.07, 0.49, 0.13), "#5a7d47", "#8ba85d", true);
 build.band(edge, shank, GRASS[0], GRASS[1], { mossCover: 0.45 });
 build.band(shank, shoulder, "#86756b", STONE, { mossCover: 0.24 });
 build.band(shoulder, taper, "#66626b", "#918180", { vary: 0.16 });
 build.fan(taper, new THREE.Vector3(0.19, -1.02, 0.09), "#49454d", "#7e7474", false);
 return merge([build.geometry()]);
}

export function createTreeExtras() {
 const random = randomFrom(0.37);
 const bark = BARK.old;
 const pieces = [];
 for (let i = 0; i < 6; i++) {
  const angle = (i / 6) * Math.PI * 2 + 0.3 + random() * 0.5;
  const reach = 1.15 + random() * 0.6;
  const dx = Math.cos(angle), dz = Math.sin(angle);
  pieces.push(piece(tube([[dx * 0.05, 0.85, dz * 0.05], [dx * reach * 0.4, 0.34, dz * reach * 0.4], [dx * reach * 0.8, 0.1, dz * reach * 0.8], [dx * reach, -0.14, dz * reach]], (t) => 0.27 - t * 0.21, { sides: 5, segments: 6 }), { bottom: bark[0], top: bark[1], jitter: 0.02, vary: 0.08, seed: i }));
 }
 const tones = [
  ["#2e654e", "#77a766"],
  ["#40794e", "#a8b967"],
  ["#376a55", "#7cac77"],
  ["#6c813d", "#c2bb72"],
 ];
 [
  [-2.9, 3.1, -0.1, 0.5], [-2.6, 4.3, -0.9, 0.58], [-1.2, 5.1, -0.9, 0.55], [0.15, 4.85, -0.9, 0.6], [1.75, 4.25, -0.2, 0.52], [1.95, 3.3, -0.8, 0.55],
  [0.9, 3.1, 0.35, 0.46], [-0.95, 3.75, 0.85, 0.52], [-3.1, 3.8, 0.3, 0.42], [0.3, 4.4, 0.65, 0.46], [-1.6, 4.6, 0.6, 0.44], [1.1, 4.75, -0.75, 0.42],
  [2.3, 3.75, 0.1, 0.4], [-2.0, 3.0, 0.7, 0.42], [-0.2, 3.25, 0.95, 0.4], [1.5, 3.7, 0.6, 0.4],
 ].forEach(([x, y, z, size], i) => {
  const [bottom, top] = tones[i % tones.length];
  const slant = (random() - 0.5) * 0.8;
  pieces.push(piece(blob(1), { bottom, top, jitter: 0.22, vary: 0.07, seed: i * 7 + 1, position: [x, y, z], rotation: [slant, random() * 6, slant * 0.6], scale: [size * 1.12, size * (0.56 + random() * 0.32), size * 0.82] }));
 });
 [[0.88, 3.43, -0.29], [-2.03, 3.28, -0.37], [-0.35, 3.01, 0.31], [-1.71, 3.74, 0.61], [0.25, 3.17, -0.71], [1.44, 3.24, -0.77], [-2.63, 3.17, 0.12]].forEach(([x, y, z], i) => {
  const length = 0.63 + random() * 0.62, lean = (random() - 0.5) * 0.22;
  const from = (t) => [x + Math.sin(t * 3.8) * (lean + 0.03), y - t * length, z + Math.sin(t * 2.6) * 0.09];
  pieces.push(piece(tube([from(0), from(0.34), from(0.65), from(1)], (t) => 0.015 - t * 0.011, { sides: 4, segments: 6 }), { bottom: "#7e9554", top: "#3f7752" }));
  for (let j = 0; j < 5; j++) {
   const at = from(0.22 + j * 0.16);
   const side = j % 2 ? 1 : -1;
   const reach = 0.09 + random() * 0.1;
   const tip = [at[0] + side * reach, at[1] - reach * 0.66, at[2] + reach * 0.29];
   pieces.push(piece(blade([at, [at[0] + side * reach * 0.5, at[1] - reach * 0.13, at[2] + reach * 0.16], tip], 0.067, { facing: Math.PI / 2 + i * 0.45 }), { bottom: "#84ad62", top: "#4e8d59", vary: 0.08, seed: i * 5 + j }));
  }
 });
 return merge(pieces);
}
export const TREE_LANTERNS = [[0.95, 2.72, -0.1, 0.55], [-2.05, 2.5, -0.2, 0.5], [-0.45, 2.38, 0.5, 0.45], [-1.55, 3.0, 0.85, 0.5]];

export function createLanternFrame(thread = 0.5) {
 const dark = "#2e2620";
 return merge([
  piece(new THREE.CylinderGeometry(0.006, 0.006, thread, 3), { color: dark, position: [0, 0.2 + thread / 2, 0] }),
  piece(new THREE.ConeGeometry(0.12, 0.1, 4), { color: WOOD.dark, position: [0, 0.16, 0], rotation: [0, Math.PI / 4, 0] }),
  piece(new THREE.BoxGeometry(0.15, 0.025, 0.15), { color: WOOD.dark, position: [0, -0.115, 0] }),
  ...[[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([x, z]) => piece(new THREE.BoxGeometry(0.016, 0.22, 0.016), { color: dark, position: [x * 0.066, 0, z * 0.066] })),
 ]);
}

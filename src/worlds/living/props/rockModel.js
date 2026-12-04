import * as THREE from "three";
import { ConvexGeometry } from "three/examples/jsm/geometries/ConvexGeometry.js";
import { randomFrom } from "../kit/geometry";

export const BLUESTONE = { dark: "#5f6a7a", mid: "#8793a3", light: "#aab5c3", edge: "#c3ccd8" };
export const WET_STONE = { dark: "#454d5a", mid: "#626c7a", light: "#7f8a98", edge: "#97a2b0" };
const MOSS = { top: ["#5d7a3a", "#6c8a43", "#7b9752"].map((color) => new THREE.Color(color)), lip: new THREE.Color("#4a6430"), thick: 0.05, drop: 0.13 };

const SHAPES = {
 chunk: { x: 0.9, z: 0.74, top: 0.86, taper: 0.8 },
 slab: { x: 1.0, z: 0.8, top: 0.5, taper: 0.88 },
 tall: { x: 0.68, z: 0.62, top: 1.22, taper: 0.7 },
 wedge: { x: 0.96, z: 0.66, top: 0.78, taper: 0.74, tilt: 0.3 },
};
export const ROCK_SHAPES = Object.keys(SHAPES);

const hex = (value) => new THREE.Color(value);

// Musgo como capa propia: un cojín facetado sobre la coronación, con una esquina calva y un fleco que cae por los lados
function addMoss(place, normal, shape, random, positions, colors) {
 const key = (v) => `${v.x.toFixed(4)},${v.y.toFixed(4)},${v.z.toFixed(4)}`;
 const bald = random() * Math.PI * 2, baldReach = shape.x * (0.2 + random() * 0.3);
 const tops = [];
 for (let i = 0; i < place.count; i += 3) {
  if (normal.getY(i) < 0.55) continue;
  const tri = [0, 1, 2].map((k) => new THREE.Vector3().fromBufferAttribute(place, i + k));
  const cx = (tri[0].x + tri[1].x + tri[2].x) / 3, cz = (tri[0].z + tri[1].z + tri[2].z) / 3;
  if (cx * Math.cos(bald) + cz * Math.sin(bald) > baldReach) continue;
  tops.push({ tri, n: new THREE.Vector3(normal.getX(i), normal.getY(i), normal.getZ(i)) });
 }
 const lifts = new Map();
 for (const { tri, n } of tops) for (const v of tri) lifts.set(key(v), (lifts.get(key(v)) ?? new THREE.Vector3()).add(n));
 const lifted = (v) => v.clone().addScaledVector(lifts.get(key(v)).clone().normalize(), MOSS.thick);
 const drops = new Map();
 const dropped = (v) => {
  if (!drops.has(key(v))) {
   const out = new THREE.Vector3(v.x, 0, v.z).normalize();
   const fall = MOSS.drop * (0.45 + random() * 1.1);
   drops.set(key(v), lifted(v).add(new THREE.Vector3(0, -fall, 0)).addScaledVector(out, 0.03 + fall * (1 - shape.taper) * 0.9));
  }
  return drops.get(key(v));
 };
 const face = (a, b, c, color) => {
  for (const v of [a, b, c]) {
   positions.push(v.x, v.y, v.z);
   colors.push(color.r, color.g, color.b);
  }
 };
 const edges = new Map();
 for (const { tri } of tops) {
  face(lifted(tri[0]), lifted(tri[1]), lifted(tri[2]), MOSS.top[Math.floor(random() * MOSS.top.length)]);
  for (let k = 0; k < 3; k++) {
   const a = tri[k], b = tri[(k + 1) % 3], id = [key(a), key(b)].sort().join("|");
   edges.set(id, edges.has(id) ? null : [a, b]);
  }
 }
 const normalOf = new THREE.Vector3(), side = new THREE.Vector3();
 for (const rim of edges.values()) {
  if (!rim) continue;
  let [a, b] = rim;
  normalOf.subVectors(lifted(b), lifted(a)).cross(side.subVectors(dropped(b), lifted(b)));
  if (normalOf.dot(side.set(a.x + b.x, 0, a.z + b.z)) < 0) [a, b] = [b, a];
  face(lifted(a), lifted(b), dropped(b), MOSS.lip);
  face(lifted(a), dropped(b), dropped(a), MOSS.lip);
 }
}

export function createBlock(seed, { shape = "chunk", moss = 1, stone = BLUESTONE, position, rotation, scale } = {}) {
 const random = randomFrom(seed);
 const s = SHAPES[shape];
 const bottom = -0.62;
 const tiltX = (random() - 0.5) * 0.3 + (s.tilt ?? 0), tiltZ = (random() - 0.5) * 0.24;
 const points = [];
 for (const sy of [0, 1]) {
  for (const sx of [-1, 1]) {
   for (const sz of [-1, 1]) {
    const narrow = sy ? s.taper * (0.9 + random() * 0.2) : 1;
    const cx = sx * s.x * narrow * (0.86 + random() * 0.24);
    const cz = sz * s.z * narrow * (0.86 + random() * 0.24);
    const cy = sy ? s.top * (0.88 + random() * 0.2) + cx * tiltX + cz * tiltZ : bottom;
    const bevel = (sy ? 0.16 : 0.1) + random() * 0.12;
    points.push(new THREE.Vector3(cx - sx * bevel, cy, cz), new THREE.Vector3(cx, cy, cz - sz * bevel), new THREE.Vector3(cx, cy + (sy ? -bevel : bevel) * 0.9, cz));
   }
  }
 }
 const hull = new ConvexGeometry(points);
 const place = hull.attributes.position, normal = hull.attributes.normal;
 const positions = [], colors = [];
 const dark = hex(stone.dark), mid = hex(stone.mid), light = hex(stone.light), edge = hex(stone.edge);
 const tone = new THREE.Color(), point = new THREE.Vector3();
 const clamp = THREE.MathUtils.clamp;
 for (let i = 0; i < place.count; i += 3) {
  const nx = normal.getX(i), ny = normal.getY(i), nz = normal.getZ(i);
  const broad = Math.max(Math.abs(nx), Math.abs(ny), Math.abs(nz)) > 0.9;
  const vary = 0.94 + random() * 0.12;
  for (let k = 0; k < 3; k++) {
   const { x, y, z } = point.fromBufferAttribute(place, i + k);
   const up = clamp((y - bottom) / (s.top - bottom), 0, 1);
   if (ny > 0.72) tone.copy(light).lerp(edge, 0.35);
   else if (!broad && ny > -0.2) tone.copy(light).lerp(edge, 0.3 + up * 0.5);
   else tone.copy(dark).lerp(mid, up * 0.9 + 0.1);
   tone.multiplyScalar(vary);
   positions.push(x, y, z);
   colors.push(tone.r, tone.g, tone.b);
  }
 }
 if (moss > 0) addMoss(place, normal, s, random, positions, colors);
 hull.dispose();
 const whole = new THREE.BufferGeometry();
 whole.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
 whole.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
 if (position || rotation || scale) {
  const helper = new THREE.Object3D();
  helper.position.set(...(position ?? [0, 0, 0]));
  helper.rotation.set(...(rotation ?? [0, 0, 0]));
  if (Array.isArray(scale)) helper.scale.set(...scale);
  else helper.scale.setScalar(scale ?? 1);
  helper.updateMatrix();
  whole.applyMatrix4(helper.matrix);
 }
 return whole;
}

export function createRock(seed, options) {
 const geometry = createBlock(seed, options);
 geometry.computeVertexNormals();
 geometry.computeBoundingSphere();
 return geometry;
}

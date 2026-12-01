import * as THREE from "three";
import { ConvexGeometry } from "three/examples/jsm/geometries/ConvexGeometry.js";
import { randomFrom } from "../kit/geometry";

export const BLUESTONE = { dark: "#5f6a7a", mid: "#8793a3", light: "#aab5c3", edge: "#c3ccd8" };
export const WET_STONE = { dark: "#454d5a", mid: "#626c7a", light: "#7f8a98", edge: "#97a2b0" };
const MOSS = ["#3f562d", "#7b9252"].map((color) => new THREE.Color(color));

const SHAPES = {
 chunk: { x: 0.9, z: 0.74, top: 0.86, taper: 0.8 },
 slab: { x: 1.0, z: 0.8, top: 0.5, taper: 0.88 },
 tall: { x: 0.68, z: 0.62, top: 1.22, taper: 0.7 },
 wedge: { x: 0.96, z: 0.66, top: 0.78, taper: 0.74, tilt: 0.3 },
};
export const ROCK_SHAPES = Object.keys(SHAPES);

const hex = (value) => new THREE.Color(value);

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
 const tone = new THREE.Color(), green = new THREE.Color();
 const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
 const ab = new THREE.Vector3(), ac = new THREE.Vector3(), point = new THREE.Vector3();
 const phase = random() * Math.PI * 2;
 const clamp = THREE.MathUtils.clamp;
 const smooth = THREE.MathUtils.smoothstep;
 for (let i = 0; i < place.count; i += 3) {
  const nx = normal.getX(i), ny = normal.getY(i), nz = normal.getZ(i);
  const broad = Math.max(Math.abs(nx), Math.abs(ny), Math.abs(nz)) > 0.9;
  const vary = 0.94 + random() * 0.12;
  a.fromBufferAttribute(place, i);
  b.fromBufferAttribute(place, i + 1);
  c.fromBufferAttribute(place, i + 2);
  ab.subVectors(b, a);
  ac.subVectors(c, a);
  const upper = moss > 0 && ny > -0.3 && Math.max(a.y, b.y, c.y) > s.top * 0.45;
  const divisions = upper ? clamp(Math.ceil(Math.max(ab.length(), ac.length(), b.distanceTo(c)) / 0.38), 1, 5) : 1;
  const vertex = (u, v) => {
   const { x, y, z } = point.copy(a).addScaledVector(ab, u / divisions).addScaledVector(ac, v / divisions);
   const up = clamp((y - bottom) / (s.top - bottom), 0, 1);
   if (ny > 0.72) tone.copy(light).lerp(edge, 0.35);
   else if (!broad && ny > -0.2) tone.copy(light).lerp(edge, 0.3 + up * 0.5);
   else tone.copy(dark).lerp(mid, up * 0.9 + 0.1);
   if (upper) {
    const islands = Math.sin(x * 7.7 + z * 4.3 + phase) * Math.cos(z * 6.6 - y * 1.8 + phase);
    const grain = Math.sin(z * 16.7 - x * 11.6 + y * 9.1 + phase);
    const growth = islands * 0.52 + grain * 0.16 + smooth(ny, -0.25, 0.75) * 0.27;
    const cover = smooth(growth, 0.1, 0.4) * smooth(up, 0.64, 0.88) * Math.min(moss, 1);
    green.copy(MOSS[0]).lerp(MOSS[1], 0.49 + grain * 0.17);
    tone.lerp(green, cover * 0.88);
   }
   tone.multiplyScalar(vary);
   positions.push(x, y, z);
   colors.push(tone.r, tone.g, tone.b);
  };
  for (let u = 0; u < divisions; u++) {
   for (let v = 0; v < divisions - u; v++) {
    vertex(u, v);
    vertex(u + 1, v);
    vertex(u, v + 1);
    if (u + v + 1 < divisions) {
     vertex(u + 1, v);
     vertex(u + 1, v + 1);
     vertex(u, v + 1);
    }
   }
  }
 }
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

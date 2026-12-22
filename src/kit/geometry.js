import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

export function randomFrom(seed) {
 let state = Math.floor(seed * 2147483647) || 1;
 return () => {
  state = (state + 0x6d2b79f5) | 0;
  let t = Math.imul(state ^ (state >>> 15), 1 | state);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
 };
}

function hash(x, y, z, seed) {
 const v = Math.sin(Math.round(x * 256) * 12.9898 + Math.round(y * 256) * 78.233 + Math.round(z * 256) * 37.719 + seed * 4.1414) * 43758.5453;
 return v - Math.floor(v);
}

const colorA = new THREE.Color();
const colorB = new THREE.Color();
const helper = new THREE.Object3D();

export function piece(source, { color = "#ffffff", bottom, top, jitter = 0, vary = 0, seed = 1, position, rotation, scale } = {}) {
 const geometry = source.index ? source.toNonIndexed() : source.clone();
 source.dispose();
 geometry.deleteAttribute("uv");
 geometry.deleteAttribute("normal");
 const points = geometry.attributes.position;

 if (jitter) {
  for (let i = 0; i < points.count; i++) {
   const x = points.getX(i), y = points.getY(i), z = points.getZ(i);
   points.setXYZ(i, x + (hash(x, y, z, seed) - 0.5) * 2 * jitter, y + (hash(y, z, x, seed + 1) - 0.5) * 2 * jitter, z + (hash(z, x, y, seed + 2) - 0.5) * 2 * jitter);
  }
 }

 geometry.computeBoundingBox();
 const { min, max } = geometry.boundingBox;
 const span = Math.max(max.y - min.y, 1e-4);
 colorA.set(bottom ?? color);
 colorB.set(top ?? color);
 const colors = new Float32Array(points.count * 3);
 const mixed = new THREE.Color();
 for (let i = 0; i < points.count; i += 3) {
  const shade = vary ? 1 + (hash(points.getX(i), points.getY(i + 1), points.getZ(i + 2), seed + 7) - 0.5) * 2 * vary : 1;
  for (let k = 0; k < 3; k++) {
   mixed.copy(colorA).lerp(colorB, (points.getY(i + k) - min.y) / span).multiplyScalar(shade);
   mixed.toArray(colors, (i + k) * 3);
  }
 }
 geometry.setAttribute("color", new THREE.BufferAttribute(colors, 3));

 if (position || rotation || scale) {
  helper.position.set(...(position ?? [0, 0, 0]));
  helper.rotation.set(...(rotation ?? [0, 0, 0]));
  if (Array.isArray(scale)) helper.scale.set(...scale);
  else helper.scale.setScalar(scale ?? 1);
  helper.updateMatrix();
  geometry.applyMatrix4(helper.matrix);
 }
 return geometry;
}

export function merge(pieces, { ground = 0, groundHeight = 1 } = {}) {
 const geometry = mergeGeometries(pieces);
 pieces.forEach((part) => part.dispose());
 if (ground) {
  const points = geometry.attributes.position;
  const colors = geometry.attributes.color;
  for (let i = 0; i < points.count; i++) {
   const shade = 1 - ground * (1 - Math.min(1, Math.max(0, points.getY(i) / groundHeight)));
   colors.setXYZ(i, colors.getX(i) * shade, colors.getY(i) * shade, colors.getZ(i) * shade);
  }
 }
 geometry.computeVertexNormals();
 geometry.computeBoundingSphere();
 return geometry;
}

export function blade(points, width, { facing = 0, tipWidth = 0 } = {}) {
 const positions = [];
 const sx = Math.cos(facing) * 0.5;
 const sz = Math.sin(facing) * 0.5;
 const last = points.length - 1;
 for (let i = 0; i < last; i++) {
  const a = points[i];
  const b = points[i + 1];
  const wa = width + (tipWidth - width) * (i / last);
  const wb = width + (tipWidth - width) * ((i + 1) / last);
  const a0 = [a[0] - sx * wa, a[1], a[2] - sz * wa];
  const a1 = [a[0] + sx * wa, a[1], a[2] + sz * wa];
  const b0 = [b[0] - sx * wb, b[1], b[2] - sz * wb];
  const b1 = [b[0] + sx * wb, b[1], b[2] + sz * wb];
  positions.push(...a0, ...a1, ...b0);
  if (wb > 1e-4) positions.push(...a1, ...b1, ...b0);
 }
 const geometry = new THREE.BufferGeometry();
 geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
 return geometry;
}

// Una caja apoyada en el suelo y una bola de caras planas: las piezas que más se usan
export const box = (w, h, d) => new THREE.BoxGeometry(w, h, d).translate(0, h / 2, 0);
export const ball = (r, detail = 1) => new THREE.IcosahedronGeometry(r, detail);
export const blob = (detail = 1) => new THREE.IcosahedronGeometry(1, detail);
export const limb = (bottomRadius, topRadius, length, sides = 6) => new THREE.CylinderGeometry(topRadius, bottomRadius, length, sides, 1).translate(0, length / 2, 0);

export function tube(points, radius, { sides = 7, segments = 9 } = {}) {
 const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)));
 const frames = curve.computeFrenetFrames(segments, false);
 const rings = [];
 for (let i = 0; i <= segments; i++) {
  const centre = curve.getPointAt(i / segments);
  const size = radius(i / segments);
  rings.push(
   Array.from({ length: sides }, (_, j) => {
    const angle = (j / sides) * Math.PI * 2;
    return centre.clone().addScaledVector(frames.normals[i], Math.cos(angle) * size).addScaledVector(frames.binormals[i], Math.sin(angle) * size);
   }),
  );
 }
 const positions = [];
 const push = (...vertices) => vertices.forEach((v) => positions.push(v.x, v.y, v.z));
 for (let i = 0; i < segments; i++) {
  for (let j = 0; j < sides; j++) {
   const k = (j + 1) % sides;
   push(rings[i][j], rings[i][k], rings[i + 1][j], rings[i][k], rings[i + 1][k], rings[i + 1][j]);
  }
 }
 const tip = curve.getPointAt(1);
 for (let j = 0; j < sides; j++) push(rings[segments][j], rings[segments][(j + 1) % sides], tip);
 const geometry = new THREE.BufferGeometry();
 geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
 return geometry;
}

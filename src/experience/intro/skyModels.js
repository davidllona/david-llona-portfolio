import * as THREE from "three";
import { mergeVertices } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { attribute, normalView, normalWorld, smoothstep, vec3 } from "three/tsl";
import { randomFrom } from "../../worlds/living/kit/geometry";
import { unlit } from "../materials";

const wobble = (p, scale, seed = 0) => {
 const x = p.x * scale + seed, y = p.y * scale + seed * 1.7, z = p.z * scale - seed;
 return (Math.sin(x * 1.3 + y * 0.7) + Math.sin(y * 1.9 - z * 1.1 + 1.3) + Math.sin(z * 1.6 + x * 0.9 + 2.1) + Math.sin((x + y + z) * 0.8)) / 4;
};
const smooth = (a, b, x) => {
 const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
 return t * t * (3 - 2 * t);
};

export function celestial(light, { ambient = 0.2, strength = 0.85, contrast = 1, rim = null, air = 0.6 } = {}) {
 const material = unlit({ transparent: true, fog: false, toneMapped: false });
 const towards = new THREE.Vector3(...light).normalize();
 const raw = normalWorld.dot(vec3(towards.x, towards.y, towards.z));
 const facing = smoothstep(-0.12, 1, raw);
 const lit = contrast === 1 ? facing : facing.pow(contrast);
 const body = attribute("color", "vec3").mul(lit.mul(strength).add(ambient));
 if (!rim) material.colorNode = body;
 else {
  const tint = new THREE.Color(rim);
  const edge = normalView.z.abs().oneMinus().pow(2.4);
  material.colorNode = body.add(vec3(tint.r, tint.g, tint.b).mul(edge).mul(air).mul(smoothstep(-0.35, 0.5, raw)));
 }
 return material;
}

export function soften(geometry, colourOf) {
 geometry.deleteAttribute("uv");
 geometry.deleteAttribute("normal");
 const merged = mergeVertices(geometry, 1e-4);
 geometry.dispose();
 const points = merged.attributes.position;
 const colors = new Float32Array(points.count * 3);
 const point = new THREE.Vector3(), colour = new THREE.Color();
 for (let i = 0; i < points.count; i++) {
  colourOf(point.fromBufferAttribute(points, i), colour, i);
  colour.toArray(colors, i * 3);
 }
 merged.setAttribute("color", new THREE.BufferAttribute(colors, 3));
 merged.computeVertexNormals();
 const out = merged.toNonIndexed();
 merged.dispose();
 return out;
}

export function createMoon() {
 const random = randomFrom(0.61);
 const geometry = new THREE.IcosahedronGeometry(1, 22);
 const points = geometry.attributes.position;
 const COUNT = 38;
 const craters = Array.from({ length: COUNT }, (_, i) => {
  const z = 1 - ((i + 0.5) / COUNT) * 2 + (random() - 0.5) * 0.05, angle = i * 2.39996 + (random() - 0.5) * 0.5, ring = Math.sqrt(1 - z * z);
  const r = i % 13 === 6 ? 0.25 + random() * 0.06 : i % 3 === 0 ? 0.15 + random() * 0.06 : 0.085 + random() * 0.04;
  return { centre: new THREE.Vector3(Math.cos(angle) * ring, z, Math.sin(angle) * ring), r, depth: Math.min(0.075, r * 0.34) };
 });
 const point = new THREE.Vector3();
 const profile = (d) => (d < 1 ? 1 - smooth(0.3, 1, d) * 1.5 : -0.5 * (1 - smooth(1, 1.4, d)));
 const dentAt = (p, out) => {
  let dent = 0, shape = 0, nearest = Infinity;
  for (const crater of craters) {
   const d = p.distanceTo(crater.centre) / crater.r;
   if (d >= 1.4 || d >= nearest) continue;
   nearest = d;
   shape = profile(d);
   dent = shape * crater.depth;
  }
  if (out) out.shape = shape;
  return dent;
 };
 for (let i = 0; i < points.count; i++) {
  point.fromBufferAttribute(points, i).normalize();
  const relief = wobble(point, 3.1, 2) * 0.014 + wobble(point, 9.5, 5) * 0.006;
  point.multiplyScalar(1 - dentAt(point) + relief);
  points.setXYZ(i, point.x, point.y, point.z);
 }
 const high = new THREE.Color("#ced5ea"), mare = new THREE.Color("#8792b8"), floor = new THREE.Color("#5b668f"), lip = new THREE.Color("#ffffff");
 const unit = new THREE.Vector3(), at = { shape: 0 };
 return soften(geometry, (centre, colour) => {
  unit.copy(centre).normalize();
  dentAt(unit, at);
  colour.copy(high).lerp(mare, smooth(-0.05, 0.35, wobble(unit, 1.5, 7) + wobble(unit, 3.4, 3) * 0.35));
  if (at.shape > 0) colour.lerp(floor, Math.min(1, at.shape * 0.7));
  else if (at.shape < 0) colour.lerp(lip, Math.min(1, -at.shape * 1.6));
 });
}

export function createGlobe() {
 const geometry = new THREE.IcosahedronGeometry(1, 20);
 const points = geometry.attributes.position;
 const heightAt = (p) => wobble(p, 1.35, 5) + wobble(p, 2.9, 1) * 0.45 + wobble(p, 6.2, 8) * 0.16 - 0.06;
 const point = new THREE.Vector3();
 for (let i = 0; i < points.count; i++) {
  point.fromBufferAttribute(points, i).normalize();
  point.multiplyScalar(1 + Math.max(0, heightAt(point)) * 0.045);
  points.setXYZ(i, point.x, point.y, point.z);
 }
 const deep = new THREE.Color("#1f5aa6"), shallow = new THREE.Color("#3fa0cf"), sand = new THREE.Color("#ecd9a0");
 const meadow = new THREE.Color("#63b858"), forest = new THREE.Color("#3a8d4b"), hill = new THREE.Color("#9db564");
 const unit = new THREE.Vector3();
 const snow = new THREE.Color("#f2f6fb");
 return soften(geometry, (centre, colour) => {
  unit.copy(centre).normalize();
  const h = heightAt(unit);
  if (h < 0) colour.copy(deep).lerp(shallow, smooth(-0.2, 0, h));
  else {
   colour.copy(meadow).lerp(forest, smooth(0, 0.5, wobble(unit, 4.3, 12) + 0.15));
   colour.lerp(hill, smooth(0.3, 0.55, h));
   colour.lerp(sand, 1 - smooth(0.0, 0.05, h));
  }
  colour.lerp(snow, smooth(0.8, 0.9, Math.abs(unit.y) + wobble(unit, 5, 3) * 0.06));
 });
}

export function createClouds() {
 const source = new THREE.IcosahedronGeometry(1.06, 28);
 const points = source.attributes.position;
 const kept = [];
 const centre = new THREE.Vector3(), corner = new THREE.Vector3();
 for (let i = 0; i < points.count; i += 3) {
  centre.set(0, 0, 0);
  for (let k = 0; k < 3; k++) centre.add(corner.fromBufferAttribute(points, i + k));
  centre.divideScalar(3).normalize();
  const cover = wobble(new THREE.Vector3(centre.x * 0.7, centre.y * 2.6, centre.z * 0.7), 2.1, 4) + wobble(centre, 5.5, 9) * 0.3;
  if (cover > 0.42) for (let k = 0; k < 3; k++) kept.push(points.getX(i + k), points.getY(i + k), points.getZ(i + k));
 }
 source.dispose();
 const geometry = new THREE.BufferGeometry();
 geometry.setAttribute("position", new THREE.Float32BufferAttribute(kept, 3));
 return soften(geometry, (_, colour) => colour.set("#ffffff"));
}

export function createStreak() {
 const geometry = new THREE.BufferGeometry();
 const xs = [0.25, -0.6, -0.6, -6, -6, -17];
 const ys = [0, 0.34, -0.34, 0.2, -0.2, 0];
 const shade = [1, 1, 1, 0.42, 0.42, 0];
 const positions = [], colors = [];
 const tint = new THREE.Color();
 for (let i = 0; i < xs.length; i++) {
  positions.push(xs[i], ys[i], 0);
  tint.set("#bcd2ff").lerp(new THREE.Color("#ffffff"), shade[i]).multiplyScalar(shade[i]);
  colors.push(tint.r, tint.g, tint.b);
 }
 geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
 geometry.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
 geometry.setIndex([0, 1, 2, 1, 3, 2, 2, 3, 4, 3, 5, 4]);
 return geometry;
}

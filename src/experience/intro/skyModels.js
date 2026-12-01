import * as THREE from "three";
import { mergeVertices } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { attribute, materialOpacity, normalView, normalWorld, smoothstep, vec3 } from "three/tsl";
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

export function celestial(light, { ambient = 0.2, strength = 0.85, contrast = 1, rim = null, air = 0.6, clouds = false } = {}) {
 const material = unlit({ transparent: true, fog: false, toneMapped: false, depthWrite: !clouds });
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
 if (clouds) material.opacityNode = attribute("cover", "float").mul(materialOpacity);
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

function paintedSphere(detail, paint, { surfaceOpacity = false } = {}) {
 const source = new THREE.IcosahedronGeometry(1, detail);
 source.deleteAttribute("uv");
 source.deleteAttribute("normal");
 const geometry = mergeVertices(source, 1e-4);
 source.dispose();
 const points = geometry.attributes.position;
 const colors = new Float32Array(points.count * 3);
 const cover = surfaceOpacity ? new Float32Array(points.count) : null;
 const point = new THREE.Vector3(), color = new THREE.Color();
 for (let i = 0; i < points.count; i++) {
  point.fromBufferAttribute(points, i).normalize();
  const radius = paint(point, color, cover, i);
  points.setXYZ(i, point.x * radius, point.y * radius, point.z * radius);
  color.toArray(colors, i * 3);
 }
 geometry.setAttribute("color", new THREE.BufferAttribute(colors, 3));
 if (cover) geometry.setAttribute("cover", new THREE.BufferAttribute(cover, 1));
 geometry.computeVertexNormals();
 return geometry;
}

const mix = THREE.MathUtils.lerp;

function lattice(x, y, z) {
 const n = Math.imul(x, 73856093) ^ Math.imul(y, 19349663) ^ Math.imul(z, 83492791);
 return ((Math.imul(n ^ (n >>> 13), 1274126177) >>> 0) / 4294967296) * 2 - 1;
}

function noise(x, y, z) {
 const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z);
 const dx = smooth(0, 1, x - i), dy = smooth(0, 1, y - j), dz = smooth(0, 1, z - k);
 const near = mix(mix(lattice(i, j, k), lattice(i + 1, j, k), dx), mix(lattice(i, j + 1, k), lattice(i + 1, j + 1, k), dx), dy);
 const far = mix(mix(lattice(i, j, k + 1), lattice(i + 1, j, k + 1), dx), mix(lattice(i, j + 1, k + 1), lattice(i + 1, j + 1, k + 1), dx), dy);
 return mix(near, far, dz);
}

const grainAt = ({ x, y, z }, scale, offset) => noise(x * scale + offset, y * scale - offset * 0.73, z * scale + offset * 1.37);

export function createWelcomeMoon() {
 const random = randomFrom(0.371);
 const crater = (centre, radius, depth) => ({ centre, radius, depth, reach: (radius * 1.48) ** 2 });
 const craters = [
  crater(new THREE.Vector3(-0.24, 0.28, 0.94).normalize(), 0.24, 0.032),
  crater(new THREE.Vector3(0.41, -0.43, 0.8).normalize(), 0.17, 0.022),
  crater(new THREE.Vector3(-0.5, -0.41, 0.76).normalize(), 0.12, 0.016),
 ];
 const count = 47;
 for (let i = 0; i < count; i++) {
  const y = 1 - 2 * (i + 0.5) / count;
  const angle = i * 2.39996 + (random() - 0.5) * 0.88;
  const ring = Math.sqrt(1 - y * y);
  const radius = 0.035 + random() ** 2 * 0.136;
  craters.push(crater(new THREE.Vector3(Math.cos(angle) * ring, y, Math.sin(angle) * ring), radius, radius * (0.1 + random() * 0.07)));
 }
 const highland = new THREE.Color("#b9bdcc"), mare = new THREE.Color("#7282a1");
 const basalt = new THREE.Color("#616a87"), ejecta = new THREE.Color("#d0d5e0");
 return paintedSphere(30, (point, color) => {
  const continents = grainAt(point, 2.4, 17) + grainAt(point, 4.8, 2) * 0.34;
  const dust = grainAt(point, 19, 3), mineral = grainAt(point, 9, 8);
  let height = continents * 0.007 + mineral * 0.006 + dust * 0.0025;
  let floor = 0, rim = 0;
  for (const { centre, radius, depth, reach } of craters) {
   const distanceSquared = 2 - 2 * point.dot(centre);
   if (distanceSquared > reach) continue;
   const distance = Math.sqrt(Math.max(0, distanceSquared)) / radius + mineral * 0.09 + dust * 0.04;
   const bowl = 1 - smooth(0.26, 0.97, distance);
   const lip = smooth(0.72, 0.98, distance) * (1 - smooth(1.01, 1.34, distance));
   const peak = radius > 0.18 ? (1 - smooth(0, 0.26, distance)) * 0.22 : 0;
   height += depth * (-bowl + lip * 0.33 + peak);
   floor = Math.max(floor, bowl * (0.2 + radius * 0.55));
   rim = Math.max(rim, lip * (0.42 + mineral * 0.27));
  }
  color.copy(highland).lerp(mare, smooth(-0.14, 0.49, continents) * 0.9)
   .lerp(basalt, floor).lerp(ejecta, rim).multiplyScalar(0.97 + mineral * 0.11 + dust * 0.09);
  return 1 + height;
 });
}

function landmass(longitude, latitude, wide, tall, tilt) {
 const lon = THREE.MathUtils.degToRad(longitude), lat = THREE.MathUtils.degToRad(latitude);
 const centre = new THREE.Vector3(Math.sin(lon) * Math.cos(lat), Math.sin(lat), Math.cos(lon) * Math.cos(lat));
 const east = new THREE.Vector3(Math.cos(lon), 0, -Math.sin(lon));
 const north = new THREE.Vector3().crossVectors(centre, east);
 const cos = Math.cos(tilt), sin = Math.sin(tilt);
 return {
  centre,
  across: east.clone().multiplyScalar(cos / wide).addScaledVector(north, sin / wide),
  along: north.multiplyScalar(cos / tall).addScaledVector(east, -sin / tall),
 };
}

const CONTINENTS = [
 landmass(-27, 29, 0.57, 0.39, -0.4),
 landmass(-16, -3, 0.28, 0.48, 0.32),
 landmass(-29, -29, 0.22, 0.25, -0.7),
 landmass(66, 29, 0.64, 0.38, 0.23),
 landmass(48, -17, 0.29, 0.45, -0.52),
 landmass(86, -31, 0.3, 0.22, 0.38),
 landmass(140, 11, 0.42, 0.65, 0.23),
 landmass(-139, 34, 0.52, 0.43, 0.21),
 landmass(-126, -19, 0.38, 0.42, -0.31),
];

const ISLANDS = [
 landmass(16, 23, 0.11, 0.061, 0.65),
 landmass(17, 8, 0.043, 0.09, -0.34),
 landmass(2, -11, 0.052, 0.13, -0.27),
 landmass(-5, -25, 0.068, 0.048, 0.28),
 landmass(-72, -24, 0.095, 0.12, 0.21),
 landmass(-90, -14, 0.066, 0.07, 0.62),
];

function continentAt(point, shapes) {
 let height = -1;
 for (const { centre, across, along } of shapes) {
  if (point.dot(centre) < 0.58) continue;
  height = Math.max(height, 1 - point.dot(across) ** 2 - point.dot(along) ** 2);
 }
 return height;
}

export function createWelcomeGlobe() {
 const deep = new THREE.Color("#153863"), water = new THREE.Color("#277cb2"), reef = new THREE.Color("#62c9c4");
 const beach = new THREE.Color("#dec995"), grass = new THREE.Color("#8ba85c"), forest = new THREE.Color("#276b55");
 const ridge = new THREE.Color("#9b9c84"), ice = new THREE.Color("#d0e7e8");
 const terrain = new THREE.Color();
 return paintedSphere(32, (point, color) => {
  const broad = grainAt(point, 5, 9), detail = grainAt(point, 12, 8), speckle = grainAt(point, 26, 14);
  const mainland = continentAt(point, CONTINENTS) + broad * 0.46 + detail * 0.21 + speckle * 0.065;
  const islands = continentAt(point, ISLANDS) * 0.5 + detail * 0.17 + speckle * 0.11;
  const ground = Math.max(mainland, islands);
  const plateau = smooth(0.28, 1, ground);
  const altitude = plateau * smooth(0.11, 0.67, broad + detail * 0.38);
  const polar = smooth(0.86, 0.974, Math.abs(point.y) + broad * 0.06 + detail * 0.025);
  const currents = grainAt(point, 3.8, 2) + detail * 0.18;
  color.copy(deep).lerp(water, smooth(-0.68, 0.72, currents) * 0.66 + smooth(-0.39, 0.04, ground) * 0.34)
   .lerp(reef, smooth(-0.15, 0.012, ground) * (0.67 + speckle * 0.14));
  terrain.copy(grass).lerp(forest, smooth(-0.46, 0.5, broad * 0.76 + detail * 0.52 + speckle * 0.17))
   .lerp(ridge, smooth(0.33, 0.81, altitude)).lerp(ice, smooth(0.72, 0.96, altitude + speckle * 0.16) * 0.76);
  terrain.lerp(beach, 1 - smooth(0, 0.14, ground));
  color.lerp(terrain, smooth(-0.022, 0.033, ground)).lerp(ice, polar * (0.5 + 0.5 * smooth(-0.1, 0.52, detail + ground * 0.28)));
  return 1 + altitude * 0.011 + plateau * 0.003;
 });
}

export function createClouds() {
 const shadow = new THREE.Color("#9bbbd5"), bright = new THREE.Color("#e8f4f7");
 return paintedSphere(28, (point, color, cover, i) => {
  const { x, y, z } = point;
  const drift = y * 0.76 + grainAt(point, 3.2, 6) * 0.38;
  const sin = Math.sin(drift), cos = Math.cos(drift);
  const bands = noise((x * cos - z * sin) * 3.5 + 11, y * 9.5 + 1.7, (z * cos + x * sin) * 3.5 - 4.7);
  const wisps = noise(x * 8 + 4, y * 19 - 3, z * 8 + 13);
  const speckle = grainAt(point, 21, 10);
  const density = bands * 0.68 + wisps * 0.2 + speckle * 0.065 + grainAt(point, 2.9, 18) * 0.2;
  cover[i] = smooth(0.01, 0.58, density) * (0.58 + 0.24 * smooth(0.16, 0.5, density));
  color.copy(shadow).lerp(bright, smooth(0.04, 0.46, density));
  return 1.019 + 0.005 * cover[i];
 }, { surfaceOpacity: true });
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

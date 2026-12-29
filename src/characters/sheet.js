import * as THREE from "three";
import { smoothstep as smooth } from "../kit/math.js";

// Todo en las medidas del modelo de Woody: el suelo está a -0,64 y la punta de las orejas a 0,64
const CELL = 0.036;
const AREA = { x: 0.68, back: -0.86, front: 1.32 };
const DRAPE = { lift: 0.045, elbows: 0.03, pad: 0.05, slope: 3.1, round: 0.05, taut: 14 };
const HEM = { y: -0.33, wave: 0.03, muzzle: -0.1, tail: 0.2 };
const FOLDS = { count: 11, depth: 0.03 };
const SMOOTH = 7;
// La sábana descansa en el tronco y la cabeza. Las patas y la cola se quedan fuera: asoman por debajo
const LEFT_OUT = /^(forearm|pastern|frontpaw|shin|hock|hindpaw|tail[2-5])/;
// Lo que cuelga de un muslo o de un brazo sigue sobre todo al tronco: si no, el faldón daría zancadas
const FOLLOWS = { thighL: "hips", thighR: "hips", upperarmL: "chest", upperarmR: "chest", scapulaL: "chest", scapulaR: "chest", tail1: "hips", ear1L: "head", ear1R: "head", ear2L: "head", ear2R: "head" };
const SHARE = 0.5;
// Lo que cuelga de la cabeza se queda con el pecho: al agacharla a olfatear, el vuelo no se levanta por detrás
const HANG = { from: 0.12, to: 0.42 };


function readBody(meshes) {
 const bones = meshes[0].skeleton.bones.map((bone) => bone.name);
 const at = Object.fromEntries(bones.map((name, i) => [name, i]));
 const points = [];
 for (const { geometry } of meshes) {
  const { position, skinIndex, skinWeight } = geometry.attributes;
  for (let i = 0; i < position.count; i++) {
   const weights = new Map();
   let main = 0, most = 0;
   for (let k = 0; k < 4; k++) {
    const bone = skinIndex.getComponent(i, k), weight = skinWeight.getComponent(i, k);
    if (weight > most) [main, most] = [bone, weight];
    const trunk = at[FOLLOWS[bones[bone]]];
    if (trunk === undefined) weights.set(bone, (weights.get(bone) ?? 0) + weight);
    else {
     weights.set(bone, (weights.get(bone) ?? 0) + weight * (1 - SHARE));
     weights.set(trunk, (weights.get(trunk) ?? 0) + weight * SHARE);
    }
   }
   if (!LEFT_OUT.test(bones[main])) points.push({ x: position.getX(i), y: position.getY(i) + (/^(scapula|upperarm)/.test(bones[main]) ? DRAPE.elbows : 0), z: position.getZ(i), weights });
  }
 }
 return points;
}

// Los ojos son lo único de la malla que brilla
export function eyesOf(mesh) {
 const { position, _tone: tone } = mesh.geometry.attributes;
 return [-1, 1].map((side) => {
  const sum = new THREE.Vector3();
  let count = 0;
  for (let i = 0; i < position.count; i++) {
   if (tone.getY(i) <= 0 || Math.sign(position.getX(i)) !== side) continue;
   sum.x += position.getX(i);
   sum.y += position.getY(i);
   sum.z += position.getZ(i);
   count += 1;
  }
  return sum.divideScalar(count);
 });
}

const hemAt = (x, z) => {
 const wave = Math.sin(Math.atan2(x, z - 0.1) * 7) * HEM.wave;
 const front = HEM.y + (HEM.muzzle - HEM.y) * smooth(0.72, 1.0, z);
 return front + wave + (HEM.tail - front) * smooth(0.2, 0.06, Math.abs(x)) * smooth(-0.4, -0.5, z);
};

// Una tela echada por encima: la altura de cada punto de la rejilla es la del cuerpo que tiene debajo y, fuera de él, cae casi a plomo hasta el dobladillo
export function createSheet(meshes) {
 const body = readBody(meshes);
 const columns = Math.round((AREA.x * 2) / CELL) + 1, rows = Math.round((AREA.front - AREA.back) / CELL) + 1;
 const size = columns * rows;
 const xs = new Float32Array(size), zs = new Float32Array(size), tall = new Float32Array(size).fill(-9), held = new Array(size), toward = new Float32Array(size * 2);
 for (let i = 0; i < size; i++) {
  const x = (xs[i] = -AREA.x + (i % columns) * CELL), z = (zs[i] = AREA.back + Math.floor(i / columns) * CELL);
  const fold = Math.sin(Math.atan2(x, z - 0.1) * FOLDS.count + z * 3) * FOLDS.depth;
  for (const point of body) {
   const dx = point.x - x, dz = point.z - z, away = Math.hypot(dx, dz), out = Math.max(0, away - DRAPE.pad);
   const drop = (DRAPE.slope * out * out) / (out + DRAPE.round), y = point.y + DRAPE.lift - drop * (1 - fold * Math.min(8, out * 60));
   if (y <= tall[i]) continue;
   tall[i] = y;
   held[i] = point;
   toward[i * 2] = dx / (away || 1);
   toward[i * 2 + 1] = dz / (away || 1);
  }
 }
 const next = tall.slice();
 for (let pass = 0; pass < DRAPE.taut; pass++) {
  for (let i = columns; i < size - columns; i++) {
   if (i % columns === 0 || i % columns === columns - 1 || tall[i] < HEM.tail) continue;
   next[i] = Math.max(tall[i], (tall[i - 1] + tall[i + 1] + tall[i - columns] + tall[i + columns]) / 4);
  }
  tall.set(next);
 }

 const { chest, head } = Object.fromEntries(meshes[0].skeleton.bones.map((bone, i) => [bone.name, i]));
 let weights = held.map((point, i) => {
  const loose = smooth(HANG.from, HANG.to, point.y - Math.max(tall[i], HEM.y)), onHead = point.weights.get(head) ?? 0;
  if (!loose || !onHead) return point.weights;
  return new Map(point.weights).set(head, onHead * (1 - loose)).set(chest, (point.weights.get(chest) ?? 0) + onHead * loose);
 });
 for (let pass = 0; pass < SMOOTH; pass++) {
  weights = weights.map((own, i) => {
   const mixed = new Map(), column = i % columns;
   const around = [i, i, column > 0 && i - 1, column < columns - 1 && i + 1, i >= columns && i - columns, i < size - columns && i + columns].filter((one) => one !== false);
   for (const one of around) for (const [bone, weight] of weights[one]) mixed.set(bone, (mixed.get(bone) ?? 0) + weight / around.length);
   return mixed;
  });
 }

 const hem = Float32Array.from(xs, (x, i) => hemAt(x, zs[i]));
 const inside = (i) => tall[i] > hem[i];
 const index = [], used = new Map();
 const keep = (i) => {
  if (!used.has(i)) used.set(i, used.size);
  return used.get(i);
 };
 for (let row = 0; row < rows - 1; row++) {
  for (let column = 0; column < columns - 1; column++) {
   const a = row * columns + column, b = a + 1, c = a + columns, d = c + 1;
   for (const corner of [[a, c, b], [b, c, d]]) if (corner.some(inside)) index.push(...corner.map(keep));
  }
 }
 const position = [], skinIndex = [], skinWeight = [];
 for (const i of used.keys()) {
  // Los del borde se traen hasta donde la caída cruza el dobladillo: si no, haría dientes de sierra
  const short = Math.min(CELL * 1.5, Math.max(0, hem[i] - tall[i]) / DRAPE.slope);
  position.push(xs[i] + toward[i * 2] * short, Math.max(tall[i], hem[i]), zs[i] + toward[i * 2 + 1] * short);
  const four = [...weights[i]].sort((a, b) => b[1] - a[1]).slice(0, 4), total = four.reduce((sum, [, weight]) => sum + weight, 0);
  for (let k = 0; k < 4; k++) {
   skinIndex.push(four[k]?.[0] ?? 0);
   skinWeight.push((four[k]?.[1] ?? 0) / total);
  }
 }
 const geometry = new THREE.BufferGeometry();
 geometry.setAttribute("position", new THREE.Float32BufferAttribute(position, 3));
 geometry.setAttribute("skinIndex", new THREE.Uint16BufferAttribute(skinIndex, 4));
 geometry.setAttribute("skinWeight", new THREE.Float32BufferAttribute(skinWeight, 4));
 geometry.setIndex(index);
 geometry.computeVertexNormals();
 return geometry;
}

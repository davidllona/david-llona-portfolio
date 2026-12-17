import * as THREE from "three";
import { attribute, mix, positionLocal, smoothstep, step, vec3 } from "three/tsl";
import { unlit } from "../../../experience/materials";
import { uniforms } from "../../../experience/theme";

// Humo y chispas: cada partícula guarda dónde nace, hacia dónde va y cuándo; el resto lo hace la GPU
function createPool(count) {
 const life = new Float32Array(count * 4);
 for (let i = 0; i < count; i++) life[i * 4] = -1e4;
 return {
  count,
  next: 0,
  origin: new THREE.InstancedBufferAttribute(new Float32Array(count * 3), 3),
  motion: new THREE.InstancedBufferAttribute(new Float32Array(count * 3), 3),
  life: new THREE.InstancedBufferAttribute(life, 4),
 };
}
function emitOne(pool, [x, y, z], [vx, vy, vz], duration, size) {
 const i = pool.next++ % pool.count;
 pool.origin.setXYZ(i, x, y, z);
 pool.motion.setXYZ(i, vx, vy, vz);
 pool.life.setXYZW(i, uniforms.uTime.value, duration, size, 0);
 pool.origin.needsUpdate = pool.motion.needsUpdate = pool.life.needsUpdate = true;
}
const SPARK_FALL = 9;

function particleMesh(name, geometry, pool, material) {
 geometry.setAttribute("origin", pool.origin);
 geometry.setAttribute("motion", pool.motion);
 geometry.setAttribute("life", pool.life);
 const mesh = new THREE.InstancedMesh(geometry, material, pool.count);
 mesh.name = name;
 mesh.frustumCulled = false;
 return mesh;
}

function timing() {
 const life = attribute("life", "vec4"), age = uniforms.uTime.sub(life.x), k = age.div(life.y).clamp(0, 1);
 return { life, age, k, alive: step(0, age).mul(step(age, life.y)) };
}

// Una bocanada que crece y se apaga: humo de las ruedas o polvo de la tierra, según el color
function puffMaterial(from, to, opacity) {
 const puff = unlit({ transparent: true, depthWrite: false });
 const { life, age, k, alive } = timing(), motion = attribute("motion", "vec3");
 puff.positionNode = positionLocal.mul(life.z.mul(k.mul(1.6).add(0.4))).mul(alive).add(attribute("origin", "vec3")).add(motion.mul(age).mul(k.mul(0.5).oneMinus()));
 puff.colorNode = mix(vec3(...from), vec3(...to), k);
 puff.opacityNode = smoothstep(0, 0.1, k).mul(k.oneMinus()).mul(opacity);
 return puff;
}

export function createParticles() {
 const smoke = createPool(56), sparks = createPool(80), dust = createPool(48);
 const puff = puffMaterial([0.42, 0.4, 0.48], [0.6, 0.58, 0.66], 0.28);
 const spark = unlit({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
 {
  const { life, age, k, alive } = timing(), motion = attribute("motion", "vec3");
  const flight = motion.mul(age).add(vec3(0, age.mul(age).mul(-SPARK_FALL / 2), 0));
  spark.positionNode = positionLocal.mul(life.z.mul(k.oneMinus())).mul(alive).add(attribute("origin", "vec3")).add(flight);
  spark.colorNode = mix(vec3(2.4, 1.6, 0.5), vec3(2.2, 0.5, 0.15), k);
  spark.opacityNode = k.oneMinus();
 }
 const meshes = [
  particleMesh("humo de las ruedas", new THREE.IcosahedronGeometry(1, 1), smoke, puff),
  particleMesh("chispas", new THREE.OctahedronGeometry(1, 0).scale(1, 1, 2.2), sparks, spark),
  particleMesh("polvo", new THREE.IcosahedronGeometry(1, 1), dust, puffMaterial([0.62, 0.48, 0.56], [0.78, 0.68, 0.74], 0.42)),
 ];
 return {
  meshes,
  smoke: (at, back) => emitOne(smoke, at, [back.x * 0.6 + (Math.random() - 0.5) * 0.6, 0.5 + Math.random() * 0.4, back.z * 0.6 + (Math.random() - 0.5) * 0.6], 1 + Math.random() * 0.5, 0.16 + Math.random() * 0.08),
  dust: (at, push) => emitOne(dust, at, [push.x + (Math.random() - 0.5) * 1.2, 0.6 + Math.random() * 0.6, push.z + (Math.random() - 0.5) * 1.2], 0.8 + Math.random() * 0.5, 0.25 + Math.random() * 0.15),
  sparks(at, push, count) {
   for (let i = 0; i < count; i++) {
    const spread = () => (Math.random() - 0.5) * 5;
    emitOne(sparks, at, [push.x * 4 + spread(), 1.5 + Math.random() * 3, push.z * 4 + spread()], 0.35 + Math.random() * 0.35, 0.05 + Math.random() * 0.04);
   }
  },
  dispose: () => meshes.forEach((mesh) => (mesh.geometry.dispose(), mesh.material.dispose())),
 };
}

// Las marcas de frenada: tramos que se van borrando, en un anillo con sitio para unos pocos cientos por rueda
export const SKID = { segments: 900, width: 0.24, fade: 18, lift: 0.055 };
export function createSkids() {
 const count = SKID.segments, positions = new Float32Array(count * 18), born = new Float32Array(count * 6).fill(-1e4);
 const geometry = new THREE.BufferGeometry();
 geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3).setUsage(THREE.DynamicDrawUsage));
 geometry.setAttribute("born", new THREE.BufferAttribute(born, 1).setUsage(THREE.DynamicDrawUsage));
 const material = unlit({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
 const age = uniforms.uTime.sub(attribute("born", "float"));
 material.colorNode = vec3(0.02, 0.018, 0.025);
 material.opacityNode = age.div(SKID.fade).oneMinus().clamp(0, 1).mul(0.55);
 const mesh = new THREE.Mesh(geometry, material);
 mesh.name = "marcas de frenada";
 mesh.frustumCulled = false;
 let next = 0;
 const last = new Map();
 return {
  mesh,
  // Un tramo nuevo de la rueda «wheel» desde donde marcó la última vez; si dejó de marcar, empieza otro trazo
  mark(wheel, x, y, z, marking) {
   if (!marking) return void last.delete(wheel);
   const before = last.get(wheel);
   if (!before) return void last.set(wheel, { x, y, z });
   if (Math.hypot(x - before.x, z - before.z) < 0.15) return;
   last.set(wheel, { x, y, z });
   const dx = x - before.x, dz = z - before.z, length = Math.hypot(dx, dz), nx = (-dz / length) * (SKID.width / 2), nz = (dx / length) * (SKID.width / 2);
   const i = next++ % count, now = uniforms.uTime.value, h = SKID.lift;
   const a = [before.x + nx, before.y + h, before.z + nz], b = [before.x - nx, before.y + h, before.z - nz], c = [x + nx, y + h, z + nz], d = [x - nx, y + h, z - nz];
   positions.set([...a, ...b, ...c, ...c, ...b, ...d], i * 18);
   born.fill(now, i * 6, i * 6 + 6);
   geometry.attributes.position.needsUpdate = true;
   geometry.attributes.born.needsUpdate = true;
  },
  clear() {
   born.fill(-1e4);
   geometry.attributes.born.needsUpdate = true;
   last.clear();
  },
  dispose: () => (geometry.dispose(), material.dispose()),
 };
}

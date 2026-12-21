import * as THREE from "three";
import { attribute, cameraPosition, cross, exp, mix, positionGeometry, smoothstep, step, uv, varying, vec3 } from "three/tsl";
import { lambert, unlit } from "../../../experience/materials";
import { billow, facing, puffGeometry, puffMesh } from "../../../experience/smoke";
import { ui } from "../../../experience/state";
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
 pool.life.setXYZW(i, uniforms.uTime.value, duration, size, Math.random());
 pool.origin.needsUpdate = pool.motion.needsUpdate = pool.life.needsUpdate = true;
}
const SPARK_FALL = 9;

const TAU = 0.8;
const around = (spread) => (Math.random() - 0.5) * spread;

function timing() {
 const life = attribute("life", "vec4"), age = uniforms.uTime.sub(life.x), k = age.div(life.y).clamp(0, 1);
 return { life, age, k, alive: step(0, age).mul(step(age, life.y)) };
}

// Una bocanada que sale lanzada, se frena en el aire, crece y se deshilacha: humo de las ruedas o polvo de la tierra, según el color
function puffMaterial(from, to, { opacity, grow, glow }) {
 const puff = lambert({ vertexColors: false, flatShading: false, transparent: true, depthWrite: false });
 const { life, age, k, alive } = timing(), motion = attribute("motion", "vec3");
 const size = life.z.mul(k.pow(0.55).mul(grow).add(1)).mul(alive);
 const travel = vec3(motion.x.mul(exp(age.div(-TAU)).oneMinus().mul(TAU)), motion.y.mul(age), motion.z.mul(exp(age.div(-TAU)).oneMinus().mul(TAU)));
 const rise = travel.add(vec3(0, size.mul(0.3), 0)).add(facing(size));
 const look = billow(varying(k), life.w);
 puff.positionNode = attribute("origin", "vec3").add(rise);
 puff.normalNode = look.normal;
 const tint = mix(vec3(...from), vec3(...to), varying(k)).mul(look.shade.mul(0.5).add(0.62));
 puff.colorNode = tint;
 puff.emissiveNode = tint.mul(glow);
 // Junto al suelo se difumina, que un plano que corta el asfalto deja una raya, y junto a la cámara también, que va justo detrás del coche
 const near = varying(smoothstep(1, 3.2, cameraPosition.sub(attribute("origin", "vec3").add(travel)).length()));
 puff.opacityNode = look.alpha.mul(smoothstep(0, 0.07, varying(k))).mul(varying(k).oneMinus().pow(1.3)).mul(smoothstep(-0.02, 0.4, varying(rise.y))).mul(near).mul(opacity);
 return puff;
}

// Las chispas son trazos orientados hacia donde vuelan, más cortos cuanto más frías, y resbalan por el suelo en vez de atravesarlo
function sparkMaterial() {
 const spark = unlit({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending });
 const { life, age, k, alive } = timing(), motion = attribute("motion", "vec3"), origin = attribute("origin", "vec3");
 const fall = motion.y.mul(age).sub(age.mul(age).mul(SPARK_FALL / 2));
 const center = origin.add(vec3(motion.x.mul(age), fall.max(-0.45), motion.z.mul(age)));
 const heading = vec3(motion.x, motion.y.sub(age.mul(SPARK_FALL)).mul(step(-0.45, fall)), motion.z).add(vec3(0, 1e-3, 0)).normalize();
 const side = cross(heading, cameraPosition.sub(center)).normalize();
 const left = varying(k.oneMinus());
 spark.positionNode = center.add(heading.mul(positionGeometry.y.mul(life.z.mul(k.mul(0.7).oneMinus()).mul(9)))).add(side.mul(positionGeometry.x.mul(life.z))).mul(alive);
 const across = uv().x.sub(0.5).abs().mul(2).oneMinus(), along = uv().y.mul(uv().y.oneMinus()).mul(4);
 spark.colorNode = mix(vec3(2.4, 0.55, 0.12), vec3(3.4, 2.5, 1.3), left.mul(across));
 spark.opacityNode = across.mul(along).mul(left);
 return spark;
}

const meshOf = (name, pool, material, order) => puffMesh(name, puffGeometry(pool.count, { origin: pool.origin, motion: pool.motion, life: pool.life }), material, order);

export function createParticles() {
 const share = ui.touch ? 0.5 : 1;
 const smoke = createPool(180 * share), sparks = createPool(110 * share), dust = createPool(130 * share);
 const meshes = [
  meshOf("humo de las ruedas", smoke, puffMaterial([0.62, 0.6, 0.68], [0.82, 0.8, 0.88], { opacity: 0.85, grow: 4.4, glow: 0.24 })),
  meshOf("chispas", sparks, sparkMaterial(), 5),
  meshOf("polvo", dust, puffMaterial([0.5, 0.38, 0.46], [0.72, 0.6, 0.68], { opacity: 0.8, grow: 3.4, glow: 0.26 })),
 ];
 return {
  meshes,
  // «drag» es la velocidad de la rueda: el humo se va un poco con ella. «force», de 0 a 1, cuánto patina
  smoke(at, drag, force) {
   if (Math.random() > share) return;
   emitOne(smoke, [at[0] + around(0.25), at[1], at[2] + around(0.25)], [drag.x * 0.28 + around(1.4), 0.25 + Math.random() * 0.5, drag.z * 0.28 + around(1.4)], 1.1 + Math.random() * 0.7 + force * 0.6, (0.34 + Math.random() * 0.22) * (0.65 + force * 0.6));
  },
  dust(at, drag) {
   if (Math.random() > share) return;
   emitOne(dust, [at[0] + around(0.3), at[1], at[2] + around(0.3)], [drag.x * 0.16 + around(1.8), 0.4 + Math.random() * 0.7, drag.z * 0.16 + around(1.8)], 0.9 + Math.random() * 0.8, 0.34 + Math.random() * 0.26);
  },
  sparks(at, push, count) {
   for (let i = 0; i < count; i++) emitOne(sparks, at, [push.x * 4 + around(6), 1.2 + Math.random() * 3.6, push.z * 4 + around(6)], 0.3 + Math.random() * 0.5, 0.03 + Math.random() * 0.025);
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

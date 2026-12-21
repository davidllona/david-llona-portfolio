import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { attribute, cameraWorldMatrix, positionGeometry, smoothstep, varying } from "three/tsl";
import { useFrame } from "@react-three/fiber";
import { world } from "../worlds";
import { lambert } from "./materials";
import { billow, facing, puffGeometry, puffMesh } from "./smoke";
import { ui } from "./state";

const SMOKE = 170, DUST = 60, SPARKS = 56;
const GRAVITY = 15;
// El borde de cada bocanada es transparente: para que llene lo mismo hace falta más plano
const SOFT = 1.5;

const SMOKE_RAMP = [
 [0, [1.5, 0.6, 0.18]],
 [0.12, [1.32, 0.66, 0.3]],
 [0.3, [0.98, 0.77, 0.6]],
 [0.5, [0.86, 0.83, 0.8]],
 [1, [0.96, 0.95, 0.93]],
];
const DUST_RAMP = [
 [0, [0.82, 0.71, 0.52]],
 [1, [0.94, 0.9, 0.82]],
];
// Humo de luna: arranca con el fuego y enseguida se queda gris azulado y oscuro, porque la luz cálida de la plataforma lo vuelve beis
const COLD = {
 smoke: [
  [0, [1.1, 0.45, 0.14]],
  [0.08, [0.6, 0.42, 0.42]],
  [0.2, [0.3, 0.36, 0.68]],
  [1, [0.26, 0.32, 0.62]],
 ],
 dust: [
  [0, [0.24, 0.29, 0.56]],
  [1, [0.28, 0.33, 0.6]],
 ],
};
function ramp(stops, t, target) {
 let i = 0;
 while (i < stops.length - 2 && t > stops[i + 1][0]) i++;
 const [t0, a] = stops[i], [t1, b] = stops[i + 1];
 const k = Math.min(1, Math.max(0, (t - t0) / (t1 - t0)));
 return target.setRGB(a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k);
}

// Cada bocanada va a la GPU como un sitio con su radio («place»), su edad, su semilla y su altura sobre el suelo («look») y su color («tint»)
function createCloud(name, count, opacity) {
 const slot = (size) => new THREE.InstancedBufferAttribute(new Float32Array(count * size), size).setUsage(THREE.DynamicDrawUsage);
 const place = slot(4), look = slot(3), tint = slot(3);
 const material = lambert({ vertexColors: false, flatShading: false, transparent: true, depthWrite: false });
 const at = attribute("place", "vec4"), state = attribute("look", "vec3");
 const shape = billow(varying(state.x), state.y);
 const color = varying(attribute("tint", "vec3")).mul(shape.shade.mul(0.45).add(0.68));
 material.positionNode = at.xyz.add(facing(at.w.mul(2)));
 material.normalNode = shape.normal;
 material.colorNode = color;
 material.emissiveNode = color.mul(0.1);
 // Un plano que corta el suelo deja una raya: la parte de abajo se difumina antes de tocarlo
 const height = state.z.add(cameraWorldMatrix.element(1).y.mul(positionGeometry.y).mul(at.w.mul(2)));
 material.opacityNode = shape.alpha.mul(smoothstep(0, 0.06, varying(state.x))).mul(smoothstep(1, 0.55, varying(state.x))).mul(smoothstep(-0.1, 0.7, varying(height))).mul(opacity);
 const mesh = puffMesh(name, puffGeometry(count, { place, look, tint }), material);
 return {
  mesh,
  set(i, p, radius, age, above, color) {
   place.setXYZW(i, p.x, p.y, p.z, radius);
   look.setXYZ(i, age, p.seed, above);
   tint.setXYZ(i, color.r, color.g, color.b);
  },
  hide: (i) => place.setW(i, 0),
  flush: () => (place.needsUpdate = look.needsUpdate = tint.needsUpdate = true),
  dispose: () => (mesh.geometry.dispose(), material.dispose()),
 };
}

const pool = (count) => Array.from({ length: count }, () => ({ life: 0, max: 1, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, size: 1, turn: 0, seed: Math.random(), landed: false }));

export function Exhaust({ source }) {
 const { smoke: look } = world.rocket ?? {};
 const size = look?.size ?? 1, life = look?.life ?? 1, amount = (look?.amount ?? 1) * (ui.touch ? 0.6 : 1);
 const ramps = look?.cold ? COLD : { smoke: SMOKE_RAMP, dust: DUST_RAMP };
 const sparkMesh = useRef(null);
 const clouds = useMemo(() => ({ smoke: createCloud("humo del cohete", SMOKE, 1), dust: createCloud("polvo del despegue", DUST, 0.9) }), []);
 useEffect(() => () => Object.values(clouds).forEach((one) => one.dispose()), [clouds]);
 const state = useMemo(() => ({ smoke: pool(SMOKE), dust: pool(DUST), sparks: pool(SPARKS), next: { smoke: 0, dust: 0, sparks: 0 }, owed: { smoke: 0, dust: 0, sparks: 0 }, busy: false }), []);
 const geometry = useMemo(() => ({ spark: new THREE.OctahedronGeometry(1, 0) }), []);
 const material = useMemo(
  () => ({
   spark: new THREE.MeshBasicMaterial({ toneMapped: false, fog: false }),
  }),
  [],
 );
 const helper = useMemo(() => ({ object: new THREE.Object3D(), color: new THREE.Color() }), []);

 useEffect(() => {
  const zero = new THREE.Matrix4().makeScale(0, 0, 0);
  const white = new THREE.Color(1, 1, 1);
  const mesh = sparkMesh.current;
  for (let i = 0; i < SPARKS; i++) {
   mesh.setMatrixAt(i, zero);
   mesh.setColorAt(i, white);
  }
  mesh.instanceMatrix.needsUpdate = true;
  mesh.instanceColor.needsUpdate = true;
  return () => {
   Object.values(geometry).forEach((one) => one.dispose());
   Object.values(material).forEach((one) => one.dispose());
  };
 }, [geometry, material]);

 const spawn = (kind) => {
  const list = state[kind];
  const p = list[state.next[kind]++ % list.length];
  const angle = Math.random() * Math.PI * 2;
  const cos = Math.cos(angle), sin = Math.sin(angle);
  p.landed = false;
  p.turn = Math.random() * 6;
  if (kind === "smoke") {
   const open = Math.random() * 1.6;
   Object.assign(p, { x: source.x + cos * 0.25, y: source.y, z: source.z + sin * 0.25, vx: cos * open, vy: -(7 + Math.random() * 4), vz: sin * open, size: (0.42 + Math.random() * 0.4) * size, max: (1.7 + Math.random() * 1.1) * life });
  } else if (kind === "dust") {
   const from = source.radius * (0.7 + Math.random() * 0.45), speed = 6 + Math.random() * 5;
   const x = source.x + cos * from, z = source.z + sin * from;
   Object.assign(p, { x, y: Math.max(world.height(x, z), source.ground) + 0.25, z, vx: cos * speed, vy: 0.5 + Math.random() * 0.9, vz: sin * speed, size: (0.34 + Math.random() * 0.36) * size, max: (0.9 + Math.random() * 0.7) * life, landed: true });
  } else {
   const speed = 2.5 + Math.random() * 7;
   Object.assign(p, { x: source.x + cos * 0.3, y: source.y - 0.1, z: source.z + sin * 0.3, vx: cos * speed, vy: -2 - Math.random() * 6, vz: sin * speed, size: 0.05 + Math.random() * 0.05, max: 0.4 + Math.random() * 0.55 });
  }
  p.life = p.max;
 };

 useFrame((_, rawDelta) => {
  const dt = Math.min(rawDelta, 0.05);
  const { object, color } = helper;
  const thrust = source.thrust;
  const above = source.y - source.ground;
  if (thrust > 0) {
   state.owed.smoke += dt * thrust * amount * (above < 20 ? 62 : 0);
   state.owed.dust += dt * thrust * amount * (above < 5 ? 34 : 0);
   state.owed.sparks += dt * thrust * (above < 7 ? 44 : 0);
   for (const kind of ["smoke", "dust", "sparks"]) {
    while (state.owed[kind] >= 1) {
     state.owed[kind] -= 1;
     spawn(kind);
    }
   }
   state.busy = true;
  }
  if (!state.busy) return;
  let alive = 0;

  for (const [list, cloud, stops, hot] of [[state.smoke, clouds.smoke, ramps.smoke, true], [state.dust, clouds.dust, ramps.dust, false]]) {
   for (let i = 0; i < list.length; i++) {
    const p = list[i];
    if (p.life <= 0) continue;
    p.life -= dt;
    if (p.life <= 0) {
     cloud.hide(i);
     continue;
    }
    alive++;
    const age = 1 - p.life / p.max;
    const floor = Math.max(world.height(p.x, p.z), Math.hypot(p.x - source.x, p.z - source.z) < source.radius ? source.ground : -10);
    const radius = p.size * (0.5 + 1.55 * Math.pow(age, 0.6));
    if (!p.landed && p.y - radius * 0.55 <= floor) {
     p.landed = true;
     const out = Math.atan2(p.z - source.z, p.x - source.x) + (Math.random() - 0.5) * 0.9;
     const speed = 4.5 + Math.abs(p.vy) * 0.55;
     p.vx = Math.cos(out) * speed;
     p.vz = Math.sin(out) * speed;
     p.vy = 0.4;
    }
    const drag = Math.exp(-(p.landed ? 1.7 : 1.1) * dt);
    p.vx *= drag;
    p.vz *= drag;
    if (p.landed) p.vy += (0.9 + age * 1.6 - p.vy) * Math.min(1, dt * 2);
    else p.vy *= Math.exp(-0.9 * dt);
    p.x += p.vx * dt;
    p.y = Math.max(p.y + p.vy * dt, floor + radius * 0.5);
    p.z += p.vz * dt;
    const heat = hot ? thrust * Math.max(0, 1 - Math.hypot(p.x - source.x, p.y - source.y, p.z - source.z) / 6.5) : 0;
    cloud.set(i, p, radius * SOFT * Math.min(1, 0.35 + age * 6), age, p.y - floor, ramp(stops, age * (1 - 0.92 * heat), color));
   }
   cloud.flush();
  }

  for (let i = 0; i < state.sparks.length; i++) {
   const p = state.sparks[i];
   if (p.life <= 0) continue;
   p.life -= dt;
   const floor = Math.max(world.height(p.x, p.z), Math.hypot(p.x - source.x, p.z - source.z) < source.radius ? source.ground : -10) + 0.05;
   p.vy -= GRAVITY * dt;
   p.x += p.vx * dt;
   p.y += p.vy * dt;
   p.z += p.vz * dt;
   if (p.y < floor) {
    p.y = floor;
    p.vy = -p.vy * 0.4;
    p.vx *= 0.7;
    p.vz *= 0.7;
   }
   const left = Math.max(0, p.life / p.max);
   if (left > 0) alive++;
   object.position.set(p.x, p.y, p.z);
   object.rotation.set(p.turn, p.turn * 2, 0);
   object.scale.setScalar(p.size * (0.4 + left));
   if (left <= 0) object.scale.setScalar(0);
   object.updateMatrix();
   sparkMesh.current.setMatrixAt(i, object.matrix);
   sparkMesh.current.setColorAt(i, color.setRGB(3.4 * (0.4 + left), 1.7 * left + 0.25, 0.35 * left));
  }
  sparkMesh.current.instanceMatrix.needsUpdate = true;
  sparkMesh.current.instanceColor.needsUpdate = true;
  if (alive === 0 && thrust === 0) state.busy = false;
 });

 return (
  <>
   <primitive object={clouds.dust.mesh} />
   <primitive object={clouds.smoke.mesh} />
   <instancedMesh ref={sparkMesh} args={[geometry.spark, material.spark, SPARKS]} frustumCulled={false} />
  </>
 );
}

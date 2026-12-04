import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { useInteractable } from "../../../experience/interact";
import { emit, player } from "../../../experience/state";
import { DANDELIONS, height } from "../layout";

const SEEDS = 30;
const BURSTS = 5;
const REGROW = 9;
const CARRY = 2.4;
const SEED_LIFE = 6;

function createSeedGeometry() {
 const stalk = new THREE.CylinderGeometry(0.006, 0.006, 0.12, 3).translate(0, -0.06, 0);
 const fluff = new THREE.ConeGeometry(0.06, 0.05, 6, 1, true).rotateX(Math.PI).translate(0, 0.02, 0);
 return mergeGeometries([stalk.toNonIndexed(), fluff.toNonIndexed()]);
}

// Al soplar se deshace de golpe y vuelve a crecer en el último segundo y medio
const puffScale = (bare) => (bare <= 0 ? 1 : Math.max(0, 1 - (REGROW - bare) * 6) + Math.max(0, (1.5 - bare) / 1.5));

function Dandelion({ flower, register, blow }) {
 const click = useInteractable({
  position: flower,
  radius: 2,
  hint: "Soplar el diente de león",
  enabled: () => flower.bare <= 0,
  anywhere: true,
  action: () => blow(flower),
 });
 return (
  <group name="diente de león" position={[flower.x, flower.y, flower.z]} rotation-y={flower.turn} scale={flower.size} {...click}>
   <mesh position-y={0.45} rotation-z={0.05}>
    <cylinderGeometry args={[0.025, 0.035, 0.9, 5]} />
    <meshLambertMaterial color="#6fae45" flatShading />
   </mesh>
   {[0, 2.1, 4.2].map((angle) => (
    <mesh key={angle} position={[Math.cos(angle) * 0.16, 0.05, Math.sin(angle) * 0.16]} rotation={[0, -angle, -1.2]}>
     <coneGeometry args={[0.07, 0.42, 3]} />
     <meshLambertMaterial color="#5b9a3a" flatShading />
    </mesh>
   ))}
   <mesh position-y={0.92}>
    <sphereGeometry args={[0.05, 6, 4]} />
    <meshLambertMaterial color="#c9a84f" flatShading />
   </mesh>
   <mesh ref={(node) => register(flower.id, node)} position-y={0.92}>
    <icosahedronGeometry args={[0.24, 1]} />
    <meshLambertMaterial color="#f6f3e8" emissive="#fff8e0" emissiveIntensity={0.25} transparent opacity={0.92} flatShading />
   </mesh>
   <mesh position-y={0.6}>
    <cylinderGeometry args={[0.32, 0.32, 1.2, 6]} />
    <meshBasicMaterial transparent opacity={0} depthWrite={false} />
   </mesh>
  </group>
 );
}

export function Dandelions() {
 const flowers = useMemo(
  () =>
   DANDELIONS.map((spot, id) => ({ ...spot, id, y: height(spot.x, spot.z), size: 0.9 + ((id * 7) % 5) * 0.08, turn: id * 1.9, bare: 0, blown: 0 })),
  [],
 );
 const puffs = useRef(new Map());
 const seeds = useRef(null);
 const bursts = useMemo(() => Array.from({ length: BURSTS }, () => ({ age: SEED_LIFE, seeds: Array.from({ length: SEEDS }, () => ({ position: new THREE.Vector3(), velocity: new THREE.Vector3(), wobble: 0 })) })), []);
 const pending = useRef([]);
 const helper = useMemo(() => new THREE.Object3D(), []);
 const geometry = useMemo(createSeedGeometry, []);

 const blow = (flower, from = player.position) => {
  if (flower.bare > 0) return;
  flower.bare = REGROW;
  flower.blown += 1;
  const away = new THREE.Vector2(flower.x - from.x, flower.z - from.z);
  if (away.lengthSq() < 0.01) away.set(1, 0);
  away.normalize();
  const burst = bursts.reduce((oldest, one) => (one.age > oldest.age ? one : oldest));
  burst.age = 0;
  const top = flower.y + 0.92 * flower.size;
  burst.seeds.forEach((seed) => {
   const theta = Math.random() * Math.PI * 2;
   const phi = Math.acos(Math.random() * 2 - 1);
   const r = 0.22 * flower.size;
   seed.position.set(flower.x + Math.sin(phi) * Math.cos(theta) * r, top + Math.cos(phi) * r, flower.z + Math.sin(phi) * Math.sin(theta) * r);
   const speed = 1 + Math.random() * 1.4;
   seed.velocity.set(away.x * speed + (Math.random() - 0.5) * 0.8, 0.5 + Math.random() * 0.9, away.y * speed + (Math.random() - 0.5) * 0.8);
   seed.wobble = Math.random() * 10;
  });
  emit("sound", { id: "blow", x: flower.x, z: flower.z });
  for (const other of flowers) {
   const d = Math.hypot(other.x - flower.x, other.z - flower.z);
   if (other !== flower && other.bare <= 0 && d < CARRY && !pending.current.some((entry) => entry.flower === other)) pending.current.push({ flower: other, delay: 0.35 + d * 0.2, from: { x: flower.x, z: flower.z } });
  }
 };

 useEffect(() => {
  if (import.meta.env.DEV) window.__world.dandelions = { flowers, blow };
 }, [flowers]);

 useFrame((_, rawDelta) => {
  const dt = Math.min(rawDelta, 0.05);
  pending.current = pending.current.filter((entry) => {
   entry.delay -= dt;
   if (entry.delay > 0) return true;
   blow(entry.flower, entry.from);
   return false;
  });
  for (const flower of flowers) {
   const puff = puffs.current.get(flower.id);
   if (flower.bare > 0) flower.bare -= dt;
   if (puff) puff.scale.setScalar(puffScale(flower.bare));
  }
  const mesh = seeds.current;
  if (!mesh) return;
  let count = 0;
  for (const burst of bursts) {
   if (burst.age >= SEED_LIFE) continue;
   burst.age += dt;
   const fade = Math.min(1, (SEED_LIFE - burst.age) / 1.2);
   for (const seed of burst.seeds) {
    seed.velocity.y += (0.25 - seed.velocity.y) * dt * 0.8;
    seed.velocity.x *= 1 - dt * 0.35;
    seed.velocity.z *= 1 - dt * 0.35;
    seed.position.addScaledVector(seed.velocity, dt);
    helper.position.set(seed.position.x + Math.sin(burst.age * 2.2 + seed.wobble) * 0.12, seed.position.y, seed.position.z + Math.cos(burst.age * 1.7 + seed.wobble) * 0.12);
    helper.rotation.set(Math.sin(burst.age * 3 + seed.wobble) * 0.4, seed.wobble, Math.cos(burst.age * 2.6 + seed.wobble) * 0.4);
    helper.scale.setScalar(Math.max(0, fade));
    helper.updateMatrix();
    mesh.setMatrixAt(count++, helper.matrix);
   }
  }
  mesh.count = count;
  mesh.instanceMatrix.needsUpdate = true;
 });

 return (
  <>
   {flowers.map((flower) => (
    <Dandelion key={flower.id} flower={flower} register={(id, node) => puffs.current.set(id, node)} blow={blow} />
   ))}
   <instancedMesh name="vilanos" ref={seeds} args={[geometry, null, SEEDS * BURSTS]} count={0} frustumCulled={false}>
    <meshBasicMaterial color="#fbf8ee" side={THREE.DoubleSide} toneMapped={false} />
   </instancedMesh>
  </>
 );
}

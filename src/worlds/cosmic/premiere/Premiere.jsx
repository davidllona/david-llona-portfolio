import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import { useGLTF } from "@react-three/drei";
import { clone } from "three/examples/jsm/utils/SkeletonUtils.js";
import { positionGeometry, vec3 } from "three/tsl";
import { Instances } from "../../../experience/Instances";
import { addWarmSource } from "../../../experience/lightSources";
import { unlit } from "../../../experience/materials";
import { emit, player } from "../../../experience/state";
import { CARPET, PREMIERE, ahead, carpetPosts, ground } from "../layout";
import { growing, solid } from "../materials";
import { preloadLabModel, useLabModel } from "../useLabModel";
import { createArchSign, createCarpet, createMic, createPedestal } from "./models";

const WOODY = "/models/characters/woody.glb";
preloadLabModel("foco");
preloadLabModel("cordon");
const GOLD = new THREE.Color("#ffc74a");
const SWEEP = { speed: 0.35, reach: 0.55, tilt: 0.42, length: 60 };
// En el modelo del cordón los postes están a 0,35 del centro; se estira a lo largo para ir de poste a poste
const BARRIER = { posts: 0.7, scale: 1.4 };

function barriers(posts) {
 return posts.flatMap((a, i) => {
  const b = posts.slice(i + 1).find((one) => one.side === a.side);
  if (!b) return [];
  const dx = b.x - a.x, dz = b.z - a.z;
  return [{ position: [(a.x + b.x) / 2, Math.min(a.y, b.y), (a.z + b.z) / 2], rotation: [0, Math.atan2(-dz, dx), 0], scale: [Math.hypot(dx, dz) / BARRIER.posts, BARRIER.scale, BARRIER.scale] }];
 });
}

function Carpet() {
 const rope = useLabModel("cordon", { lit: 0 });
 const items = useMemo(() => barriers(carpetPosts().map((one) => ({ ...one, y: ground(one.x, one.z) }))), []);
 const carpet = useMemo(() => createCarpet(CARPET, PREMIERE.width, ground), []);
 const material = useMemo(() => ({ carpet: solid(), rope: growing({ gain: 1.4, cut: true }) }), []);
 useEffect(() => () => [carpet, ...Object.values(material)].forEach((one) => one.dispose()), [carpet, material]);
 return (
  <>
   <mesh name="alfombra roja" geometry={carpet} material={material.carpet} receiveShadow />
   <Instances name="cordón de la alfombra" geometry={rope} material={material.rope} items={items} castShadow />
  </>
 );
}

function Arch() {
 const { arch } = PREMIERE;
 const sign = useMemo(() => createArchSign(PREMIERE.arch.span), []);
 const material = useMemo(() => ({ frame: growing({ gain: 2, cut: true }), face: new THREE.MeshBasicMaterial({ map: sign.texture, toneMapped: false }) }), [sign]);
 const bulbs = useRef(null);
 useEffect(() => () => [sign.frame, sign.texture, ...Object.values(material)].forEach((one) => one.dispose()), [sign, material]);
 useFrame(({ clock }) => {
  bulbs.current.material.color.setScalar(1.1 + Math.sin(clock.elapsedTime * 6) * 0.35);
 });
 return (
  <group name="marquesina del estreno" position={[arch.x, ground(arch.x, arch.z), arch.z]} rotation-y={arch.turn}>
   <mesh geometry={sign.frame} material={material.frame} castShadow />
   <mesh ref={bulbs} geometry={sign.bulbs}>
    <meshBasicMaterial color="#fff2c0" toneMapped={false} />
   </mesh>
   <mesh material={material.face} position={[0, sign.height, 0.13]}>
    <planeGeometry args={[arch.span - 0.5, 0.7]} />
   </mesh>
   <mesh material={material.face} position={[0, sign.height, -0.13]} rotation-y={Math.PI}>
    <planeGeometry args={[arch.span - 0.5, 0.7]} />
   </mesh>
  </group>
 );
}

function createBeam() {
 const geometry = new THREE.CylinderGeometry(1.6, 0.18, SWEEP.length, 16, 1, true).translate(0, SWEEP.length / 2, 0);
 const material = unlit({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false });
 material.colorNode = vec3(0.75, 0.85, 1.0);
 material.opacityNode = positionGeometry.y.div(SWEEP.length).oneMinus().pow(2).mul(0.08);
 return { geometry, material };
}

function Spotlights() {
 const lamp = useLabModel("foco");
 const material = useMemo(() => growing({ gain: 1.2, cut: true }), []);
 const beam = useMemo(createBeam, []);
 const heads = useRef([]);
 useEffect(() => () => [material, beam.geometry, beam.material].forEach((one) => one.dispose()), [material, beam]);
 useFrame(({ clock }) => {
  heads.current.forEach((head, i) => {
   const t = clock.elapsedTime * SWEEP.speed + i * Math.PI;
   head.rotation.set(Math.sin(t) * SWEEP.reach + SWEEP.tilt * (i ? 1 : -1) * 0.4, t * 0.6, Math.cos(t * 1.3) * SWEEP.reach * 0.6);
  });
 });
 return PREMIERE.spots.map((spot, i) => (
  <group key={i} name="foco del estreno" position={[spot.x, ground(spot.x, spot.z), spot.z]}>
   <mesh geometry={lamp} material={material} scale={1.6} castShadow />
   <group ref={(node) => (heads.current[i] = node)} position-y={1.3}>
    <mesh geometry={beam.geometry} material={beam.material} renderOrder={5} />
   </group>
  </group>
 ));
}

// Woody sentado, de oro, sobre un pedestal: el mismo modelo, quieto en la primera pose de sentarse
function GoldenWoody() {
 const { scene, animations } = useGLTF(WOODY);
 const statue = useMemo(() => {
  const copy = clone(scene);
  const gold = new THREE.MeshLambertMaterial({ color: GOLD, emissive: "#6a4300", emissiveIntensity: 0.35, flatShading: true });
  copy.traverse((node) => {
   if (!node.isMesh) return;
   node.material = gold;
   node.castShadow = true;
   node.frustumCulled = false;
  });
  const sit = animations.find((clip) => clip.name === "Woody_SitIdle") ?? animations[0];
  const mixer = new THREE.AnimationMixer(copy);
  if (sit) mixer.clipAction(sit).play();
  mixer.update(0.01);
  return { copy, gold };
 }, [scene, animations]);
 const pedestal = useMemo(createPedestal, []);
 const material = useMemo(() => growing({ gain: 1.6, cut: true }), []);
 useEffect(() => () => [statue.gold, pedestal, material].forEach((one) => one.dispose()), [statue, pedestal, material]);
 const { statue: at } = PREMIERE;
 return (
  <group name="el Woody de oro" position={[at.x, ground(at.x, at.z), at.z]} rotation-y={Math.atan2(PREMIERE.end.x - at.x, PREMIERE.end.z - at.z)}>
   <mesh geometry={pedestal} material={material} castShadow receiveShadow />
   <primitive object={statue.copy} position-y={1.15} scale={1.25} />
  </group>
 );
}

function Mic() {
 const model = useMemo(createMic, []);
 const material = useMemo(() => growing({ gain: 1.4, cut: true }), []);
 useEffect(() => () => [model, material].forEach((one) => one.dispose()), [model, material]);
 const { mic } = PREMIERE;
 return <mesh name="micrófono del presentador" geometry={model} material={material} position={[mic.x, ground(mic.x, mic.z), mic.z]} rotation-y={Math.PI} castShadow />;
}

function useApplause() {
 const done = useRef(false);
 useFrame(() => {
  if (done.current || player.hidden) return;
  if (Math.hypot(player.position.x - PREMIERE.end.x, player.position.z - PREMIERE.end.z) > 1.4) return;
  done.current = true;
  emit("aplausos");
  emit("secret", { id: "alfombra-roja" });
  emit("toast", { text: "¡Bravo!", at: { x: PREMIERE.end.x, y: ground(PREMIERE.end.x, PREMIERE.end.z) + 2.4, z: PREMIERE.end.z } });
 });
}

export default function Premiere() {
 useApplause();
 useEffect(() => {
  const lights = [addWarmSource({ ...ahead(PREMIERE.arch, PREMIERE.arch.turn, 0), y: 3.2, color: "#ffd27a", power: 0.8, reach: 8, flicker: 0.1 }), addWarmSource({ ...PREMIERE.statue, y: 2.6, color: "#ffc74a", power: 0.7, reach: 6, flicker: 0.02 })];
  return () => lights.forEach((stop) => stop());
 }, []);
 return (
  <group name="noche de estreno">
   <Carpet />
   <Arch />
   <Spotlights />
   <GoldenWoody />
   <Mic />
  </group>
 );
}

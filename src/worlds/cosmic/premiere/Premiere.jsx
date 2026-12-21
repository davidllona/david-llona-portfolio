import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import { useGLTF } from "@react-three/drei";
import { clone } from "three/examples/jsm/utils/SkeletonUtils.js";
import { normalView, positionGeometry, vec3 } from "three/tsl";
import { Instances } from "../../../experience/Instances";
import { addWarmSource } from "../../../experience/lightSources";
import { unlit } from "../../../experience/materials";
import { emit, player } from "../../../experience/state";
import { CARPET, PREMIERE, ahead, carpetPosts, ground } from "../layout";
import { growing, solid } from "../materials";
import { preloadLabModel, useLabModel } from "../useLabModel";
import { STAND, createArchSign, createCarpet, createLampHead, createMic, createPedestal, createSpotStand } from "./models";

const WOODY = "/models/characters/woody.glb";
preloadLabModel("foco");
preloadLabModel("cordon");
const GOLD = new THREE.Color("#ffc74a");
const LAMP = 1.5;
const BEAM = { length: 46, from: 0.33, to: 2.6, lens: 0.46 };
// Los dos focos barren el cielo a la vez y en espejo: se cruzan por encima de la marquesina y se vuelven a abrir
const toArch = (spot) => Math.atan2(PREMIERE.arch.x - spot.x, PREMIERE.arch.z - spot.z);
const SWEEP = { speed: 0.4, turn: 0.55, rise: 0.92, nod: 0.12, aim: PREMIERE.spots.map(toArch) };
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

// El haz sale de la lente hacia +z y se deshace a lo lejos; de canto se ve menos, para que no parezca un tubo
function createBeam() {
 const { length, from, to } = BEAM;
 const geometry = new THREE.CylinderGeometry(to, from, length, 28, 1, true).translate(0, length / 2, 0).rotateX(Math.PI / 2);
 const material = unlit({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false });
 material.colorNode = vec3(1.0, 0.9, 0.68);
 material.opacityNode = positionGeometry.z.div(length).oneMinus().pow(1.8).mul(normalView.normalize().z.abs().pow(1.4)).mul(0.17);
 return { geometry, material };
}

function Spotlights() {
 const lamp = useLabModel("foco");
 const model = useMemo(() => ({ head: createLampHead(lamp, LAMP), stand: createSpotStand() }), [lamp]);
 const material = useMemo(() => growing({ gain: 0.7, cut: true }), []);
 const plain = useMemo(() => solid(), []);
 const beam = useMemo(createBeam, []);
 const lamps = useRef([]);
 useEffect(() => () => [model.head, model.stand, material, plain, beam.geometry, beam.material].forEach((one) => one.dispose()), [model, material, plain, beam]);
 useFrame(({ clock }) => {
  lamps.current.forEach(({ base, head }, i) => {
   const t = clock.elapsedTime * SWEEP.speed, side = i ? -1 : 1;
   base.rotation.y = SWEEP.aim[i] + side * Math.sin(t) * SWEEP.turn;
   head.rotation.x = -(SWEEP.rise + Math.sin(t * 1.7 + i) * SWEEP.nod);
  });
 });
 return PREMIERE.spots.map((spot, i) => (
  <group key={i} name="foco del estreno" position={[spot.x, ground(spot.x, spot.z), spot.z]}>
   <group ref={(node) => node && (lamps.current[i] = { base: node, head: node.children[1] })}>
    <mesh geometry={model.stand} material={plain} castShadow />
    <group position-y={STAND.pivot}>
     <mesh geometry={model.head} material={material} castShadow />
     <mesh geometry={beam.geometry} material={beam.material} position-z={BEAM.lens} renderOrder={5} />
    </group>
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

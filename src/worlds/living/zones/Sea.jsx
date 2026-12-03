import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import { isUnlocked } from "../../../achievements/store";
import { useInteractable } from "../../../experience/interact";
import { emit, player } from "../../../experience/state";
import { theme } from "../../../experience/theme";
import { createModelMaterial, preloadModel, useModel } from "../buildings/useModel";
import { Halos } from "../props/Halos";
import { SEA, WATER_LEVEL, chestCollider, groundHeight } from "../layout";
import { uTide } from "../water/tide";

const MODELS = ["faro", "velero", "estrella-1", "estrella-2", "concha-1", "concha-2", "cofre", "cofre-tapa"].map((name) => `sea/${name}`);
MODELS.forEach(preloadModel);

const TIDE = { drop: 0.34, out: 3.5, wait: 60 };
const LID_OPEN = -1.95;
// Vive fuera de los componentes para que el recorrido no se pierda si la escena se vuelve a montar
const walk = { stretches: new Set(), phase: "hidden", now: 0, revealedAt: 0, openedAt: 0 };
if (import.meta.env.DEV) window.__world.shoreWalk = walk;

const smooth = (t) => {
 const k = Math.min(1, Math.max(0, t));
 return k * k * (3 - 2 * k);
};
const litNow = () => smooth((theme.at - 0.55) / 0.4);

// Las estrellas y las conchas vienen de pie, como en un expositor: se tumban sobre la arena
function useLying(name) {
 const geometry = useModel(name);
 const lying = useMemo(() => {
  const one = geometry.clone().rotateX(-Math.PI / 2);
  one.computeBoundingBox();
  const { min, max } = one.boundingBox;
  one.translate(-(min.x + max.x) / 2, -min.y, -(min.z + max.z) / 2);
  one.computeVertexNormals();
  return one;
 }, [geometry]);
 useEffect(() => () => lying.dispose(), [lying]);
 return lying;
}

function lanternOf(geometry) {
 const position = geometry.attributes.position;
 const top = geometry.boundingBox.max.y;
 const at = new THREE.Vector3();
 let count = 0;
 for (let i = 0; i < position.count; i++) {
  if (position.getY(i) < top * 0.7) continue;
  at.x += position.getX(i);
  at.z += position.getZ(i);
  count += 1;
 }
 return at.set(at.x / count, top * 0.77, at.z / count);
}

function createBeam() {
 const cone = new THREE.ConeGeometry(2.6, 26, 12, 1, true).rotateZ(Math.PI / 2).translate(13, 0, 0);
 const position = cone.attributes.position;
 const colors = new Float32Array(position.count * 3);
 for (let i = 0; i < position.count; i++) colors.fill(1 - smooth(position.getX(i) / 26), i * 3, i * 3 + 3);
 cone.setAttribute("color", new THREE.BufferAttribute(colors, 3));
 return cone;
}

function Lighthouse({ material }) {
 const geometry = useModel("sea/faro");
 const { x, z, size, turn } = SEA.lighthouse;
 const lantern = useMemo(() => lanternOf(geometry).multiplyScalar(size), [geometry, size]);
 const beam = useMemo(createBeam, []);
 const light = useMemo(() => ({ beam: new THREE.MeshBasicMaterial({ color: "#ffe2a0", vertexColors: true, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false }), lamp: new THREE.MeshBasicMaterial({ color: "#ffd27a", transparent: true, opacity: 0, toneMapped: false }) }), []);
 const sweep = useRef(null);
 const base = WATER_LEVEL - 0.05 * size;
 const glow = useMemo(() => {
  const at = lantern.clone().applyAxisAngle(new THREE.Vector3(0, 1, 0), turn);
  return [[x + at.x, base + at.y, z + at.z]];
 }, [lantern, x, z, turn, base]);
 useEffect(() => () => [beam, light.beam, light.lamp].forEach((one) => one.dispose()), [beam, light]);
 useFrame(({ clock }) => {
  const lit = litNow();
  light.lamp.opacity = lit;
  light.beam.opacity = lit * 0.16;
  sweep.current.visible = lit > 0.01;
  sweep.current.rotation.y = clock.elapsedTime * 0.45;
 });
 return (
  <>
  <group name="faro" position={[x, base, z]} rotation-y={turn}>
   <mesh geometry={geometry} material={material} scale={size} castShadow receiveShadow />
   <mesh position={lantern} material={light.lamp}>
    <icosahedronGeometry args={[0.42, 0]} />
   </mesh>
   <group ref={sweep} position={lantern} rotation-z={-0.04}>
    <mesh geometry={beam} material={light.beam} />
    <mesh geometry={beam} material={light.beam} rotation-y={Math.PI} />
   </group>
  </group>
  <Halos points={glow} size={3.2} color="#ffcf7a" night={0.7} />
  </>
 );
}

function Boat({ material }) {
 const geometry = useModel("sea/velero");
 const boat = useRef(null);
 const { radius, lap, size } = SEA.boat;
 useFrame(({ clock }) => {
  const time = clock.elapsedTime;
  const angle = -1.8 + (time / lap) * Math.PI * 2;
  boat.current.position.set(Math.cos(angle) * radius, WATER_LEVEL - 0.12 * size + Math.sin(time * 1.1) * 0.08, Math.sin(angle) * radius);
  boat.current.rotation.set(Math.sin(time * 0.9) * 0.04, -angle - Math.PI / 2, Math.sin(time * 0.7 + 1) * 0.06);
 });
 return (
  <group ref={boat} name="velero">
   <mesh geometry={geometry} material={material} scale={size} castShadow />
  </group>
 );
}

function Decor({ item, material }) {
 const geometry = useLying(`sea/${item.model}`);
 return <mesh name="estrella de mar" geometry={geometry} material={material} position={[item.x, groundHeight(item.x, item.z) - 0.02, item.z]} rotation-y={item.turn} scale={item.scale} receiveShadow />;
}

function Trail({ material }) {
 const geometry = useLying("sea/estrella-2");
 const stars = useRef([]);
 useFrame(() => {
  const since = walk.phase === "hidden" ? -1 : walk.now - walk.revealedAt;
  stars.current.forEach((star, i) => {
   const grow = since < 0 ? 0 : smooth((since - TIDE.out * 0.6 - i * 0.35) / 0.5);
   star.visible = grow > 0;
   star.scale.setScalar(SEA.trail[i].scale * grow);
  });
 });
 return SEA.trail.map((spot, i) => (
  <mesh key={i} ref={(node) => (stars.current[i] = node)} name="estrella de mar" geometry={geometry} material={material} position={[spot.x, groundHeight(spot.x, spot.z) - 0.02, spot.z]} rotation-y={spot.turn} visible={false} />
 ));
}

const GLINTS = Array.from({ length: 7 }, (_, i) => ({ x: Math.cos(i * 2.4) * 0.22, z: Math.sin(i * 2.4) * 0.18, rise: 0.5 + (i % 3) * 0.2, delay: i * 0.08 }));

function Chest({ material }) {
 const body = useModel("sea/cofre");
 const lidModel = useModel("sea/cofre-tapa");
 const { x, z, turn, size } = SEA.chest;
 const ground = groundHeight(x, z);
 const hinge = useMemo(() => {
  lidModel.computeBoundingBox();
  const box = lidModel.boundingBox;
  return new THREE.Vector3(box.max.x, box.min.y, (box.min.z + box.max.z) / 2);
 }, [lidModel]);
 const lid = useMemo(() => lidModel.clone().translate(-hinge.x, -hinge.y, -hinge.z), [lidModel, hinge]);
 const sparkle = useMemo(() => new THREE.MeshBasicMaterial({ color: "#ffe08a", transparent: true, toneMapped: false, depthWrite: false }), []);
 useEffect(() => () => [lid, sparkle].forEach((one) => one.dispose()), [lid, sparkle]);
 const chest = useRef(null);
 const hinged = useRef(null);
 const glints = useRef([]);

 const open = () => {
  walk.phase = "open";
  walk.openedAt = walk.now;
  emit("sound", { id: "chest-open", x, z });
  emit("secret", { id: "paseo-por-la-orilla" });
  emit("woody-react", { clip: "Woody_TailWag_Happy", sound: "bark" });
 };
 const click = useInteractable({ position: { x, z }, radius: 2.2, hint: "Abrir el cofre", enabled: () => walk.phase === "revealed", action: open });

 useFrame(() => {
  const shown = walk.phase !== "hidden";
  chestCollider.active = shown;
  chest.current.visible = shown;
  if (!shown) return;
  const rise = smooth((walk.now - walk.revealedAt - TIDE.out) / 1.6);
  chest.current.position.y = ground - 0.62 * size + rise * 0.36 * size;
  const since = walk.phase === "open" ? walk.now - walk.openedAt : -1;
  hinged.current.rotation.z = LID_OPEN * smooth(since / 0.8);
  glints.current.forEach((glint, i) => {
   const t = (since - GLINTS[i].delay) / 1.4;
   glint.visible = t > 0 && t < 1;
   glint.position.y = 0.55 + GLINTS[i].rise * t;
   glint.scale.setScalar(0.07 * Math.sin(Math.PI * Math.min(1, Math.max(0, t))));
   glint.rotation.y = walk.now * 3 + i;
  });
 });

 return (
  <group ref={chest} name="cofre" position={[x, ground, z]} rotation-y={turn} visible={false} {...click}>
   <group scale={size}>
    <mesh geometry={body} material={material} castShadow />
    <group ref={hinged} position={hinge}>
     <mesh geometry={lid} material={material} castShadow />
    </group>
   </group>
   {GLINTS.map((glint, i) => (
    <mesh key={i} ref={(node) => (glints.current[i] = node)} position={[glint.x * size, 0.55, glint.z * size]} material={sparkle} visible={false}>
     <octahedronGeometry args={[1, 0]} />
    </mesh>
   ))}
  </group>
 );
}

function stretchUnder(x, z) {
 const ground = groundHeight(x, z);
 if (ground > SEA.wade.high || ground < SEA.wade.low) return -1;
 const { from, to, stretches } = SEA.beach;
 const along = (Math.atan2(z, x) - from) / (to - from);
 return along >= 0 && along < 1 ? Math.floor(along * stretches) : -1;
}

function ShoreWalk() {
 useEffect(() => {
  if (isUnlocked("paseo-por-la-orilla")) Object.assign(walk, { phase: "open", revealedAt: -100, openedAt: -100 });
 }, []);
 useFrame((_, delta) => {
  walk.now += delta;
  const now = walk.now;
  if (walk.phase === "hidden") {
   const stretch = stretchUnder(player.position.x, player.position.z);
   if (stretch >= 0) walk.stretches.add(stretch);
   if (walk.stretches.size === SEA.beach.stretches) {
    walk.phase = "revealed";
    walk.revealedAt = now;
    emit("woody-react", { clip: "Woody_SniffGround" });
   }
  }
  const waiting = walk.phase === "revealed" && now - walk.revealedAt < TIDE.wait;
  const settling = walk.phase === "open" && now - walk.openedAt < 2.5;
  const target = waiting || settling ? TIDE.drop : 0;
  uTide.value += (target - uTide.value) * Math.min(1, (delta * 3) / TIDE.out);
 });
 return null;
}

export function Sea() {
 const material = useMemo(() => createModelMaterial({ seeThrough: false, glow: 0 }), []);
 useEffect(() => () => material.dispose(), [material]);
 useEffect(() => () => (uTide.value = 0), []);
 return (
  <>
   <ShoreWalk />
   <Lighthouse material={material} />
   <Boat material={material} />
   {SEA.decor.map((item, i) => (
    <Decor key={i} item={item} material={material} />
   ))}
   <Trail material={material} />
   <Chest material={material} />
  </>
 );
}

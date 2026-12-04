import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import { isUnlocked } from "../../../achievements/store";
import { useInteractable } from "../../../experience/interact";
import { emit } from "../../../experience/state";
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
const walk = { found: new Set(), touchedAt: [], phase: "hidden", now: 0, revealedAt: 0, openedAt: 0 };
if (import.meta.env.DEV) window.__world.shoreWalk = walk;

const smooth = (t) => {
 const k = Math.min(1, Math.max(0, t));
 return k * k * (3 - 2 * k);
};
const litNow = () => smooth((theme.at - 0.55) / 0.4);

// Las conchas vienen de pie, como en un expositor: se tumban sobre la arena
function useLying(name) {
 const geometry = useModel(name);
 const lying = useMemo(() => {
  const one = geometry.clone();
  if (name.includes("concha")) one.rotateX(-Math.PI / 2);
  one.computeBoundingBox();
  const { min, max } = one.boundingBox;
  one.translate(-(min.x + max.x) / 2, -min.y, -(min.z + max.z) / 2);
  one.computeVertexNormals();
  return one;
 }, [geometry, name]);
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

const UP = new THREE.Vector3(0, 1, 0);

// Lo que se tumba en la arena sigue la pendiente de la playa; plano, flotaría por el lado de abajo
function lieOnSand(x, z) {
 const e = 0.3;
 const normal = new THREE.Vector3(groundHeight(x - e, z) - groundHeight(x + e, z), 2 * e, groundHeight(x, z - e) - groundHeight(x, z + e)).normalize();
 return new THREE.Quaternion().setFromUnitVectors(UP, normal);
}

function Decor({ item, material }) {
 const geometry = useLying(`sea/${item.model}`);
 const tilt = useMemo(() => lieOnSand(item.x, item.z), [item]);
 return (
  <group position={[item.x, groundHeight(item.x, item.z) - 0.02, item.z]} quaternion={tilt}>
   <mesh name="estrella de mar" geometry={geometry} material={material} rotation-y={item.turn} scale={item.scale} receiveShadow />
  </group>
 );
}

const STAR = { hop: 1.1, reach: 2.4 };

// Al tocarla, la estrella da un salto hacia el agua y se hunde
function StrandedStar({ index, spot, material }) {
 const geometry = useLying(index === 1 ? "sea/estrella-2" : "sea/estrella-1");
 const star = useRef(null);
 const body = useRef(null);
 const ground = groundHeight(spot.x, spot.z);
 const tilt = useMemo(() => lieOnSand(spot.x, spot.z), [spot]);
 const seaward = Math.atan2(spot.z, spot.x);
 const touch = () => {
  walk.found.add(index);
  walk.touchedAt[index] = walk.now;
  emit("sound", { id: "chime", x: spot.x, z: spot.z });
  emit("woody-react", { clip: "Woody_HeadTiltLeft" });
 };
 const click = useInteractable({ position: spot, radius: 2, hint: "Devolver la estrella al mar", enabled: () => walk.phase === "hidden" && !walk.found.has(index), action: touch });
 useFrame(() => {
  const found = walk.found.has(index) || walk.phase !== "hidden";
  const t = walk.found.has(index) ? (walk.now - walk.touchedAt[index]) / STAR.hop : found ? 2 : -1;
  star.current.visible = t < 1;
  if (t < 0) return;
  const k = smooth(t);
  star.current.position.set(spot.x + Math.cos(seaward) * STAR.reach * k, ground - 0.02 + Math.sin(Math.PI * Math.min(1, t)) * 0.8 - k * 0.4, spot.z + Math.sin(seaward) * STAR.reach * k);
  body.current.rotation.y = spot.turn + k * 4;
 });
 return (
  <group ref={star} position={[spot.x, ground - 0.02, spot.z]} quaternion={tilt}>
   <mesh ref={body} name="estrella de mar varada" geometry={geometry} material={material} rotation-y={spot.turn} scale={spot.scale} castShadow receiveShadow {...click} />
  </group>
 );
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

function ShoreWalk() {
 useEffect(() => {
  if (isUnlocked("paseo-por-la-orilla")) Object.assign(walk, { phase: "open", revealedAt: -100, openedAt: -100 });
  else if (walk.phase === "hidden") walk.found.clear();
 }, []);
 useFrame((_, delta) => {
  walk.now += delta;
  const now = walk.now;
  // La marea baja cuando la última estrella ya ha vuelto al agua
  if (walk.phase === "hidden" && walk.found.size === SEA.stars.length && now - Math.max(...walk.touchedAt) > STAR.hop) {
   walk.phase = "revealed";
   walk.revealedAt = now;
   emit("sound", { id: "splash", x: SEA.chest.x, z: SEA.chest.z });
   emit("woody-react", { clip: "Woody_SniffGround" });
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
   {SEA.stars.map((spot, i) => (
    <StrandedStar key={i} index={i} spot={spot} material={material} />
   ))}
   <Chest material={material} />
  </>
 );
}

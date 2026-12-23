import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import { attribute, fract, hash, instanceIndex, positionGeometry, sin, smoothstep, uniform, varying, vec3 } from "three/tsl";
import { MeshBasicNodeMaterial } from "three/webgpu";
import { bendWorld } from "../../experience/environment/bend";
import { seeThroughGap } from "../../experience/environment/seeThrough";
import { Instances } from "../../experience/Instances";
import { useInteractable } from "../../experience/interact";
import { emit } from "../../experience/state";
import { billow } from "../../experience/smoke";
import { addWarmSource } from "../../experience/lightSources";
import { createGlowTexture } from "../../experience/textures";
import { uniforms } from "../../experience/theme";
import { Halos } from "../living/props/Halos";
import { LANTERNS, PUMPKINS, height } from "./layout";
import { glass, pool, solid } from "./materials";
import { WARM } from "./models";
import { LANTERN_POST_GLASS, createLanternPost, createPumpkin } from "./plants";

const PRANK = { near: [11.1, -5.6], flip: 0.8, sparks: 12, rise: 2.6 };
const prankIndex = PUMPKINS.reduce((best, one, i) => (Math.hypot(one.x - PRANK.near[0], one.z - PRANK.near[1]) < Math.hypot(PUMPKINS[best].x - PRANK.near[0], PUMPKINS[best].z - PRANK.near[1]) ? i : best), 0);

function PrankPumpkin({ models, material, glow }) {
 const one = PUMPKINS[prankIndex];
 const y = height(one.x, one.z) - 0.05;
 const body = useRef(null);
 const sparks = useRef([]);
 const flip = useRef({ t: -1 });
 const tall = useMemo(() => {
  models.pumpkin.shell.computeBoundingBox();
  return models.pumpkin.shell.boundingBox.max.y * one.scale;
 }, [models, one.scale]);
 const seeds = useMemo(() => Array.from({ length: PRANK.sparks }, (_, i) => ({ angle: (i / PRANK.sparks) * Math.PI * 2, reach: 0.4 + (i % 4) * 0.25, lift: 1.2 + (i % 3) * 0.6 })), []);
 useInteractable({
  position: { x: one.x, z: one.z },
  radius: 1.7,
  height: 1.1,
  hint: "Dar la vuelta a la calabaza",
  enabled: () => flip.current.t < 0,
  action: () => {
   flip.current.t = 0;
   emit("sound", { id: "laugh", x: one.x, z: one.z });
   emit("secret", { id: "truco-o-trato" });
   emit("woody-react", { clip: "Woody_ReactSurprised" });
  },
 });
 useFrame((_, rawDelta) => {
  const state = flip.current;
  if (state.t >= 0) state.t += Math.min(rawDelta, 0.05);
  const k = state.t < 0 ? 0 : Math.min(1, state.t / PRANK.flip);
  const upright = k * k * (3 - 2 * k);
  body.current.rotation.set(0, one.turn, Math.PI * (1 - upright));
  // Volcada sobre su base, la calabaza quedaría enterrada: se sube lo que mide mientras está del revés
  body.current.position.y = y + tall * (1 - upright) + Math.sin(k * Math.PI) * 0.45;
  const rise = state.t < 0 ? 2 : state.t / PRANK.rise;
  sparks.current.forEach((spark, i) => {
   if (!spark) return;
   spark.visible = rise < 1;
   if (!spark.visible) return;
   const seed = seeds[i];
   spark.position.set(one.x + Math.cos(seed.angle + rise * 2) * seed.reach * rise * 2, y + 0.4 + seed.lift * rise, one.z + Math.sin(seed.angle + rise * 2) * seed.reach * rise * 2);
   spark.material.opacity = Math.min(1, rise * 6) * (1 - rise);
  });
 });
 return (
  <>
   <group ref={body} name="calabaza que ríe" position={[one.x, y, one.z]} scale={one.scale}>
    <mesh geometry={models.pumpkin.shell} material={material.solid} castShadow receiveShadow />
    <mesh geometry={models.pumpkin.face} material={material.face.material} />
   </group>
   {seeds.map((_, i) => (
    <sprite key={i} ref={(node) => (sparks.current[i] = node)} scale={0.22} visible={false}>
     <spriteMaterial map={glow} color="#ffd36a" transparent opacity={0} depthWrite={false} fog={false} toneMapped={false} blending={THREE.AdditiveBlending} />
    </sprite>
   ))}
  </>
 );
}

const turnedPoint = ([px, py, pz], item, y) => [item.x + px * Math.cos(item.turn) + pz * Math.sin(item.turn), y + py, item.z - px * Math.sin(item.turn) + pz * Math.cos(item.turn)];

export function Details() {
 const glow = useMemo(() => createGlowTexture(), []);
 useEffect(() => () => glow.dispose(), [glow]);
 const models = useMemo(() => ({ pumpkin: createPumpkin(), post: createLanternPost(), glass: new THREE.BoxGeometry(0.14, 0.18, 0.14), pool: new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2) }), []);
 const material = useMemo(() => ({ solid: solid(), lit: glass(WARM), face: glass("#ffb03a"), light: pool("#ff9a3c", 0.42) }), []);
 const placed = useMemo(() => {
  const posts = LANTERNS.map((one) => ({ ...one, y: height(one.x, one.z) }));
  const heads = posts.map((one) => turnedPoint(LANTERN_POST_GLASS, one, one.y));
  const pumpkins = PUMPKINS.filter((_, i) => i !== prankIndex).map((one) => ({ position: [one.x, height(one.x, one.z) - 0.05, one.z], rotation: [0, one.turn, 0], scale: one.scale }));
  return {
   heads,
   posts: posts.map((one) => ({ position: [one.x, one.y - 0.03, one.z], rotation: [0, one.turn, 0] })),
   glasses: heads.map((head, i) => ({ position: head, rotation: [0, posts[i].turn, 0] })),
   pumpkins,
   pools: [
    ...heads.flatMap((head, i) => {
     const a = (Math.sin(i * 12.9898) * 43758.5453) % 1, b = (Math.sin(i * 78.233) * 43758.5453) % 1;
     const size = Math.abs(a), power = Math.abs(b);
     if (i % 5 === 3) return [];
     return [{ position: [head[0], height(head[0], head[2]) + 0.06, head[2]], scale: 2.5 + size * 2.6, color: new THREE.Color().setScalar(0.5 + power * 0.75 - size * 0.2) }];
    }),
    ...pumpkins.map(({ position, scale }) => ({ position: [position[0], position[1] + 0.1, position[2] + 0.5 * scale], scale: 1.6 * scale, color: new THREE.Color(1, 1, 1) })),
   ],
  };
 }, []);
 useEffect(() => {
  const stop = placed.heads.map(([x, y, z]) => addWarmSource({ x, y: y - 0.1, z, power: 0.42, reach: 4.5, flicker: 0.07, color: "#ffa552" }));
  return () => stop.forEach((off) => off());
 }, [placed]);
 useEffect(
  () => () => {
   [models.pumpkin.shell, models.pumpkin.face, models.post, models.glass, models.pool].forEach((one) => one.dispose());
   material.solid.dispose();
   material.lit.dispose();
   material.face.dispose();
   material.light.dispose();
  },
  [models, material],
 );
 return (
  <>
   {placed.pumpkins.length > 0 && (
    <>
     <Instances name="calabaza" rests={0} geometry={models.pumpkin.shell} material={material.solid} items={placed.pumpkins} castShadow receiveShadow />
     <Instances geometry={models.pumpkin.face} material={material.face.material} items={placed.pumpkins} />
    </>
   )}
   <PrankPumpkin models={models} material={material} glow={glow} />
   <Instances name="farolillo" rests={0} geometry={models.post} material={material.solid} items={placed.posts} castShadow />
   <Instances geometry={models.glass} material={material.lit.material} items={placed.glasses} />
   <Instances geometry={models.pool} material={material.light.material} items={placed.pools} colored renderOrder={2} />
   <Halos points={placed.heads} size={1.3} color="#ffa24e" night={0.55} />
  </>
 );
}

export function Smoke({ sources, name = "humo", color = "#a49bd0", speed = 0.13, rise = 3.2, size: big = 1.3, opacity = 0.3, puffs: PUFFS = 7, additive = false, spread = 1 }) {
 const basis = useMemo(() => ({ right: uniform(new THREE.Vector3(1, 0, 0)), up: uniform(new THREE.Vector3(0, 1, 0)) }), []);
 const geometry = useMemo(() => {
  const plane = new THREE.PlaneGeometry(1, 1);
  const instanced = new THREE.InstancedBufferGeometry();
  instanced.setAttribute("position", plane.attributes.position);
  instanced.setAttribute("uv", plane.attributes.uv);
  instanced.setIndex(plane.index);
  const origins = sources.flatMap((source) => Array.from({ length: PUFFS }, () => source)).flat();
  instanced.setAttribute("origin", new THREE.InstancedBufferAttribute(new Float32Array(origins), 3));
  instanced.instanceCount = sources.length * PUFFS;
  instanced.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e5);
  return instanced;
 }, [sources, PUFFS]);
 const material = useMemo(() => {
  const one = new MeshBasicNodeMaterial({ transparent: true, depthWrite: false, ...(additive ? { blending: THREE.AdditiveBlending, toneMapped: false } : {}) });
  one.userData.flat = true;
  const seed = hash(instanceIndex);
  const age = fract(uniforms.uTime.mul(speed).add(seed));
  const drift = vec3(sin(age.mul(5).add(seed.mul(20))).mul(0.35 * spread).add(age.mul(0.9 * spread)), age.mul(rise), sin(age.mul(4).add(seed.mul(9))).mul(0.25 * spread));
  const size = age.pow(0.7).mul(big * 1.25).add(0.45);
  const look = billow(varying(age), seed);
  one.positionNode = bendWorld(attribute("origin", "vec3").add(drift)).add(basis.right.mul(positionGeometry.x.mul(size))).add(basis.up.mul(positionGeometry.y.mul(size)));
  one.colorNode = vec3(...new THREE.Color(color)).mul(look.shade.mul(0.55).add(0.6));
  one.opacityNode = look.alpha.mul(smoothstep(0, 0.12, varying(age))).mul(varying(age).oneMinus()).mul(opacity * 1.7);
  return one;
 }, [basis, color, speed, rise, big, opacity, additive, spread]);
 useEffect(
  () => () => {
   geometry.dispose();
   material.dispose();
  },
  [geometry, material],
 );
 useFrame(({ camera }) => {
  basis.right.value.setFromMatrixColumn(camera.matrixWorld, 0);
  basis.up.value.setFromMatrixColumn(camera.matrixWorld, 1);
 });
 return <mesh name={name} geometry={geometry} material={material} frustumCulled={false} renderOrder={4} />;
}

export function Drops({ sources, name = "gotas", color = "#a8f4ee", count = 12, reach = 1.1, jump = 0.9, speed = 0.85, size = 0.085 }) {
 const glow = useMemo(() => createGlowTexture(), []);
 const basis = useMemo(() => ({ right: uniform(new THREE.Vector3(1, 0, 0)), up: uniform(new THREE.Vector3(0, 1, 0)) }), []);
 const geometry = useMemo(() => {
  const plane = new THREE.PlaneGeometry(1, 1);
  const instanced = new THREE.InstancedBufferGeometry();
  instanced.setAttribute("position", plane.attributes.position);
  instanced.setAttribute("uv", plane.attributes.uv);
  instanced.setIndex(plane.index);
  const origins = sources.flatMap((source) => Array.from({ length: count }, () => source)).flat();
  instanced.setAttribute("origin", new THREE.InstancedBufferAttribute(new Float32Array(origins), 3));
  instanced.instanceCount = sources.length * count;
  instanced.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e5);
  return instanced;
 }, [sources, count]);
 const material = useMemo(() => {
  const one = new MeshBasicNodeMaterial({ map: glow, color, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false });
  one.userData.flat = true;
  const seed = hash(instanceIndex), other = hash(instanceIndex.add(977));
  const age = fract(uniforms.uTime.mul(seed.mul(0.6).add(0.7)).mul(speed).add(other));
  const angle = other.mul(Math.PI * 2);
  const out = age.mul(seed.mul(0.7).add(0.3)).mul(reach);
  const hop = vec3(angle.cos().mul(out), age.mul(age.oneMinus()).mul(4 * jump).mul(other.mul(0.6).add(0.4)), angle.sin().mul(out));
  one.positionNode = bendWorld(attribute("origin", "vec3").add(hop)).add(basis.right.mul(positionGeometry.x.mul(size))).add(basis.up.mul(positionGeometry.y.mul(size)));
  one.opacityNode = age.oneMinus().mul(0.9);
  return one;
 }, [glow, basis, color, reach, jump, speed, size]);
 useEffect(
  () => () => {
   glow.dispose();
   geometry.dispose();
   material.dispose();
  },
  [glow, geometry, material],
 );
 useFrame(({ camera }) => {
  basis.right.value.setFromMatrixColumn(camera.matrixWorld, 0);
  basis.up.value.setFromMatrixColumn(camera.matrixWorld, 1);
 });
 return <mesh name={name} geometry={geometry} material={material} frustumCulled={false} renderOrder={4} />;
}

export function Glows({ points, name = "brillos", size = 1.4, color = "#ffb060", power, strength = 0.55 }) {
 const glow = useMemo(() => createGlowTexture(), []);
 const basis = useMemo(() => ({ right: uniform(new THREE.Vector3(1, 0, 0)), up: uniform(new THREE.Vector3(0, 1, 0)) }), []);
 const each = Array.isArray(power);
 const geometry = useMemo(() => {
  const plane = new THREE.PlaneGeometry(1, 1);
  const instanced = new THREE.InstancedBufferGeometry();
  instanced.setAttribute("position", plane.attributes.position);
  instanced.setAttribute("uv", plane.attributes.uv);
  instanced.setIndex(plane.index);
  instanced.setAttribute("centre", new THREE.InstancedBufferAttribute(new Float32Array(points.flat()), 3));
  instanced.setAttribute("level", new THREE.InstancedBufferAttribute(new Float32Array(points.length).fill(1), 1));
  instanced.instanceCount = points.length;
  instanced.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e5);
  return instanced;
 }, [points]);
 const material = useMemo(() => {
  const one = new MeshBasicNodeMaterial({ map: glow, color, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, fog: false });
  one.userData.flat = true;
  one.positionNode = bendWorld(attribute("centre", "vec3")).add(basis.right.mul(positionGeometry.x.mul(size))).add(basis.up.mul(positionGeometry.y.mul(size)));
  // Un halo delante del astronauta lo deja en blanco: se abre igual que lo sólido
  one.opacityNode = (each ? attribute("level", "float") : power).mul(strength).mul(seeThroughGap().oneMinus());
  return one;
 }, [glow, basis, color, size, power, each, strength]);
 useEffect(
  () => () => {
   glow.dispose();
   geometry.dispose();
   material.dispose();
  },
  [glow, geometry, material],
 );
 useFrame(({ camera }) => {
  basis.right.value.setFromMatrixColumn(camera.matrixWorld, 0);
  basis.up.value.setFromMatrixColumn(camera.matrixWorld, 1);
  if (!each) return;
  const level = geometry.attributes.level;
  for (let i = 0; i < power.length; i++) level.array[i] = power[i].value;
  level.needsUpdate = true;
 });
 return <mesh name={name} geometry={geometry} material={material} frustumCulled={false} renderOrder={3} />;
}

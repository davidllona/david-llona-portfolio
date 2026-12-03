import { useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import { mix, positionLocal, smoothstep, texture, vec2, vec3 } from "three/tsl";
import { GARDEN_STORY } from "../../../content/garden";
import { Instances } from "../../../experience/Instances";
import { noiseTexture } from "../../../experience/environment/noise";
import { useInteractable } from "../../../experience/interact";
import { addWarmSource } from "../../../experience/lightSources";
import { lambert, unlit } from "../../../experience/materials";
import { emit, player } from "../../../experience/state";
import { uniforms } from "../../../experience/theme";
import { createModelMaterial, preloadModel, useModel } from "../buildings/useModel";
import { merge, piece } from "../kit/geometry";
import { WOOD } from "../kit/palette";
import { BRIDGES, GARDEN, bridgeArc, bridgeSlope, groundHeight, height } from "../layout";
import { Halos } from "../props/Halos";
import { createRock } from "../props/rockModel";

["torii", "farol-japones", "casa-te", "koi"].forEach(preloadModel);

const KOI_COLORS = ["#ff7a2e", "#f6f1e8", "#e8452a", "#ffb43a", "#f6f1e8", "#ff8a3d", "#2c2a30"];
const KOI_LENGTH = 0.62;
const GOLDEN = { color: "#ffb21a", wait: 10, swim: 14, lane: 0.55, speed: 0.34, size: 1.35, rise: 0.1 };
const toSegment2 = (px, pz, [ax, az], [bx, bz]) => {
 const ex = bx - ax, ez = bz - az, k = Math.max(0, Math.min(1, ((px - ax) * ex + (pz - az) * ez) / (ex * ex + ez * ez)));
 return Math.hypot(px - ax - ex * k, pz - az - ez * k);
};
const WATER_DEPTH = 0.24;
const LAMP_SIZE = 0.52;
const dummy = new THREE.Object3D();

const LIGHTING = { gather: 14, ease: 2.5, ring: 0.35, petals: 40, fall: 8, spread: 2.6, drop: 4.5 };
// Vive fuera de los componentes para no perder los faroles encendidos si la escena se vuelve a montar
const lanterns = { lit: new Set(), night: false, now: 0, finale: -1 };
if (import.meta.env.DEV) window.__world.gardenLanterns = lanterns;
const pondLamp = GARDEN.lamps.reduce((best, lamp, i) => (Math.hypot(lamp[0] - GARDEN.pond.x, lamp[1] - GARDEN.pond.z) < Math.hypot(GARDEN.lamps[best][0] - GARDEN.pond.x, GARDEN.lamps[best][1] - GARDEN.pond.z) ? i : best), 0);
const gatherAngle = Math.atan2(GARDEN.lamps[pondLamp][1] - GARDEN.pond.z, GARDEN.lamps[pondLamp][0] - GARDEN.pond.x);
const GATHER = { x: GARDEN.pond.x + Math.cos(gatherAngle) * GARDEN.pond.rx * 0.62, z: GARDEN.pond.z + Math.sin(gatherAngle) * GARDEN.pond.rz * 0.62 };
const smoothStep = (t) => {
 const k = Math.min(1, Math.max(0, t));
 return k * k * (3 - 2 * k);
};
const gathering = () => {
 if (lanterns.finale < 0) return 0;
 const t = lanterns.now - lanterns.finale;
 return smoothStep(t / LIGHTING.ease) * smoothStep((LIGHTING.gather - t) / LIGHTING.ease);
};

const VERMILION = { dark: "#a8281a", mid: "#cf3a1e", light: "#e2502a" };
function createArchBridge(bridge) {
 const span = Math.hypot(bridge.to[0] - bridge.from[0], bridge.to[1] - bridge.from[1]);
 const side = bridge.width / 2 + 0.2;
 const at = (t) => (t - 0.5) * span;
 const tilt = (t) => -Math.atan(bridgeSlope(bridge, t) / span);
 const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
 const parts = [];
 const PLANKS = 18;
 for (let i = 0; i < PLANKS; i++) {
  const t = (i + 0.5) / PLANKS;
  parts.push(piece(box(side * 2 + 0.12, 0.07, (span / PLANKS) * 0.9), { color: i % 2 ? "#8f5f3c" : "#7a4e31", vary: 0.08, seed: i, position: [0, bridgeArc(bridge, t) - 0.035, at(t)], rotation: [tilt(t), 0, 0] }));
 }
 const RUNS = 12;
 for (const x of [-side, side]) {
  for (let i = 0; i < RUNS; i++) {
   const t = (i + 0.5) / RUNS, y = bridgeArc(bridge, t), length = (span / RUNS) * 1.06;
   parts.push(piece(box(0.12, 0.22, length), { bottom: VERMILION.dark, top: VERMILION.mid, position: [x, y - 0.13, at(t)], rotation: [tilt(t), 0, 0] }));
   parts.push(piece(box(0.1, 0.09, length), { bottom: VERMILION.mid, top: VERMILION.light, position: [x, y + 0.74, at(t)], rotation: [tilt(t), 0, 0] }));
   parts.push(piece(box(0.06, 0.07, length), { color: VERMILION.mid, position: [x, y + 0.4, at(t)], rotation: [tilt(t), 0, 0] }));
  }
  [0.015, 0.26, 0.5, 0.74, 0.985].forEach((t, i) => {
   const end = i === 0 || i === 4;
   const tall = end ? 1.14 : 0.92, y = bridgeArc(bridge, t) - 0.24;
   parts.push(piece(box(0.15, tall, 0.15), { bottom: VERMILION.dark, top: VERMILION.light, position: [x, y + tall / 2, at(t)] }));
   parts.push(piece(box(0.21, 0.07, 0.21), { color: "#2a2125", position: [x, y + tall + 0.035, at(t)] }));
   if (end) parts.push(piece(new THREE.OctahedronGeometry(0.1, 0), { color: "#2a2125", position: [x, y + tall + 0.16, at(t)], scale: [1, 1.25, 1] }));
  });
 }
 return merge(parts);
}

function createPondMaterial() {
 const { uTime, uWaterShallow, uWaterDeep, uNight } = uniforms;
 const p = positionLocal.xy;
 const fromCentre = p.length();
 const at = p.mul(vec2(GARDEN.pond.rx, GARDEN.pond.rz));
 const waveA = texture(noiseTexture, at.mul(0.11).add(vec2(uTime.mul(0.012), uTime.mul(0.008)))).r;
 const waveB = texture(noiseTexture, at.mul(0.19).add(vec2(uTime.mul(-0.01), uTime.mul(0.014)))).g;
 const lines = smoothstep(0.022, 0.005, waveA.add(waveB).sub(1).abs()).mul(uNight.mul(0.8).oneMinus());
 const edge = smoothstep(0.9, 0.985, fromCentre);
 const material = unlit({ transparent: true, depthWrite: false });
 material.colorNode = mix(mix(uWaterDeep, uWaterShallow, smoothstep(0.25, 0.95, fromCentre)), vec3(1), edge.mul(0.75).add(lines.mul(0.28)).clamp(0, 1));
 material.opacityNode = mix(0.9, 1, edge);
 return material;
}

function Pond() {
 const { x, z, rx, rz } = GARDEN.pond;
 const y = groundHeight(x, z);
 const fish = useRef(null);
 const koi = useModel("koi");
 const water = useMemo(createPondMaterial, []);
 const stone = useMemo(() => [createRock(0.27, { shape: "slab", moss: 0 }), createRock(0.61, { shape: "chunk", moss: 1 })], []);
 const material = useMemo(() => ({ stone: new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true }), koi: new THREE.MeshLambertMaterial({ flatShading: true }), bed: new THREE.MeshLambertMaterial({ color: "#2c6f78", flatShading: true }) }), []);
 useEffect(
  () => () => {
   water.dispose();
   stone.forEach((one) => one.dispose());
   Object.values(material).forEach((one) => one.dispose());
  },
  [water, stone, material],
 );
 const rim = useMemo(() => {
  const lists = [[], []];
  const count = 30;
  for (let i = 0; i < count; i++) {
   const angle = (i / count) * Math.PI * 2 + 0.1;
   if (Math.abs(Math.cos(angle)) < 0.24) continue;
   const seed = (i * 0.618) % 1;
   const size = 0.26 + seed * 0.16;
   lists[i % 3 === 0 ? 1 : 0].push({ position: [x + Math.cos(angle) * (rx + 0.12), y + 0.02, z + Math.sin(angle) * (rz + 0.12)], rotation: [0, angle * 3.1, 0], scale: [size * 1.25, size, size], color: seed > 0.5 ? "#ffffff" : "#e6eaf0" });
  }
  return lists;
 }, [x, y, z, rx, rz]);
 const kois = useMemo(() => KOI_COLORS.map((color, i) => ({ color, lane: 0.3 + ((i * 0.37) % 0.5), speed: (0.16 + ((i * 0.23) % 0.14)) * (i % 2 ? 1 : -1), phase: i * 1.7, size: 0.8 + ((i * 0.41) % 0.45) })), []);
 useEffect(() => {
  const tint = new THREE.Color();
  kois.forEach((one, i) => fish.current.setColorAt(i, tint.set(one.color)));
  fish.current.setColorAt(kois.length, tint.set(GOLDEN.color));
  fish.current.instanceColor.needsUpdate = true;
 }, [kois]);
 const golden = useRef({ still: 0, t: -1 });
 useFrame(({ clock }, rawDelta) => {
  const time = clock.elapsedTime, dt = Math.min(rawDelta, 0.05);
  const gold = golden.current;
  const resting = !player.hidden && Math.hypot(player.velocity.x, player.velocity.z) < 0.2 && toSegment2(player.position.x, player.position.z, GARDEN.bridge.from, GARDEN.bridge.to) < 1.1;
  gold.still = resting ? gold.still + dt : 0;
  if (gold.t < 0 && gold.still >= GOLDEN.wait) {
   gold.t = 0;
   emit("secret", { id: "paciencia-de-estanque" });
  }
  if (gold.t >= 0) {
   gold.t += dt;
   if (gold.t > GOLDEN.swim) Object.assign(gold, { t: -1, still: 0 });
  }
  const shown = gold.t < 0 ? 0 : Math.min(1, gold.t / 1.5, (GOLDEN.swim - gold.t) / 1.5);
  const angle = time * GOLDEN.speed;
  dummy.position.set(x + Math.cos(angle) * rx * GOLDEN.lane, y + GOLDEN.rise, z + Math.sin(angle) * rz * GOLDEN.lane);
  dummy.rotation.set(0, -Math.atan2(-Math.cos(angle) * rz, -Math.sin(angle) * rx) + Math.PI + Math.sin(time * 5) * 0.22, 0);
  const length = Math.max(0.0001, shown) * KOI_LENGTH * GOLDEN.size;
  dummy.scale.set(length, length * 0.6, length);
  dummy.updateMatrix();
  fish.current.setMatrixAt(kois.length, dummy.matrix);
  if (import.meta.env.DEV) window.__world.goldenKoi = { still: gold.still, shown, x: dummy.position.x, z: dummy.position.z };
  const near = gathering();
  kois.forEach((one, i) => {
   const angle = one.phase + time * one.speed;
   const wobble = 1 + Math.sin(time * 0.4 + one.phase) * 0.12;
   const around = one.phase + time * one.speed * 2.2;
   const reach = LIGHTING.ring * (0.6 + one.lane);
   const swimX = x + Math.cos(angle) * rx * one.lane * wobble, swimZ = z + Math.sin(angle) * rz * one.lane * wobble;
   dummy.position.set(swimX + (GATHER.x + Math.cos(around) * reach - swimX) * near, y + 0.035, swimZ + (GATHER.z + Math.sin(around) * reach - swimZ) * near);
   const heading = near > 0.5 ? Math.atan2(-Math.cos(around) * Math.sign(one.speed), -Math.sin(around) * Math.sign(one.speed)) : Math.atan2(-Math.cos(angle) * rz * Math.sign(one.speed), -Math.sin(angle) * rx * Math.sign(one.speed));
   dummy.rotation.set(0, -heading + Math.PI + Math.sin(time * 5 + one.phase) * 0.22, 0);
   dummy.scale.set(KOI_LENGTH * one.size, KOI_LENGTH * one.size * 0.6, KOI_LENGTH * one.size);
   dummy.updateMatrix();
   fish.current.setMatrixAt(i, dummy.matrix);
  });
  fish.current.instanceMatrix.needsUpdate = true;
 });
 return (
  <>
   <mesh position={[x, y + 0.012, z]} rotation-x={-Math.PI / 2} scale={[rx, rz, 1]} material={material.bed} receiveShadow>
    <circleGeometry args={[1, 40]} />
   </mesh>
   <instancedMesh ref={fish} name="koi" args={[koi, material.koi, kois.length + 1]} frustumCulled={false} />
   <mesh name="agua del estanque" position={[x, y + WATER_DEPTH, z]} rotation-x={-Math.PI / 2} scale={[rx, rz, 1]} material={water} renderOrder={2}>
    <circleGeometry args={[1, 40]} />
   </mesh>
   {rim.map((items, i) => (
    <Instances key={i} name="piedra del estanque" geometry={stone[i]} material={material.stone} items={items} colored castShadow receiveShadow />
   ))}
  </>
 );
}

function Petals() {
 const petals = useRef(null);
 const tree = GARDEN.cherries.reduce((best, one) => (Math.hypot(one[0] - GATHER.x, one[1] - GATHER.z) < Math.hypot(best[0] - GATHER.x, best[1] - GATHER.z) ? one : best));
 const seeds = useMemo(() => Array.from({ length: LIGHTING.petals }, (_, i) => ({ x: Math.cos(i * 2.4) * LIGHTING.spread * ((i * 0.37) % 1), z: Math.sin(i * 2.4) * LIGHTING.spread * ((i * 0.61) % 1), delay: ((i * 0.29) % 1) * 3, sway: 0.6 + ((i * 0.43) % 1) })), []);
 const top = groundHeight(tree[0], tree[1]) + LIGHTING.drop;
 useFrame(() => {
  const since = lanterns.finale < 0 ? -1 : lanterns.now - lanterns.finale;
  petals.current.visible = since >= 0 && since < LIGHTING.fall + 3;
  if (!petals.current.visible) return;
  seeds.forEach((seed, i) => {
   const t = Math.min(1, Math.max(0, (since - seed.delay) / LIGHTING.fall));
   dummy.position.set(tree[0] + seed.x + Math.sin(since * seed.sway + i) * 0.4, top - t * (LIGHTING.drop - 0.05), tree[1] + seed.z + Math.cos(since * seed.sway + i) * 0.3);
   dummy.rotation.set(since * seed.sway, i, since * 0.7);
   dummy.scale.setScalar(t > 0 && t < 1 ? 0.09 : 0.0001);
   dummy.updateMatrix();
   petals.current.setMatrixAt(i, dummy.matrix);
  });
  petals.current.instanceMatrix.needsUpdate = true;
 });
 return (
  <instancedMesh ref={petals} name="pétalos del cerezo" args={[null, null, LIGHTING.petals]} frustumCulled={false} visible={false}>
   <planeGeometry args={[1, 0.7]} />
   <meshLambertMaterial color="#ffc2d6" side={THREE.DoubleSide} />
  </instancedMesh>
 );
}

function GardenLamp({ index, item, geometry, material, onLight }) {
 const [x, , z] = item.position;
 const click = useInteractable({ position: { x, z }, radius: 1.8, height: 1.4, hint: "Encender el farol", enabled: () => lanterns.night && !lanterns.lit.has(index), action: () => onLight(index) });
 const lit = !lanterns.night || lanterns.lit.has(index);
 return <mesh name="farol japonés" userData={{ rests: 0 }} geometry={geometry} material={lit ? material.lamp : material.unlit} position={item.position} rotation={item.rotation} scale={item.scale} castShadow {...click} />;
}

export function Garden() {
 const torii = useModel("torii");
 const lamp = useModel("farol-japones");
 const bridge = useMemo(() => createArchBridge(BRIDGES.find((one) => one.own)), []);
 const teaHouse = useModel("casa-te");
 const material = useMemo(() => ({ wood: lambert(), house: createModelMaterial(), lamp: createModelMaterial({ seeThrough: false, glow: 1.5 }), unlit: createModelMaterial({ seeThrough: false, glow: 0 }) }), []);
 const [, redraw] = useState(0);
 const at = (spot) => [spot.x, height(spot.x, spot.z), spot.z];
 const lamps = useMemo(() => GARDEN.lamps.map(([x, z], i) => ({ position: [x, height(x, z) - 0.02, z], rotation: [0, i * 1.3, 0], scale: LAMP_SIZE })), []);
 const lights = useMemo(() => lamps.map(({ position: [x, y, z] }) => [x, y + LAMP_SIZE * 1.45, z]), [lamps]);
 const litKey = lanterns.night ? [...lanterns.lit].sort().join() : "día";
 const shining = useMemo(() => lights.filter((_, i) => !lanterns.night || lanterns.lit.has(i)), [lights, litKey]); // eslint-disable-line react-hooks/exhaustive-deps -- (litKey resume lanterns)
 useEffect(() => {
  const stop = shining.map(([x, y, z]) => addWarmSource({ x, y: y + 0.2, z, reach: 6, power: 0.9, flicker: 0.05 }));
  return () => stop.forEach((off) => off());
 }, [shining]);
 useEffect(
  () => () => {
   Object.values(material).forEach((one) => one.dispose());
   bridge.dispose();
  },
  [material, bridge],
 );
 // De día los faroles lucen solos; de noche se apagan y hay que encenderlos uno a uno
 useFrame((_, delta) => {
  lanterns.now += Math.min(delta, 0.05);
  const night = uniforms.uNight.value > 0.5;
  if (night === lanterns.night) return;
  lanterns.night = night;
  lanterns.lit.clear();
  redraw((n) => n + 1);
 });
 const light = (index) => {
  lanterns.lit.add(index);
  emit("sound", { id: "ui-toggle", x: lights[index][0], z: lights[index][2] });
  if (lanterns.lit.size === lamps.length) {
   lanterns.finale = lanterns.now;
   emit("sound", { id: "chime-song", x: GATHER.x, z: GATHER.z });
   emit("secret", { id: "el-ultimo-farol" });
   emit("woody-react", { clip: "Woody_TailWag_Happy" });
  }
  redraw((n) => n + 1);
 };

 const [fromX, fromZ] = GARDEN.bridge.from, [toX, toZ] = GARDEN.bridge.to;
 const { teaHouse: house, bench } = GARDEN;
 const benchAt = at(bench);
 const story = useInteractable({
  position: bench,
  radius: 2.4,
  height: 1.35,
  hint: "Leer el cuento del jardín",
  action: () => emit("open", { ...GARDEN_STORY, at: { x: bench.x, y: benchAt[1] + 0.6, z: bench.z, distance: 0.8 } }),
 });
 return (
  <>
   <mesh name="torii" userData={{ rests: 0 }} geometry={torii} material={material.house} position={at(GARDEN.torii)} rotation-y={GARDEN.torii.turn} scale={GARDEN.torii.size} castShadow />
   <Pond />
   <mesh name="puente rojo" geometry={bridge} material={material.wood} position={[(fromX + toX) / 2, 0, (fromZ + toZ) / 2]} rotation-y={Math.atan2(toX - fromX, toZ - fromZ)} castShadow receiveShadow />
   <mesh name="casa de té" userData={{ rests: 0 }} geometry={teaHouse} material={material.house} position={at(house)} rotation-y={house.turn} scale={house.size} castShadow receiveShadow />
   <group name="banco del jardín" userData={{ rests: 0 }} position={benchAt} rotation-y={bench.turn} {...story}>
    <mesh position-y={0.44} castShadow>
     <boxGeometry args={[1.7, 0.08, 0.46]} />
     <meshLambertMaterial color={WOOD.mid} flatShading />
    </mesh>
    {[-0.68, 0.68].map((x) => (
     <mesh key={x} position={[x, 0.2, 0]} castShadow>
      <boxGeometry args={[0.1, 0.4, 0.4]} />
      <meshLambertMaterial color={WOOD.dark} flatShading />
     </mesh>
    ))}
   </group>
   {lamps.map((item, i) => (
    <GardenLamp key={i} index={i} item={item} geometry={lamp} material={material} onLight={light} />
   ))}
   <Halos points={shining} size={1.2} night={0.5} />
   <Petals />
  </>
 );
}

import { useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import { mix, positionLocal, smoothstep, texture, vec2, vec3 } from "three/tsl";
import { TANABATA_TALE } from "../../../content/garden";
import { Instances } from "../../../experience/Instances";
import { noiseTexture } from "../../../experience/environment/noise";
import { useInteractable } from "../../../experience/interact";
import { addWarmSource } from "../../../experience/lightSources";
import { lambert, unlit } from "../../../experience/materials";
import { emit, player } from "../../../experience/state";
import { createGlowTexture } from "../../../experience/textures";
import { uniforms } from "../../../experience/theme";
import { Tale } from "../../../ui/cards/Tale";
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

// Tiempos de la noche de Tanabata, en segundos desde que se enciende el último farol
const TANABATA = { river: 4, from: 3, meet: 11, birds: [7.5, 10.5], gather: [9, 34], ease: 3, ring: 1.3, stars: 240, flock: 15 };
// Vive fuera de los componentes para no perder los faroles encendidos si la escena se vuelve a montar
const lanterns = { lit: new Set(), night: false, now: 0, finale: -1 };
if (import.meta.env.DEV) window.__world.gardenLanterns = lanterns;
const smoothStep = (t) => {
 const k = Math.min(1, Math.max(0, t));
 return k * k * (3 - 2 * k);
};
const sinceFinale = () => (lanterns.finale < 0 ? -1 : lanterns.now - lanterns.finale);
const gathering = () => {
 const t = sinceFinale();
 if (t < 0) return 0;
 const [from, to] = TANABATA.gather;
 return smoothStep((t - from) / TANABATA.ease) * smoothStep((to - t) / TANABATA.ease);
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
   const reach = TANABATA.ring * (0.6 + one.lane);
   const swimX = x + Math.cos(angle) * rx * one.lane * wobble, swimZ = z + Math.sin(angle) * rz * one.lane * wobble;
   dummy.position.set(swimX + (x + Math.cos(around) * reach - swimX) * near, y + 0.035, swimZ + (z + Math.sin(around) * reach - swimZ) * near);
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

const glintMaterial = (options) => new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, fog: false, opacity: 0, ...options });

function wingGeometry() {
 const geometry = new THREE.BufferGeometry();
 geometry.setAttribute("position", new THREE.Float32BufferAttribute([0, 0, 0.09, -0.34, 0.12, -0.05, 0, 0, -0.07, 0, 0, 0.09, 0, 0, -0.07, 0.34, 0.12, -0.05], 3));
 return geometry;
}

// El río de estrellas corre a ras del agua y pasa bajo el puente; las dos estrellas salen de cada orilla del puente y se encuentran en lo alto del arco
function TanabataSky() {
 const { x, z, rx } = GARDEN.pond;
 const water = groundHeight(x, z) + WATER_DEPTH;
 const bridge = BRIDGES.find((one) => one.own);
 const river = useRef(null), pair = useRef(null), flock = useRef(null), band = useRef(null), mirror = useRef(null);
 const glow = useMemo(() => createGlowTexture(), []);
 const material = useMemo(() => ({ river: glintMaterial({ map: glow, color: "#d6e4ff" }), pair: glintMaterial({ map: glow }), band: glintMaterial({ map: glow, color: "#6f8fe0" }), mirror: glintMaterial({ map: glow, color: "#ffe3b0" }), flock: glintMaterial({ color: "#fff4dc", side: THREE.DoubleSide }) }), [glow]);
 const wings = useMemo(wingGeometry, []);
 const span = rx + 1.2;
 const stars = useMemo(
  () =>
   Array.from({ length: TANABATA.stars }, (_, i) => {
    const across = (((i * 0.37) % 1) + ((i * 0.71) % 1) - 1) * 0.8;
    return { start: (i * 0.618) % 1, across, lift: 0.12 + ((i * 0.29) % 1) * 0.35, size: 0.05 + ((i * 0.53) % 1) ** 2 * 0.11, phase: i * 2.17 };
   }),
  [],
 );
 useEffect(() => {
  pair.current.setColorAt(0, new THREE.Color("#ffc9e2"));
  pair.current.setColorAt(1, new THREE.Color("#c4dcff"));
  pair.current.instanceColor.needsUpdate = true;
 }, []);
 useEffect(
  () => () => {
   Object.values(material).forEach((one) => one.dispose());
   glow.dispose();
   wings.dispose();
  },
  [material, glow, wings],
 );
 useFrame(({ camera }) => {
  const t = sinceFinale();
  const shown = t >= 0 && lanterns.night;
  for (const one of [river, pair, flock, band, mirror]) one.current.visible = shown;
  if (!shown) return;
  const dusk = smoothStep((uniforms.uNight.value - 0.5) * 4);
  const meet = smoothStep((t - TANABATA.from) / (TANABATA.meet - TANABATA.from));
  const rising = smoothStep(t / TANABATA.river);
  material.river.opacity = 0.8 * rising * dusk;
  material.band.opacity = 0.22 * rising * dusk;
  material.pair.opacity = smoothStep((t - 1) / 2) * dusk;
  material.mirror.opacity = 0.18 * smoothStep(t - TANABATA.meet + 1) * dusk;

  dummy.quaternion.copy(camera.quaternion);
  stars.forEach((star, i) => {
   const along = ((star.start + lanterns.now * 0.012) % 1) * 2 - 1;
   const fade = 1 - along * along;
   dummy.position.set(x + along * span, water + star.lift, z + star.across + Math.sin(along * 2.4) * 0.25);
   dummy.scale.setScalar(star.size * fade * (0.7 + 0.3 * Math.sin(lanterns.now * 1.7 + star.phase)));
   dummy.updateMatrix();
   river.current.setMatrixAt(i, dummy.matrix);
  });
  river.current.instanceMatrix.needsUpdate = true;

  [-1, 1].forEach((side, i) => {
   const along = 0.5 + side * 0.46 * (1 - meet);
   const sway = meet === 1 ? Math.sin(lanterns.now * 0.8) * 0.04 * side : 0;
   dummy.position.set(x + sway, bridgeArc(bridge, along) + 1.05, bridge.from[1] + (bridge.to[1] - bridge.from[1]) * along + side * 0.1);
   dummy.scale.setScalar(0.24 + 0.06 * smoothStep(t - TANABATA.meet));
   dummy.updateMatrix();
   pair.current.setMatrixAt(i, dummy.matrix);
  });
  pair.current.instanceMatrix.needsUpdate = true;

  const [start, end] = TANABATA.birds;
  const crossing = (t - start) / (end - start);
  material.flock.opacity = crossing > 0 && crossing < 1 ? 0.7 * Math.sin(crossing * Math.PI) * dusk : 0;
  dummy.quaternion.identity();
  for (let i = 0; i < TANABATA.flock; i++) {
   const row = Math.ceil(i / 2), side = i % 2 ? 1 : -1;
   dummy.position.set(x + side * row * 0.42 + Math.sin(i * 1.7) * 0.12, water + 3.2 + Math.sin(i * 2.3) * 0.15, z - 9 + crossing * 18 - row * 0.55);
   dummy.scale.set(1, Math.sin(lanterns.now * 9 + i) * 1.2, 1);
   dummy.updateMatrix();
   flock.current.setMatrixAt(i, dummy.matrix);
  }
  flock.current.instanceMatrix.needsUpdate = true;
 });
 return (
  <>
   <mesh ref={band} name="río de estrellas (luz)" position={[x, water + 0.05, z]} rotation-x={-Math.PI / 2} scale={[span * 2.2, 2.4, 1]} material={material.band} visible={false} renderOrder={3}>
    <planeGeometry />
   </mesh>
   <instancedMesh ref={river} name="río de estrellas" args={[null, material.river, TANABATA.stars]} frustumCulled={false} visible={false} renderOrder={3}>
    <planeGeometry />
   </instancedMesh>
   <instancedMesh ref={pair} name="Orihime y Hikoboshi" args={[null, material.pair, 2]} frustumCulled={false} visible={false} renderOrder={3}>
    <planeGeometry />
   </instancedMesh>
   <instancedMesh ref={flock} name="urracas de luz" args={[wings, material.flock, TANABATA.flock]} frustumCulled={false} visible={false} renderOrder={3} />
   <mesh ref={mirror} name="reflejo de las estrellas" position={[x, water + 0.03, z]} rotation-x={-Math.PI / 2} scale={[2.6, 1.8, 1]} material={material.mirror} visible={false} renderOrder={3}>
    <planeGeometry />
   </mesh>
  </>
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
  lanterns.finale = -1;
  redraw((n) => n + 1);
 });
 const light = (index) => {
  lanterns.lit.add(index);
  emit("sound", { id: "ui-toggle", x: lights[index][0], z: lights[index][2] });
  if (lanterns.lit.size === lamps.length) {
   lanterns.finale = lanterns.now;
   emit("sound", { id: "chime-song", x: GARDEN.pond.x, z: GARDEN.pond.z });
   emit("secret", { id: "noche-de-tanabata" });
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
  hint: "Leer «La leyenda de Tanabata»",
  action: () => emit("open", { eyebrow: TANABATA_TALE.eyebrow, title: TANABATA_TALE.title, body: <Tale tale={TANABATA_TALE} />, at: { x: bench.x, y: benchAt[1] + 0.6, z: bench.z, distance: 0.8 } }),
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
   <TanabataSky />
  </>
 );
}

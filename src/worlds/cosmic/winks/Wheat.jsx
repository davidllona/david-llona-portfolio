import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import { attribute, mix, positionWorld, smoothstep, uniform, vec3 } from "three/tsl";
import { withWind } from "../../../experience/environment/wind";
import { Instances } from "../../../experience/Instances";
import { addWarmSource } from "../../../experience/lightSources";
import { lambert } from "../../../experience/materials";
import { emit, input, player, rig } from "../../../experience/state";
import { merge, piece, randomFrom } from "../../living/kit/geometry";
import { ARCHED, ARENA, ARENA_STONES, FIELD, ahead, ground } from "../layout";
import { solid } from "../materials";
import { withLit } from "../models";

const SPACING = 0.27;
// Andando, no corriendo: a partir de aquí ya es trote
const STROLL = { from: 0.4, to: 4.0 };
const GOLDEN = { rate: 1.2, music: 0.3, closer: 0.72, light: 1.6 };

function createStalk() {
 return withLit(
  [piece(new THREE.CylinderGeometry(0.008, 0.014, 0.82, 3, 1).translate(0, 0.41, 0), { bottom: "#123a3a", top: "#2a6a5a" }), piece(new THREE.ConeGeometry(0.05, 0.12, 3).rotateX(-0.5).translate(0.04, 0.6, 0), { color: "#2a6a5a" })],
  [piece(new THREE.IcosahedronGeometry(0.045, 0).scale(1, 3.2, 1).translate(0, 0.94, 0), { color: "#7ab86a" })],
 );
}

function createMaterial(gold, hand) {
 const material = withWind(lambert(), { flex: 0.5, power: 1.6, cap: 1.1, trail: 1.8 });
 const lit = attribute("lit", "float");
 const touched = smoothstep(0.75, 0.15, positionWorld.distance(hand));
 const ear = mix(vec3(0.3, 0.75, 0.42), vec3(1.0, 0.66, 0.22), gold);
 material.emissiveNode = ear.mul(lit).mul(touched.mul(1.5).add(0.45).add(gold.mul(0.6)));
 return material;
}

const inside = (x, z) => {
 const dx = x - FIELD.x, dz = z - FIELD.z, c = Math.cos(FIELD.turn), s = Math.sin(FIELD.turn);
 return Math.abs(dx * c - dz * s) < FIELD.width / 2 && Math.abs(dx * s + dz * c) < FIELD.depth / 2;
};

function useField() {
 return useMemo(() => {
  const random = randomFrom(0.35), items = [];
  for (let a = -FIELD.width / 2; a <= FIELD.width / 2; a += SPACING) {
   for (let b = -FIELD.depth / 2; b <= FIELD.depth / 2; b += SPACING) {
    const at = ahead(FIELD, FIELD.turn, b + (random() - 0.5) * SPACING, a + (random() - 0.5) * SPACING);
    const edge = Math.min(FIELD.width / 2 - Math.abs(a), FIELD.depth / 2 - Math.abs(b));
    if (edge < 0.3 && random() < 0.5) continue;
    items.push({ position: [at.x, ground(at.x, at.z) - 0.02, at.z], rotation: [0, random() * 6.3, 0], scale: [1, 0.85 + random() * 0.35 - (edge < 0.6 ? 0.2 : 0), 1] });
   }
  }
  return items;
 }, []);
}

// Andar entre las espigas sin correr: se apartan, todo se vuelve dorado, baja la música y la cámara se acerca
function useGolden(gold, hand) {
 const state = useRef({ on: false });
 const lamp = useMemo(() => addWarmSource({ x: FIELD.x, y: 2.2, z: FIELD.z, color: "#ffc35a", power: 0, reach: 7, flicker: 0.04 }), []);
 useEffect(
  () => () => {
   lamp();
   if (state.current.on) {
    emit("musica", { level: 1 });
    if (!rig.focus) rig.distance = 1;
   }
  },
  [lamp],
 );
 useFrame((_, rawDelta) => {
  const dt = Math.min(rawDelta, 0.05), s = state.current, { position, velocity } = player;
  const speed = Math.hypot(velocity.x, velocity.z);
  const here = inside(position.x, position.z) && !player.hidden;
  const strolling = here && speed > STROLL.from && speed < STROLL.to && !input.keys.run;
  const wanted = strolling || (s.on && here && speed < STROLL.to) ? 1 : 0;
  gold.value += (wanted - gold.value) * Math.min(1, dt * GOLDEN.rate);
  const socket = player.sockets?.RightHand_PropSocket;
  if (socket) socket.getWorldPosition(hand.value);
  else hand.value.set(position.x, position.y + 0.75, position.z);
  Object.assign(lamp.source, { x: position.x, y: position.y + 2.4, z: position.z, power: gold.value * GOLDEN.light });
  if (wanted && !s.on) {
   s.on = true;
   emit("musica", { level: GOLDEN.music });
  } else if (!wanted && s.on && gold.value < 0.5) {
   s.on = false;
   emit("musica", { level: 1 });
  }
  if (!rig.focus) rig.distance = 1 + (GOLDEN.closer - 1) * gold.value;
 });
}

function Field() {
 const items = useField();
 const gold = useMemo(() => uniform(0), []);
 const hand = useMemo(() => uniform(new THREE.Vector3(0, -100, 0)), []);
 const stalk = useMemo(createStalk, []);
 const material = useMemo(() => createMaterial(gold, hand), [gold, hand]);
 useEffect(() => () => [stalk, material].forEach((one) => one.dispose()), [stalk, material]);
 useGolden(gold, hand);
 return <Instances name="campo de trigo" geometry={stalk} material={material} items={items} receiveShadow />;
}

function createStone() {
 return merge([piece(new THREE.CylinderGeometry(0.3, 0.36, 1, 6, 1).translate(0, 0.5, 0), { bottom: "#3a3050", top: "#8a7aa8", jitter: 0.04, seed: 5 }), piece(new THREE.BoxGeometry(0.8, 0.18, 0.8).translate(0, 0.09, 0), { color: "#2e2644" })]);
}

function createSand() {
 const ring = new THREE.RingGeometry(0, ARENA.r - 0.2, 28, 2).rotateX(-Math.PI / 2);
 const arches = [3, 4, 8, 9, 13].map((i) => {
  const a = (i / 16) * Math.PI * 2, b = ((i + 1) / 16) * Math.PI * 2, r = ARENA.r;
  const middle = { x: (Math.sin(a) + Math.sin(b)) * r * 0.5, z: (Math.cos(a) + Math.cos(b)) * r * 0.5 };
  return piece(new THREE.BoxGeometry(Math.hypot(Math.sin(a) - Math.sin(b), Math.cos(a) - Math.cos(b)) * r + 0.5, 0.26, 0.42), { color: "#6a5a88", position: [middle.x, 2.3, middle.z], rotation: [0, Math.atan2(middle.x, middle.z) + Math.PI / 2, 0] });
 });
 return merge([piece(ring, { color: "#b49a78", vary: 0.08, seed: 9 }), ...arches]);
}

// La arena en ruinas: llegar al centro trae un rugido de público que suena muy lejos
function Arena() {
 const stone = useMemo(createStone, []);
 const sand = useMemo(createSand, []);
 const material = useMemo(() => solid(), []);
 const items = useMemo(() => ARENA_STONES.map((one) => ({ position: [one.x, ground(one.x, one.z) - 0.05, one.z], rotation: [0.04 * Math.sin(one.turn * 5), one.turn, 0], scale: [1, one.tall, 1] })), []);
 const base = useMemo(() => ground(ARENA.x, ARENA.z), []);
 const state = useRef({ armed: true });
 useEffect(() => () => [stone, sand, material].forEach((one) => one.dispose()), [stone, sand, material]);
 useFrame(() => {
  const far = Math.hypot(player.position.x - ARENA.x, player.position.z - ARENA.z);
  if (far > ARENA.r) state.current.armed = true;
  if (far > 0.7 || !state.current.armed || player.hidden) return;
  state.current.armed = false;
  emit("sound", { id: "multitud" });
  emit("secret", { id: "campo-de-trigo" });
 });
 return (
  <group name="arena en ruinas">
   <mesh geometry={sand} material={material} position={[ARENA.x, base + 0.03, ARENA.z]} receiveShadow castShadow />
   <Instances geometry={stone} material={material} items={items} castShadow receiveShadow />
  </group>
 );
}

export function Wheat() {
 return (
  <>
   <Field />
   <Arena />
  </>
 );
}

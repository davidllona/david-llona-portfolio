import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import { useInteractable } from "../../experience/interact";
import { emit, player, woody } from "../../experience/state";
import { merge, piece } from "../living/kit/geometry";
import { RECORD_PLAYER, height } from "./layout";
import { solid } from "./materials";

const SPIN = 33 / 60;
const WANDER = 14;
const WAG = 9;
const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);

function createCabinet() {
 return merge([
  piece(box(0.72, 0.62, 0.56), { bottom: "#4a2c1a", top: "#7a4a2c", vary: 0.08, position: [0, 0.31, 0] }),
  piece(box(0.76, 0.05, 0.6), { color: "#5a3520", position: [0, 0.64, 0] }),
  piece(box(0.62, 0.16, 0.48), { bottom: "#6b3f22", top: "#8f5a33", vary: 0.06, position: [0, 0.74, 0] }),
  piece(new THREE.CylinderGeometry(0.035, 0.035, 0.08, 6), { color: "#d8c49a", position: [0.22, 0.86, 0.15] }),
  piece(box(0.04, 0.03, 0.26), { color: "#d8c49a", position: [0.22, 0.89, 0.02], rotation: [0, -0.35, 0] }),
  piece(box(0.06, 0.03, 0.05), { color: "#2a2622", position: [0.18, 0.89, -0.1] }),
  piece(new THREE.CylinderGeometry(0.03, 0.03, 0.03, 6), { color: "#e8a23a", position: [-0.24, 0.84, 0.18] }),
 ]);
}

function createRecord() {
 return merge([
  piece(new THREE.CylinderGeometry(0.2, 0.2, 0.02, 20), { color: "#151217", position: [0, 0, 0] }),
  piece(new THREE.CylinderGeometry(0.065, 0.065, 0.024, 12), { color: "#f58a5c", position: [0, 0.001, 0] }),
  piece(box(0.03, 0.026, 0.12), { color: "#ffd9a0", position: [0, 0.002, 0.04] }),
 ]);
}

export function RecordPlayer() {
 const { x, z, turn } = RECORD_PLAYER;
 const y = height(x, z);
 const models = useMemo(() => ({ cabinet: createCabinet(), record: createRecord() }), []);
 const material = useMemo(() => solid(), []);
 const record = useRef(null);
 const playing = useRef(false);
 useEffect(
  () => () => {
   Object.values(models).forEach((one) => one.dispose());
   material.dispose();
   if (playing.current) emit("record", { playing: false });
   woody.wag = false;
  },
  [models, material],
 );
 const toggle = (on) => {
  playing.current = on;
  emit("record", { playing: on });
  if (on) emit("secret", { id: "melomano" });
 };
 useInteractable({
  position: { x, z },
  radius: 1.8,
  height: 1.3,
  hint: () => (playing.current ? "Quitar el disco" : "Poner un disco"),
  action: () => toggle(!playing.current),
 });
 useFrame((_, rawDelta) => {
  if (playing.current && Math.hypot(player.position.x - x, player.position.z - z) > WANDER) toggle(false);
  if (playing.current) record.current.rotation.y -= Math.min(rawDelta, 0.05) * SPIN * Math.PI * 2;
  woody.wag = playing.current && Math.hypot(woody.position.x - x, woody.position.z - z) < WAG;
 });
 return (
  <group name="tocadiscos" userData={{ rests: 0 }} position={[x, y, z]} rotation-y={turn}>
   <mesh geometry={models.cabinet} material={material} castShadow receiveShadow />
   <mesh ref={record} geometry={models.record} material={material} position={[-0.06, 0.835, 0.02]} />
  </group>
 );
}

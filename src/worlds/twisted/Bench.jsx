import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import { setSeeThroughNear } from "../../experience/environment/seeThrough";
import { useInteractable } from "../../experience/interact";
import { input, player, rig, woody } from "../../experience/state";
import { BENCH, height } from "./layout";
import { solid } from "./materials";
import { createBench } from "./stops";

const AHEAD = { x: -Math.sin(BENCH.turn), z: -Math.cos(BENCH.turn) };
const RIGHT = { x: -AHEAD.z, z: AHEAD.x };
// Desde detrás y un poco a un lado: el astronauta de espaldas y la isla entera por delante
const VIEW = { ahead: 2.2, height: 0.9, distance: 0.58, lift: 0.62, yaw: BENCH.turn + 0.5, clear: 2.4 };
const SEAT = { ahead: 0.1, lift: 0.2, woody: [0.35, -1.35] };
const focusPoint = new THREE.Vector3();

export function Bench() {
 const state = useRef({ busy: false, camera: null });
 const model = useMemo(() => createBench(), []);
 const material = useMemo(() => solid(), []);
 const bench = useMemo(() => ({ x: BENCH.x, y: height(BENCH.x, BENCH.z), z: BENCH.z }), []);
 const seat = { x: bench.x + AHEAD.x * SEAT.ahead, y: bench.y + SEAT.lift, z: bench.z + AHEAD.z * SEAT.ahead };

 const release = () => {
  const { camera } = state.current;
  if (camera && rig.focus === camera.focus) Object.assign(rig, camera.previous);
  state.current.camera = null;
  setSeeThroughNear(0);
 };
 const sit = () => {
  if (state.current.busy || player.seated || !player.grounded) return;
  state.current.busy = true;
  Object.assign(player, { frozen: true, seated: true, facing: BENCH.turn });
  player.velocity.set(0, 0, 0);
  player.position.set(seat.x, seat.y, seat.z);
  woody.post = { x: bench.x + AHEAD.x * SEAT.woody[0] + RIGHT.x * SEAT.woody[1], z: bench.z + AHEAD.z * SEAT.woody[0] + RIGHT.z * SEAT.woody[1], look: { x: bench.x + AHEAD.x * 8, y: bench.y, z: bench.z + AHEAD.z * 8 }, bench: true, sit: true };
  const focus = { x: bench.x + AHEAD.x * VIEW.ahead, y: bench.y + VIEW.height, z: bench.z + AHEAD.z * VIEW.ahead };
  state.current.camera = { focus, previous: { focus: rig.focus, distance: rig.distance, tilt: rig.tilt, yaw: rig.yaw, lift: rig.lift } };
  Object.assign(rig, { focus, distance: VIEW.distance, tilt: 0, yaw: VIEW.yaw, lift: VIEW.lift });
  (player.act?.("Astro_Sit", { fade: 0.18 }) ?? Promise.resolve()).then(() => (state.current.busy = false));
 };
 const stand = () => {
  if (state.current.busy || !player.seated) return;
  state.current.busy = true;
  release();
  (player.act?.("Astro_StandFromSit", { fade: 0.15 }) ?? Promise.resolve()).then(() => {
   player.position.set(seat.x + AHEAD.x * 0.5, seat.y, seat.z + AHEAD.z * 0.5);
   Object.assign(player, { frozen: false, seated: false });
   if (woody.post?.bench) woody.post = null;
   state.current.busy = false;
  });
 };
 useInteractable({
  position: { x: bench.x + AHEAD.x * 0.4, y: bench.y, z: bench.z + AHEAD.z * 0.4 },
  radius: 1.9,
  height: 2.2,
  hint: () => (player.seated ? "Levantarse" : "Sentarse a mirar la isla"),
  enabled: () => !state.current.busy && !player.hidden,
  action: () => (player.seated ? stand() : sit()),
 });
 useFrame(({ camera }) => {
  const { camera: view } = state.current;
  if (!player.seated || !view) return;
  const { keys, stick } = input;
  if (keys.forward || keys.back || keys.left || keys.right || Math.hypot(stick.x, stick.y) > 0.35 || input.jumpQueued) {
   input.jumpQueued = false;
   stand();
  }
  if (player.hidden) {
   release();
   player.seated = false;
   return;
  }
  // El árbol queda justo detrás de la cámara: lo que hay entre ella y el banco se desvanece
  if (state.current.camera) setSeeThroughNear(Math.max(0, camera.position.distanceTo(focusPoint.set(view.focus.x, view.focus.y, view.focus.z)) - VIEW.clear));
 });
 useEffect(
  () => () => {
   const seated = player.seated && state.current.camera;
   release();
   if (seated) Object.assign(player, { frozen: false, seated: false });
   if (woody.post?.bench) woody.post = null;
   model.dispose();
   material.dispose();
  },
  [model, material],
 );
 if (import.meta.env.DEV) window.__world.moonBench = { sit, stand, at: bench };
 return <mesh name="banco del mirador" userData={{ rests: 0 }} geometry={model} material={material} position={[bench.x, bench.y - 0.02, bench.z]} rotation-y={BENCH.turn} castShadow receiveShadow />;
}

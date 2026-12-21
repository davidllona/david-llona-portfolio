import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import { playSample } from "../../../audio/engine";
import { useInteractable } from "../../../experience/interact";
import { lambert } from "../../../experience/materials";
import { say } from "../../../experience/speech";
import { emit, events, player, rig, ui, voyage, woody } from "../../../experience/state";
import { WOODY_CLOCK } from "../../../content/twisted";
import { now, toMidnight } from "../../../game/clock";
import { isPreview } from "../../../game/overrides";
import { isNewYearsEve, nextYear } from "../../../game/season";
import { merge, piece } from "../../living/kit/geometry";
import twisted, { BELL, TOWER_DOOR, ground } from "../layout";
import { ease, midnight } from "../midnightClock";
import { Fireworks } from "./Fireworks";
import { GRAPES, LAST_STRIKE, TABLE } from "./grapes";

const CAMERA = { height: 7.4, distance: 1.5, lift: 0.55 };
const GRAPE = { radius: 0.05, ring: 0.12, top: 0.83 };
const helper = new THREE.Object3D();

function createTable() {
 const cylinder = (top, bottom, height, sides = 12) => new THREE.CylinderGeometry(top, bottom, height, sides);
 return merge([
  piece(cylinder(0.2, 0.26, 0.05), { color: "#3a2a20", position: [0, 0.025, 0] }),
  piece(cylinder(0.05, 0.06, 0.7, 8), { bottom: "#4a3326", top: "#6b4a34", position: [0, 0.4, 0] }),
  piece(cylinder(0.46, 0.46, 0.05, 16), { color: "#f1e6d2", position: [0, 0.77, 0] }),
  piece(cylinder(0.48, 0.5, 0.12, 16, 1), { color: "#b8323a", position: [0, 0.72, 0] }),
  piece(cylinder(0.2, 0.15, 0.03, 16), { color: "#f8f4ec", position: [0, 0.81, 0] }),
  piece(cylinder(0.03, 0.035, 0.22, 8), { color: "#2f4a2a", position: [0.3, 0.91, -0.12] }),
  piece(cylinder(0.012, 0.03, 0.08, 8), { color: "#2f4a2a", position: [0.3, 1.06, -0.12] }),
  piece(cylinder(0.014, 0.014, 0.02, 6), { color: "#e0b84a", position: [0.3, 1.105, -0.12] }),
 ]);
}

const grapeSpots = () =>
 Array.from({ length: GRAPES.count }, (_, i) => {
  const ring = i < 8 ? GRAPE.ring : GRAPE.ring * 0.45, count = i < 8 ? 8 : 4, k = i < 8 ? i : i - 8;
  const angle = (k / count) * Math.PI * 2 + (i < 8 ? 0 : 0.4);
  return [Math.cos(angle) * ring, GRAPE.top + (i < 8 ? 0 : GRAPE.radius * 1.4), Math.sin(angle) * ring];
 });

function placeGrapes(mesh, spots, eaten) {
 spots.forEach((spot, i) => {
  helper.position.set(...spot);
  helper.scale.setScalar(i < eaten ? 0 : 1);
  helper.updateMatrix();
  mesh.setMatrixAt(i, helper.matrix);
 });
 mesh.instanceMatrix.needsUpdate = true;
}

function frameTower(state) {
 const y = ground(TOWER_DOOR.focus[0], TOWER_DOOR.focus[2]);
 state.camera = { focus: rig.focus, distance: rig.distance, lift: rig.lift, yaw: rig.yaw };
 Object.assign(rig, { focus: { x: TOWER_DOOR.focus[0], y: y + CAMERA.height, z: TOWER_DOOR.focus[2] }, distance: CAMERA.distance, lift: CAMERA.lift, yaw: Math.atan2(TABLE.x - BELL.x, TABLE.z - BELL.z) });
}

function release(state) {
 if (state.camera) Object.assign(rig, state.camera);
 if (state.holding) ui.open -= 1;
 Object.assign(state, { camera: null, holding: false });
}

export default function NewYear() {
 const y = useMemo(() => ground(TABLE.x, TABLE.z), []);
 const geometry = useMemo(() => ({ table: createTable(), grape: new THREE.IcosahedronGeometry(GRAPE.radius, 1) }), []);
 const materials = useMemo(() => ({ table: lambert(), grape: lambert({ color: "#9bd14f", vertexColors: false }) }), []);
 const spots = useMemo(grapeSpots, []);
 const grapes = useRef(null);
 const run = useRef({ phase: "idle", t: 0, eaten: 0, quarters: 0, camera: null, holding: false, called: false });
 const show = useRef({ start: -1 });

 const place = (eaten) => placeGrapes(grapes.current, spots, eaten);

 useEffect(() => {
  const state = run.current;
  const collider = { x: TABLE.x, z: TABLE.z, r: TABLE.solid };
  twisted.colliders.push(collider);
  placeGrapes(grapes.current, spots, 0);
  if (import.meta.env.DEV) window.__world.newYear = { run: state, table: { ...TABLE, y }, grapes: GRAPES };
  return () => {
   twisted.colliders.splice(twisted.colliders.indexOf(collider), 1);
   release(state);
   midnight.toll = 0;
   Object.values(geometry).forEach((one) => one.dispose());
   Object.values(materials).forEach((one) => one.dispose());
  };
 }, [geometry, materials, spots, y]);

 // Con el panel de eventos se empieza junto a la mesa: desde la nave no da tiempo a llegar a las campanadas
 useEffect(() => {
  if (!isPreview()) return undefined;
  const onArrived = () => {
   const x = TABLE.x + 1.2, z = TABLE.z + 1.4;
   player.position.set(x, ground(x, z), z);
  };
  events.addEventListener("arrived", onArrived);
  return () => events.removeEventListener("arrived", onArrived);
 }, []);

 const free = () => !ui.open && !player.hidden && voyage.phase === "idle";

 // Las campanadas de medianoche suenan aunque nadie esté en la mesa: entonces no hay uvas ni se mueve la cámara
 const start = (joined = true) => {
  const state = run.current;
  Object.assign(state, { phase: "tolling", t: 0, eaten: 0, quarters: 0, holding: joined });
  if (joined) {
   ui.open += 1;
   player.velocity.set(0, 0, 0);
   player.facing = Math.atan2(player.position.x - BELL.x, player.position.z - BELL.z);
   frameTower(state);
  }
  place(0);
  emit("uvas", { phase: "start", eaten: 0 });
 };

 const handlers = useInteractable({
  position: { x: TABLE.x, y, z: TABLE.z },
  radius: 2,
  height: 1.5,
  priority: 2,
  hint: "Tomar las uvas",
  enabled: () => run.current.phase === "idle" && midnight.phase === "idle" && free(),
  action: () => start(),
 });

 useFrame((_, rawDelta) => {
  const dt = Math.min(rawDelta, 0.05);
  const state = run.current;
  if (state.phase === "idle") {
   if (midnight.phase !== "idle" || !isNewYearsEve(now())) return;
   const left = toMidnight();
   if (left <= GRAPES.first) start(free() && Math.hypot(player.position.x - TABLE.x, player.position.z - TABLE.z) < GRAPES.near);
   else if (left <= GRAPES.call && !state.called && free()) {
    state.called = true;
    if (!woody.tips) return;
    say(WOODY_CLOCK.eve, { now: true });
    emit("guide", { to: "torre" });
   }
   return;
  }
  state.t += dt;
  if (state.phase === "tolling") {
   midnight.toll = ease(Math.min(1, state.t / GRAPES.wind));
   if (state.quarters < GRAPES.quarters.length && state.t >= GRAPES.quarters[state.quarters]) {
    playSample("campanada", { gain: 0.32, rate: state.quarters % 2 ? 1.35 : 1.6 });
    state.quarters += 1;
   }
   const due = Math.min(GRAPES.count, Math.floor((state.t - GRAPES.first) / GRAPES.gap) + 1);
   if (due > state.eaten) {
    state.eaten = due;
    playSample("campanada", { gain: 0.6, rate: 1 - due * 0.004 });
    if (state.holding) place(due);
    emit("uvas", { phase: "grape", eaten: due });
   }
   if (state.t >= LAST_STRIKE + GRAPES.cheers) {
    Object.assign(state, { phase: "cheers", t: 0 });
    show.current.start = performance.now();
    emit("uvas", { phase: "cheers", eaten: GRAPES.count, year: nextYear });
    if (state.holding) emit("secret", { id: "doce-uvas" });
    emit("woody-react", { clip: "Woody_TailWag_Happy", sound: "bark" });
   }
  } else if (state.phase === "cheers" && state.t >= GRAPES.show) {
   Object.assign(state, { phase: "back", t: 0 });
   release(state);
   emit("uvas", { phase: "end" });
  } else if (state.phase === "back") {
   midnight.toll = 1 - ease(Math.min(1, state.t / GRAPES.back));
   if (state.t >= GRAPES.back) {
    Object.assign(state, { phase: "idle", t: 0, eaten: 0 });
    midnight.toll = 0;
    place(0);
   }
  }
 });

 return (
  <group name="uvas de Nochevieja">
   <group position={[TABLE.x, y, TABLE.z]}>
    <mesh name="mesa de las uvas" userData={{ rests: 0 }} geometry={geometry.table} material={materials.table} castShadow receiveShadow {...handlers} />
    <instancedMesh ref={grapes} name="uvas" args={[geometry.grape, materials.grape, GRAPES.count]} castShadow />
   </group>
   <Fireworks show={show.current} />
  </group>
 );
}

import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import { isReady, loadExtra, playSample } from "../../../audio/engine";
import { useInteractable } from "../../../experience/interact";
import { addWarmSource } from "../../../experience/lightSources";
import { lambert } from "../../../experience/materials";
import { say } from "../../../experience/speech";
import { emit, player, rig, ui, voyage, woody } from "../../../experience/state";
import { WOODY_CLOCK } from "../../../content/twisted";
import { now, toMidnight } from "../../../game/clock";
import { isNewYearsEve, nextYear } from "../../../game/season";
import { nameplate } from "../../cosmic/canvas";
import twistedSounds from "../soundData.json";
import twisted, { BELL, TOWER_DOOR, ground } from "../layout";
import { ease, midnight } from "../midnightClock";
import { Fireworks } from "./Fireworks";
import { GRAPES, LAST_STRIKE, TABLE } from "./grapes";
import { GRAPE, POSTS, SIGN, createBulbs, createParty } from "./party";

const CAMERA = { height: 7.4, distance: 1.5, lift: 0.55 };
const helper = new THREE.Object3D();
const file = (name) => ({ file: `audio/nochevieja/${name}.mp3` });
const SOUNDS = { cuarto: twistedSounds.cuarto, aplausos: { file: "sounds/cosmic/aplausos.mp3" }, carrillon: file("carrillon"), brindis: file("brindis"), "cohete-noche": file("cohete"), "fuego-1": file("fuego-1"), "fuego-2": file("fuego-2"), "fuego-3": file("fuego-3") };
const BULBS = new THREE.Color("#ffd9a0");

const grapeSpots = () =>
 Array.from({ length: GRAPES.count }, (_, i) => {
  const ring = i < 8 ? GRAPE.ring : GRAPE.ring * 0.45, count = i < 8 ? 8 : 4, k = i < 8 ? i : i - 8;
  const angle = (k / count) * Math.PI * 2 + (i < 8 ? 0 : 0.4);
  return [Math.cos(angle) * ring, GRAPE.top + (i < 8 ? 0 : GRAPE.radius * 1.3), GRAPE.z + Math.sin(angle) * ring];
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
 const geometry = useMemo(() => ({ party: createParty(), bulbs: createBulbs(), grape: new THREE.IcosahedronGeometry(GRAPE.radius, 1) }), []);
 const sign = useMemo(() => nameplate("Las doce uvas", { color: "#fff1c9", glow: "#ffb347", back: "#1c1424", ratio: SIGN.width / SIGN.height }), []);
 const materials = useMemo(() => ({ party: lambert({ side: THREE.DoubleSide }), grape: lambert({ color: "#9bd14f", vertexColors: false }), bulbs: new THREE.MeshBasicMaterial({ toneMapped: false }), sign: new THREE.MeshBasicMaterial({ map: sign.texture, toneMapped: false }) }), [sign]);
 const spots = useMemo(grapeSpots, []);
 const grapes = useRef(null);
 const run = useRef({ phase: "idle", t: 0, eaten: 0, quarters: 0, camera: null, holding: false, called: false });
 const show = useRef({ start: -1 });
 const loaded = useRef(false);

 const place = (eaten) => placeGrapes(grapes.current, spots, eaten);

 useEffect(() => {
  const state = run.current;
  const collider = { x: TABLE.x, z: TABLE.z, r: TABLE.solid };
  twisted.colliders.push(collider);
  placeGrapes(grapes.current, spots, 0);
  const light = addWarmSource({ x: TABLE.x, y: y + 2.5, z: TABLE.z, color: "#ffc98a", power: 0.4, reach: 6, flicker: 0.05 });
  if (import.meta.env.DEV) window.__world.newYear = { run: state, table: { ...TABLE, y }, grapes: GRAPES };
  return () => {
   light();
   sign.texture.dispose();
   twisted.colliders.splice(twisted.colliders.indexOf(collider), 1);
   release(state);
   midnight.toll = 0;
   Object.values(geometry).forEach((one) => one.dispose());
   Object.values(materials).forEach((one) => one.dispose());
  };
 }, [geometry, materials, sign, spots, y]);

 const free = () => !ui.open && !player.hidden && voyage.phase === "idle";

 // Las campanadas de medianoche suenan aunque nadie esté en la mesa: entonces no hay uvas ni se mueve la cámara
 const start = (joined = true) => {
  const state = run.current;
  Object.assign(state, { phase: "tolling", t: 0, eaten: 0, quarters: 0, ball: false, holding: joined });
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

 useFrame(({ clock }, rawDelta) => {
  const dt = Math.min(rawDelta, 0.05);
  const state = run.current;
  materials.bulbs.color.copy(BULBS).multiplyScalar(1.35 + Math.sin(clock.elapsedTime * 3) * 0.2);
  if (!loaded.current && isReady()) {
   loaded.current = true;
   loadExtra(SOUNDS);
  }
  if (state.phase === "idle") {
   if (midnight.phase !== "idle" || !isNewYearsEve(now())) return;
   const left = toMidnight();
   if (left <= GRAPES.first) start(free() && Math.hypot(player.position.x - TABLE.x, player.position.z - TABLE.z) < GRAPES.near);
   else if (left <= GRAPES.call && !state.called && free()) {
    state.called = true;
    if (!woody.tips) return;
    say(WOODY_CLOCK.eve, { now: true });
    emit("guide", { to: "cohete" });
   }
   return;
  }
  state.t += dt;
  if (state.phase === "tolling") {
   midnight.toll = ease(Math.min(1, state.t / GRAPES.wind));
   if (!state.ball && state.t >= GRAPES.ball) {
    state.ball = true;
    playSample("carrillon", { gain: 0.3 });
   }
   if (state.quarters < GRAPES.quarters.length && state.t >= GRAPES.quarters[state.quarters]) {
    playSample("cuarto", { gain: 0.45 });
    state.quarters += 1;
   }
   const due = Math.min(GRAPES.count, Math.floor((state.t - GRAPES.first) / GRAPES.gap) + 1);
   if (due > state.eaten) {
    state.eaten = due;
    playSample("campanada", { gain: 0.6 });
    if (state.holding) place(due);
    emit("uvas", { phase: "grape", eaten: due });
   }
   if (state.t >= LAST_STRIKE + GRAPES.cheers) {
    Object.assign(state, { phase: "cheers", t: 0 });
    show.current.start = performance.now();
    playSample("brindis", { gain: 0.5 });
    playSample("aplausos", { gain: 0.35 });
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
   <group position={[TABLE.x, y, TABLE.z]} rotation-y={TABLE.turn}>
    <mesh name="mesa de las uvas" userData={{ rests: 0 }} geometry={geometry.party} material={materials.party} castShadow receiveShadow {...handlers} />
    <mesh name="guirnalda de las uvas" geometry={geometry.bulbs} material={materials.bulbs} />
    <mesh name="rótulo de las uvas" material={materials.sign} position={[0, SIGN.y, POSTS.back]}>
     <planeGeometry args={[SIGN.width, SIGN.height]} />
    </mesh>
    <instancedMesh ref={grapes} name="uvas" args={[geometry.grape, materials.grape, GRAPES.count]} castShadow />
   </group>
   <Fireworks show={show.current} />
  </group>
 );
}

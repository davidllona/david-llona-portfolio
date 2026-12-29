import { Suspense, lazy, useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { useGLTF } from "@react-three/drei";
import { useFrame } from "@react-three/fiber";
import { nextHint } from "../achievements/hints";
import { GUIDE, WELCOME, ZONE_LINES } from "../content/woody";
import { useInteractable } from "../experience/interact";
import { hasSaid, isSpeaking, say } from "../experience/speech";
import { WOODY_LEAD, emit, events, game, player, rig, woody } from "../experience/state";
import { season } from "../game/season";
import { world } from "../worlds";
import clipData from "./data/woody_clips.json";
import { createBrain, startGuide, startPet, stopGuide, updateBrain } from "./WoodyBrain";
import { WOODY_LAYERS, WOODY_LAYER_BONES, WOODY_PALETTE, WOODY_SCALE } from "./looks";
import { useRiggedModel } from "./useRiggedModel";
import { createFace, updateFace } from "./woodyFace";
import { wrapAngle } from "../kit/math.js";

const URL = "/models/characters/woody.glb";
const SCALE = WOODY_SCALE;
const CLIP_SPEED = { walk: 0.56 * SCALE, trot: 1.42 * SCALE, run: 3.5 * SCALE };
const GAIT_CLIP = { walk: "Woody_Walk", trot: "Woody_Trot", run: "Woody_Run" };
const TROT_FROM = 1.25, RUN_FROM = 4.5, HOLD = 0.35;

// Sin ladeos de cabeza: giran 143°/s y, sueltos al azar, parecen tirones
const IDLE_GESTURES = ["Woody_SniffGround", "Woody_TailWag_Slow", "Woody_SniffObject"];
const GESTURE = { fade: 0.6, speed: 0.75, every: 7, spread: 6 };

const UP = new THREE.Vector3(0, 1, 0);
const point = new THREE.Vector3();
const parentTurn = new THREE.Quaternion();
const turnBy = new THREE.Quaternion();
const petAt = new THREE.Vector3();

const SHOW_COLLIDERS = import.meta.env.DEV && new URLSearchParams(window.location.search).get("debug") === "colisiones";
const CollisionDebug = SHOW_COLLIDERS ? lazy(() => import("../dev/CollisionDebug").then((module) => ({ default: module.CollisionDebug }))) : null;
const Costume = season?.costume ? lazy(season.costume) : null;
const TIPS = ["SOCKET_mouth", "SOCKET_head_top", "head", "ear2L", "ear2R", "frontpawL", "frontpawR", "hockL", "hockR", "hindpawL", "hindpawR", "tail2", "tail3", "tail4", "tail5"];
const tipAt = new THREE.Vector3();
const LOOK = { aside: 1.1, settle: 0.32, behind: 1.9, rejoin: 1.5, near: 0.8, far: 14, fast: 4.5 };

// Amortiguación crítica exacta: da el mismo recorrido a 30 que a 120 fps y no se pasa de largo con un tirón
function damp(gaze, target, time, dt) {
 const omega = 2 / time, x = omega * dt, fall = 1 / (1 + x + 0.48 * x * x + 0.235 * x * x * x);
 const change = gaze.value - target, push = (gaze.speed + omega * change) * dt;
 gaze.speed = (gaze.speed - omega * push) * fall;
 gaze.value = target + (change + push) * fall;
}

function gazeTarget(memo, woody, brain, player, bodyTurn) {
 const attending = ((memo.speaking || woody.post) && !brain.moving) || brain.mode === "pet" || (brain.mode === "guide" && brain.waiting);
 let watched = woody.post?.look ?? player.position;
 if (watched !== player.position && memo.seenSpeed > LOOK.fast) watched = player.position;
 const dx = watched.x - woody.position.x, dz = watched.z - woody.position.z, away = Math.hypot(dx, dz);
 if (!attending || away < LOOK.near || away > LOOK.far) return 0;
 const toward = wrapAngle(Math.atan2(-dx, -dz) - bodyTurn);
 memo.behind = Math.abs(toward) > (memo.behind ? LOOK.rejoin : LOOK.behind);
 return memo.behind ? 0 : Math.max(-LOOK.aside, Math.min(LOOK.aside, toward));
}

export function Woody({ active }) {
 const group = useRef(null);
 const brain = useMemo(createBrain, []);
 const face = useMemo(createFace, []);
 const idle = useRef({ timer: 0, next: 1 });
 const state = useRef({ gait: "walk", attend: 0, zoneTimer: 0, hop: 0, hopSpeed: 0, gaze: { value: 0, speed: 0 }, behind: false, speaking: false, seen: null, seenSpeed: 0, react: null });
 const { scene, controller } = useRiggedModel(URL, {
  palette: WOODY_PALETTE,
  aliases: clipData.aliases,
  layers: WOODY_LAYERS,
  layerBones: WOODY_LAYER_BONES,
  onEvent: (name) => emit("anim", { who: "woody", name }),
 });
 const bones = useMemo(() => ({ neck: scene.getObjectByName("neck"), head: scene.getObjectByName("head"), clean: [new THREE.Quaternion(), new THREE.Quaternion()], headTop: scene.getObjectByName("SOCKET_head_top"), back: scene.getObjectByName("SOCKET_back"), tips: TIPS.map((name) => scene.getObjectByName(name)) }), [scene]);

 useEffect(() => {
  const place = () => {
   woody.position.set(player.position.x + 1.6, 0, player.position.z + 0.6);
   woody.position.y = world.height(woody.position.x, woody.position.z);
   Object.assign(brain, createBrain());
  };
  place();
  controller.play("Woody_Idle_Breathe", { fade: 0 });
  events.addEventListener("world", place);
  if (import.meta.env.DEV) Object.assign(window.__world, { woodyBrain: brain, woodyBody: group.current, woodyClip: () => controller.name, woodyFace: face, woodyLayer: (group) => controller.overlaid(group), woodyRate: () => controller.current?.action.timeScale ?? 0 });
  return () => events.removeEventListener("world", place);
 }, [brain, controller]);

 useEffect(() => {
  const onArrived = () => {
   if (say(WELCOME, { once: "bienvenida", tip: true })) controller.play("Woody_Greet", { loop: false, fade: 0.2, hold: false });
  };
  events.addEventListener("arrived", onArrived);
  return () => events.removeEventListener("arrived", onArrived);
 }, [controller]);

 useEffect(() => {
  const onCheer = () => {
   brain.posture = "stand";
   controller.play("Woody_CelebrateGoal", { loop: false, fade: 0.15, hold: false });
   emit("sound", { id: "bark", x: woody.position.x, z: woody.position.z });
  };
  const onReact = (event) => (state.current.react = event.detail);
  events.addEventListener("woody-cheer", onCheer);
  events.addEventListener("woody-react", onReact);
  return () => {
   events.removeEventListener("woody-cheer", onCheer);
   events.removeEventListener("woody-react", onReact);
  };
 }, [brain, controller]);

 useEffect(() => {
  const onGuide = (event) => {
   const to = event.detail?.to;
   if (!to) {
    const wasGuiding = brain.mode === "guide";
    stopGuide(brain);
    woody.guideTo = null;
    if (wasGuiding) say(GUIDE.stop, { now: true });
    emit("woody");
    return;
   }
   if (startGuide(brain, world, woody, to)) {
    woody.guideTo = to;
    brain.posture = "stand";
    controller.play("Woody_BarkSoft", { loop: false, fade: 0.1 });
    say(GUIDE.start, { now: true });
    emit("woody");
   }
  };
  events.addEventListener("guide", onGuide);
  return () => events.removeEventListener("guide", onGuide);
 }, [brain, controller]);

 const petted = () => {
  emit("pet");
  say(nextHint(world.id), { now: true });
 };

 const pet = () => {
  if (player.gesture || brain.mode === "pet") return;
  if (brain.posture !== "stand" && !brain.moving) {
   const spot = petSpot();
   const toX = spot.x - player.position.x, toZ = spot.z - player.position.z;
   if (Math.hypot(toX, toZ) < 1.0) {
    player.facing = Math.atan2(-toX, -toZ);
    player.act?.("Astro_PetWoody", { fade: 0.15 });
    petted();
    return;
   }
  }
  const dx = woody.position.x - player.position.x;
  const dz = woody.position.z - player.position.z;
  const length = Math.hypot(dx, dz) || 1;
  player.facing = Math.atan2(-dx, -dz);
  const near = world.woodyPetBack ? 0.72 : 0.95;
  startPet(brain, { x: player.position.x + (dx / length) * near, z: player.position.z + (dz / length) * near });
  brain.posture = "stand";
  player.gesture = true;
 };

 const click = useInteractable({
  position: () => woody.position,
  radius: 2.1,
  height: 1.3,
  priority: -1,
  shy: 4,
  hint: "Acariciar a Woody",
  enabled: () => !player.hidden && !woody.pin && brain.mode !== "pet" && !player.gesture && !isSpeaking(),
  action: pet,
 });

 const petSpot = () => {
  if (brain.posture === "lie") return bones.back.getWorldPosition(petAt).setY(petAt.y - 0.05);
  if (!world.woodyPetBack) return bones.headTop.getWorldPosition(petAt);
  // Sentado, los mechones del lomo quedan por encima del hueso
  return bones.back.getWorldPosition(petAt).setY(petAt.y + (brain.posture === "sit" ? 0.055 : 0));
 };
 useEffect(() => {
  woody.petAt = petSpot;
  return () => (woody.petAt = null);
 }, [brain, bones]); // eslint-disable-line react-hooks/exhaustive-deps -- (petSpot solo lee brain y bones)

 const leadOut = (delta) => {
  woody.leadOut = Math.max(0, woody.leadOut - delta);
  const t = 1 - woody.leadOut / WOODY_LEAD;
  const ax = -Math.sin(player.facing), az = -Math.cos(player.facing);
  const x = player.position.x + ax * (t * 2.2 - 0.6), z = player.position.z + az * (t * 2.2 - 0.6);
  woody.position.set(x, world.height(x, z) + Math.abs(Math.sin(t * Math.PI * 3)) * 0.45, z);
  woody.facing = player.facing;
  group.current.visible = true;
  if (woody.leadOut === 0) brain.hidden = false;
 };
 useFrame(({ camera }, rawDelta) => {
  const delta = Math.min(rawDelta, 0.05);
  const memo = state.current;
  const speaking = isSpeaking();
  const idling = IDLE_GESTURES.includes(controller.name);
  const busy = controller.busy && !idling;
  const visible = (x, z) => {
   point.set(x, world.height(x, z) + 0.5, z).project(camera);
   return point.z < 1 && Math.abs(point.x) < 1.08 && Math.abs(point.y) < 1.08;
  };
  // Sentado en un sitio fijo (el coche del autocine): ni cerebro ni mirada, solo su pose
  const pin = woody.pin;
  if (pin) {
   woody.position.set(pin.x, pin.y, pin.z);
   woody.facing = pin.facing;
   group.current.visible = true;
   controller.play(pin.clip ?? "Woody_SitIdle", { fade: 0.25, loop: pin.loop ?? true });
   updateFace(face, delta, { controller, speed: 0 });
   controller.update(delta);
   group.current.position.copy(woody.position);
   group.current.rotation.set(0, pin.facing, 0);
   return;
  }
  // Gancho de pruebas, fuera del build: Woody se queda de pie donde lo dejan, sin ir a olfatear, para poder medir su tarjeta
  if (import.meta.env.DEV && window.__world.woodyStill) {
   const { clip = "Woody_Idle_Breathe", at } = window.__world.woodyStill;
   controller.play(clip, { fade: at === undefined ? 0.2 : 0.01, speed: at === undefined ? 1 : 0 });
   if (at !== undefined) controller.current.action.time = at * controller.current.action.getClip().duration;
   else updateFace(face, delta, { controller, speed: 0 });
   controller.update(delta);
   group.current.position.copy(woody.position);
   group.current.rotation.set(0, woody.facing, 0);
   return;
  }
  const out = updateBrain(brain, active ? delta : 0, { world, player, woody, busy, attend: speaking, visible, eye: camera.position });
  group.current.visible = !brain.hidden;
  if (woody.leadOut > 0) leadOut(delta);

  if (out.petReady) {
   woody.facing = Math.atan2(-(player.position.x - woody.position.x), -(player.position.z - woody.position.z));
   if (world.woodyPetBack) woody.facing += Math.PI / 2;
   controller.play("Woody_PetReact", { loop: false, fade: 0.15 });
   player.act?.("Astro_PetWoody", { fade: 0.15 });
   petted();
  }
  if (out.arrived) {
   woody.guideTo = null;
   controller.play("Woody_AlertSecret", { loop: false, fade: 0.2, hold: false });
   say(GUIDE.arrive[out.arrived.id] ?? "Ya estamos.", { now: true });
   emit("woody");
  }
  if (out.waited) say(GUIDE.waiting);

  memo.zoneTimer -= delta;
  if (memo.zoneTimer <= 0 && active && rig.intro === 0 && !player.hidden && !game.minigame && !speaking && brain.mode !== "guide") {
   memo.zoneTimer = 0.3;
   const { x, z } = player.position;
   const zone = world.zones?.find((one) => Math.hypot(x - one.x, z - one.z) < one.r && ZONE_LINES[one.id] && !hasSaid(`zona:${one.id}`));
   if (zone) say(ZONE_LINES[zone.id], { once: `zona:${zone.id}`, tip: true });
  }

  if (woody.leadOut > 0) controller.play("Woody_Trot", { fade: 0.15 });
  else if (!controller.busy || (idling && (brain.moving || brain.wantsUp))) {
   const speed = Math.min(brain.speed, brain.pace.speed * 1.15);
   if (brain.wantsUp) {
    const from = brain.posture;
    brain.posture = "stand";
    brain.rest = 0;
    controller.play(from === "lie" ? "Woody_WakeUp" : "Woody_StandUp", { loop: false, fade: 0.2, speed: from === "lie" ? 1.9 : 1.5 });
   } else if (brain.posture === "sit") {
    if (brain.wantsLie && !woody.post?.sit && (!world.woodyStaysUp || woody.post?.lie)) {
     brain.posture = "lie";
     controller.play("Woody_LieDown", { loop: false, fade: 0.25 });
    } else controller.play("Woody_SitIdle", { fade: 0.25 });
   } else if (brain.posture === "lie") {
    controller.play("Woody_Sleep", { fade: 0.4 });
   } else if (speed > 0.3) {
    idle.current.timer = 0;
    idle.current.next = 0.8 + Math.random() * 0.5;
    const hold = (limit, above) => limit + (above ? -HOLD : HOLD);
    const gait = speed > hold(RUN_FROM, memo.gait === "run") ? "run" : speed > hold(TROT_FROM, memo.gait !== "walk") ? "trot" : "walk";
    memo.gait = gait;
    controller.play(GAIT_CLIP[gait], { fade: 0.18, speed: Math.min(Math.max(speed / CLIP_SPEED[gait], 0.55), 2.6) });
   } else if (memo.react && brain.posture === "stand") {
    if (memo.react.sound) emit("sound", { id: memo.react.sound, x: woody.position.x, z: woody.position.z });
    controller.play(memo.react.clip, { loop: false, fade: 0.2, hold: false });
    memo.react = null;
   } else if (woody.wag && brain.posture === "stand" && brain.mode === "follow") {
    controller.play("Woody_TailWag_Happy", { fade: 0.3 });
   } else if (brain.mode === "guide" && brain.waiting) {
    // La espera del clip gira la cabeza a la vez que la mirada; mueve la cola y la mirada hace el resto
    controller.play("Woody_TailWag_Happy", { fade: 0.35 });
   } else if (brain.wantsSit) {
    brain.posture = "sit";
    controller.play("Woody_SitDown", { loop: false, fade: 0.2 });
   } else {
    const pause = idle.current;
    pause.timer += delta;
    if (pause.timer > pause.next && !speaking && !woody.post) {
     pause.timer = 0;
     pause.next = GESTURE.every + Math.random() * GESTURE.spread;
     controller.play(IDLE_GESTURES[Math.floor(Math.random() * IDLE_GESTURES.length)], { loop: false, fade: GESTURE.fade, speed: GESTURE.speed, hold: false });
    } else controller.play("Woody_Idle_Breathe", { fade: 0.3 });
   }
  }
  updateFace(face, delta, { controller, speed: brain.pace.speed });
  // three solo reescribe un hueso si el clip cambia su valor: sin esto, con la cabeza quieta en el clip, la mirada se suma fotograma a fotograma
  if (memo.gazed) [bones.neck, bones.head].forEach((bone, i) => bone.quaternion.copy(bones.clean[i]));
  controller.update(delta);
  [bones.neck, bones.head].forEach((bone, i) => bones.clean[i].copy(bone.quaternion));

  group.current.position.copy(woody.position);
  if (world.gravity) {
   const near = Math.hypot(player.position.x - woody.position.x, player.position.z - woody.position.z) < 7;
   if (memo.hop === 0 && memo.hopSpeed === 0 && !player.grounded && !player.hidden && player.velocity.y > 3 && near && brain.posture === "stand") memo.hopSpeed = 4.6;
   if (memo.hop > 0 || memo.hopSpeed > 0) {
    memo.hopSpeed -= 15 * world.gravity * delta;
    memo.hop = Math.max(0, memo.hop + memo.hopSpeed * delta);
    if (memo.hop === 0) memo.hopSpeed = 0;
   }
   group.current.position.y += memo.hop;
   if (import.meta.env.DEV) window.__world.woodyHop = memo.hop;
  } else memo.hop = memo.hopSpeed = 0;
  let turn = woody.facing - group.current.rotation.y;
  turn = Math.atan2(Math.sin(turn), Math.cos(turn));
  group.current.rotation.y += turn * Math.min(1, delta * 10);
  group.current.rotation.x = brain.posture === "stand" ? brain.pitch : brain.pitch * 0.5;

  const watched = woody.post?.look ?? player.position;
  if (delta > 0) {
   const moved = memo.seen ? Math.hypot(watched.x - memo.seen.x, watched.z - memo.seen.z) / delta : 0;
   memo.seenSpeed += (moved - memo.seenSpeed) * (1 - Math.exp(-delta * 10));
   memo.seen = { x: watched.x, z: watched.z };
  }
  memo.speaking = speaking;
  damp(memo.gaze, gazeTarget(memo, woody, brain, player, group.current.rotation.y), LOOK.settle, delta);
  memo.gazed = Math.abs(memo.gaze.value) > 1e-4;
  if (memo.gazed) {
   const aside = memo.gaze.value * 0.5;
   if (import.meta.env.DEV) window.__world.woodyLook = aside;
   for (const bone of [bones.neck, bones.head]) {
    bone.parent.getWorldQuaternion(parentTurn);
    turnBy.setFromAxisAngle(UP, aside);
    bone.quaternion.premultiply(parentTurn.clone().invert().multiply(turnBy).multiply(parentTurn));
   }
  }
  // Al final, con la cabeza ya girada: son los puntos que el cerebro aparta de los obstáculos
  group.current.updateMatrixWorld(true);
  bones.tips.forEach((bone, i) => {
   bone.getWorldPosition(tipAt);
   const offset = (brain.tips[i] ??= { x: 0, z: 0 });
   offset.x = tipAt.x - woody.position.x;
   offset.z = tipAt.z - woody.position.z;
  });
  brain.bodyTurn = group.current.rotation.y;
 });

 const Wears = world.woodyWears;
 return (
  <>
   <group ref={group} rotation-order="YXZ" {...click}>
    <primitive object={scene} scale={SCALE} rotation-y={Math.PI} />
    <mesh position-y={0.6}>
     <cylinderGeometry args={[0.75, 0.75, 1.3, 8]} />
     <meshBasicMaterial transparent opacity={0} depthWrite={false} />
    </mesh>
   </group>
   {SHOW_COLLIDERS && (
    <Suspense fallback={null}>
     <CollisionDebug brain={brain} />
    </Suspense>
   )}
   {Costume && (
    <Suspense fallback={null}>
     <Costume body={scene} />
    </Suspense>
   )}
   {Wears && <Wears neck={bones.neck} head={bones.head} />}
  </>
 );
}

useGLTF.preload(URL);

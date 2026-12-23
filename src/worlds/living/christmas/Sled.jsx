import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { useGLTF } from "@react-three/drei";
import { useFrame } from "@react-three/fiber";
import { playSample } from "../../../audio/engine";
import { dust } from "../../../experience/effects/pools";
import { setSeeThroughNear } from "../../../experience/environment/seeThrough";
import { useInteractable } from "../../../experience/interact";
import { lambert } from "../../../experience/materials";
import { emit, input, player, rig } from "../../../experience/state";
import { living } from "../layout";
import { SPAN, terrainTextures } from "../terrainData";
import { HALF_WIDTH, LENGTH, SLED_HALF, START, BOUNDS, createTrackGeometry, onTrack, trackAt } from "./track";

const URL = "/models/living/navidad/trineo.glb";
const SLED = { size: 1.75, turn: Math.PI / 2, seat: 0.22, parked: 1.1 };
const RIDE = { push: 1.8, gravity: 9.8, friction: 0.15, drag: 0.025, least: 2.5, most: 8.5, stop: 2.4, creep: 0.2, steer: 7, grip: 2.6, bounce: 0.45, knock: 0.8, hit: 1.2 };
const CAMERA = { distance: 1.15, lift: 1.2, tilt: 0.25, ahead: 1.6, clear: 7 };
const FADE = { wait: 1.4, out: 0.7, back: 0.8 };
const SLIDE = { gap: 0.62, quick: 0.045, gain: 0.22, loud: 0.05 };

const STEER_HELP = { keys: "A y D o las flechas para girar · arrímate al caballón sin cruzarte para no frenarte", touch: "Mueve el mando a los lados para girar" };

const headingYaw = (at) => Math.atan2(at.dx, at.dz);
const behindYaw = (at) => Math.atan2(-at.dx, -at.dz);

// La hierba sale de la textura del terreno: dentro de la pista se deja a cero para que no atraviese la nieve pisada
function mowTrack() {
 const { data } = terrainTextures();
 const { width, height, data: pixels } = data.image;
 const texel = (value, size) => Math.round((value / SPAN + 0.5) * size);
 for (let row = texel(BOUNDS.z0, height); row <= texel(BOUNDS.z1, height); row++) {
  for (let column = texel(BOUNDS.x0, width); column <= texel(BOUNDS.x1, width); column++) {
   const x = ((column + 0.5) / width - 0.5) * SPAN, z = ((row + 0.5) / height - 0.5) * SPAN;
   if (onTrack(x, z)) pixels[(row * width + column) * 4] = 0;
  }
 }
 data.needsUpdate = true;
}

function releaseCamera(state, focus) {
 if (state.camera && rig.focus === focus) Object.assign(rig, state.camera);
 state.camera = null;
 setSeeThroughNear(0);
}

function knockBank(state) {
 state.side = -state.side * RIDE.bounce;
 state.speed = Math.max(RIDE.least, state.speed * RIDE.knock);
 const wall = trackAt(state.along, Math.sign(state.offset) * HALF_WIDTH);
 dust(wall.x, wall.y + 0.2, wall.z, { count: 7, speed: 1.6, size: 0.3, duration: 0.7 });
 rig.shake = Math.max(rig.shake, 0.18);
 playSample("deslizamiento", { gain: 0.55, rate: 0.7 });
}

function sledGeometry(scene) {
 let source = null;
 scene.traverse((node) => node.isMesh && (source = node.geometry));
 const geometry = new THREE.BufferGeometry();
 const { position, color } = source.attributes;
 geometry.setAttribute("position", position);
 geometry.setAttribute("color", new THREE.BufferAttribute(Float32Array.from({ length: color.count * 3 }, (_, i) => color.getComponent(Math.floor(i / 3), i % 3)), 3));
 geometry.setIndex(source.index);
 return geometry;
}

export function SledRun() {
 const { scene } = useGLTF(URL);
 const geometry = useMemo(() => sledGeometry(scene), [scene]);
 const track = useMemo(createTrackGeometry, []);
 const materials = useMemo(() => ({ sled: lambert({ transparent: true }), track: lambert({ side: THREE.DoubleSide, userData: { snow: 0 } }) }), []);
 const parked = useMemo(() => trackAt(SLED.parked), []);
 const collider = useMemo(() => ({ x: parked.x, z: parked.z, r: 0.8, active: true }), [parked]);
 const sled = useRef(null);
 const ride = useRef({ phase: "parked", along: SLED.parked, offset: 0, speed: 0, side: 0, t: 0, slide: 0, camera: null });
 const focus = useMemo(() => new THREE.Vector3(), []);

 useEffect(() => {
  const state = ride.current;
  living.colliders.push(collider);
  mowTrack();
  if (import.meta.env.DEV) window.__world.sled = { ride: state, length: LENGTH, start: START, parked };
  return () => {
   living.colliders.splice(living.colliders.indexOf(collider), 1);
   if (state.phase === "riding") Object.assign(player, { frozen: false, seated: false });
   releaseCamera(state, focus);
   geometry.dispose();
   track.dispose();
   Object.values(materials).forEach((one) => one.dispose());
  };
 }, [collider, focus, geometry, track, materials, parked]);

 const board = () => {
  const state = ride.current;
  Object.assign(state, { phase: "riding", along: SLED.parked, offset: 0, speed: RIDE.push, side: 0, t: 0, slide: 0.4, camera: { focus: rig.focus, distance: rig.distance, tilt: rig.tilt, yaw: rig.yaw, lift: rig.lift } });
  Object.assign(player, { frozen: true, seated: true });
  player.velocity.set(0, 0, 0);
  collider.active = false;
  Object.assign(rig, { focus, distance: CAMERA.distance, tilt: CAMERA.tilt, yaw: behindYaw(parked), lift: CAMERA.lift });
  // La cámara va por detrás y por encima de la ladera: las copas que le pasan cerca se desvanecen
  setSeeThroughNear(CAMERA.clear);
  playSample("deslizamiento", { gain: 0.45, rate: 0.85 });
 };
 const arrive = (at) => {
  const state = ride.current;
  Object.assign(state, { phase: "arrived", t: 0 });
  releaseCamera(state, focus);
  emit("secret", { id: "cuesta-abajo" });
  const step = { x: at.x + at.dz * 1.1, z: at.z - at.dx * 1.1 };
  (player.act?.("Astro_StandFromSit", { fade: 0.15 }) ?? Promise.resolve()).then(() => {
   Object.assign(player, { frozen: false, seated: false, auto: step });
  });
 };

 useInteractable({
  position: parked,
  radius: 2.6,
  height: 1.7,
  priority: 1,
  hint: "Bajar en trineo",
  enabled: () => ride.current.phase === "parked" && player.grounded && !player.hidden && !player.seated,
  action: board,
 });

 // Mientras baja se queda con la acción, para que E no active nada de lo que pasa al lado de la pista
 useInteractable({
  position: () => player.position,
  radius: 1,
  priority: 10,
  hint: null,
  help: STEER_HELP,
  enabled: () => ride.current.phase === "riding",
  action: () => {},
 });

 // Va antes que el jugador y la cámara: si no, el astronauta se coloca con la posición del fotograma anterior y tiembla sobre el trineo
 useFrame((_, rawDelta) => {
  const dt = Math.min(rawDelta, 0.05);
  const state = ride.current;
  state.t += dt;
  if (state.phase === "riding") {
   input.jumpQueued = false;
   const here = trackAt(state.along), ahead = trackAt(state.along + 0.8);
   state.speed += (RIDE.gravity * ((here.y - ahead.y) / 0.8) - RIDE.friction - RIDE.drag * state.speed * state.speed) * dt;
   // Al final frena con deceleración constante hasta casi pararse, en vez de clavarse de golpe en la meta
   const left = Math.max(0, LENGTH - 0.25 - state.along);
   state.speed = Math.min(THREE.MathUtils.clamp(state.speed, RIDE.least, RIDE.most), RIDE.creep + Math.sqrt(2 * RIDE.stop * left));
   const steer = THREE.MathUtils.clamp(Number(input.keys.right) - Number(input.keys.left) + input.stick.x, -1, 1);
   state.side = (state.side + steer * RIDE.steer * dt) * Math.exp(-RIDE.grip * dt);
   state.offset += state.side * dt;
   const room = HALF_WIDTH - SLED_HALF;
   if (Math.abs(state.offset) > room) {
    state.offset = Math.sign(state.offset) * room;
    // Solo rebota si llega cruzando la pista; si se sigue girando contra el caballón, se desliza pegado a él sin frenazos
    if (Math.abs(state.side) < RIDE.hit) state.side = 0;
    else knockBank(state);
   }
   state.along += state.speed * dt;
   state.slide -= dt;
   if (state.slide < 0) {
    state.slide = SLIDE.gap - state.speed * SLIDE.quick;
    playSample("deslizamiento", { gain: SLIDE.gain + state.speed * SLIDE.loud, rate: 0.9 + Math.random() * 0.25 });
   }
   if (state.along >= LENGTH - 0.25) arrive(trackAt(state.along, state.offset));
  } else if (state.phase === "arrived" && state.t > FADE.wait + FADE.out) {
   Object.assign(state, { phase: "returning", t: 0, along: SLED.parked, offset: 0, speed: 0, side: 0 });
  } else if (state.phase === "returning" && state.t > FADE.back) {
   state.phase = "parked";
   collider.active = true;
  }

  const at = trackAt(state.along, state.offset);
  const nose = trackAt(state.along + 0.6, state.offset);
  const group = sled.current;
  group.position.set(at.x, at.y, at.z);
  // El largo del trineo va en su eje x: la pendiente lo cabecea alrededor de z
  group.rotation.set(0, headingYaw(at) + SLED.turn - state.side * 0.06, Math.atan2(at.y - nose.y, 0.6), "YXZ");
  materials.sled.opacity = state.phase === "arrived" ? 1 - THREE.MathUtils.clamp((state.t - FADE.wait) / FADE.out, 0, 1) : state.phase === "returning" ? Math.min(1, state.t / FADE.back) : 1;
  group.visible = materials.sled.opacity > 0.01;

  if (state.phase !== "riding") return;
  player.position.set(at.x, at.y + SLED.seat, at.z);
  player.facing = behindYaw(at);
  focus.set(at.x + at.dx * CAMERA.ahead, at.y + 0.4, at.z + at.dz * CAMERA.ahead);
  rig.yaw = behindYaw(at);
  if (Math.random() < dt * state.speed * 3) dust(at.x - at.dx * 0.8, at.y + 0.05, at.z - at.dz * 0.8, { count: 1, speed: 0.8, size: 0.22, duration: 0.6 });
  if (import.meta.env.DEV) Object.assign(window.__world.sled, { at });
 }, -1);

 return (
  <group name="pista de trineo">
   <mesh name="pista nevada" geometry={track} material={materials.track} receiveShadow />
   <group ref={sled} name="trineo">
    <mesh geometry={geometry} material={materials.sled} scale={SLED.size} castShadow receiveShadow />
   </group>
  </group>
 );
}

useGLTF.preload(URL);

import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import tracks from "virtual:gramola";
import { season, seasonMusic } from "../../../game/season";
import { hushAmbience, isReady, loadExtra, startExtraLoop, stopExtraLoop } from "../../../audio/engine";
import { setSeeThroughNear } from "../../../experience/environment/seeThrough";
import { useInteractable } from "../../../experience/interact";
import { dropSeat, isSeated, leaveSeat, standClear, takeSeat } from "../../../experience/seatCamera";
import { emit, input, player, rig, view, woody } from "../../../experience/state";
import { restoreTheme, setTheme, theme } from "../../../experience/theme";
import { lambert } from "../../../experience/materials";
import { Glow } from "../buildings/Glow";
import { createModelMaterial, preloadModel, useModel } from "../buildings/useModel";
import { blob, merge, piece } from "../../../kit/geometry";
import { STONE, WOOD } from "../../../kit/palette";
import { PLATEAU, TREEHOUSE } from "../layout";

const TREEHOUSE_SIZE = 8.2;
preloadModel("casa-arbol");

const BENCH = { x: 3.5, z: 0.9, turn: Math.PI - 0.28 };
const AHEAD = { x: -Math.sin(BENCH.turn), z: -Math.cos(BENCH.turn) };
const RIGHT = { x: -AHEAD.z, z: AHEAD.x };
const besideBench = (ahead, right) => ({ x: BENCH.x + AHEAD.x * ahead + RIGHT.x * right, z: BENCH.z + AHEAD.z * ahead + RIGHT.z * right });
// De tres cuartos, desde delante y del lado de la gramola: el astronauta de frente y Woody de perfil
const VIEW = { ahead: 0.6, height: 0.8, distance: 0.6, lift: 0.5, yaw: Math.atan2(AHEAD.x * 0.64 - RIGHT.x * 0.77, AHEAD.z * 0.64 - RIGHT.z * 0.77), clear: 1.6 };
const JUKEBOX = { ...besideBench(-0.05, -1.4), turn: VIEW.yaw - 0.35 };
const MUSIC = { volume: 0.32, fade: 1.2, hush: 0.25, reach: 11 };
const SIESTA = { after: 25, pull: 6, distance: 1.55, lift: 1.05 };
const WAKE = { delay: 2.2, speed: 0.55 };
const SNORE = { letters: 3, every: 1.1, rise: 1.2 };
const STARS = { every: [1.4, 3], lasts: 0.9, far: 80 };
const SEAT = { ahead: 0.1, lift: 0.2, woody: [1.6, 0.75] };
const STUMP = { x: 2.2, z: 1.9 };
const BED = { x: -3.7, z: -0.1, r: 1.25 };
const LOGS = { x: -1.7, z: 0.5, turn: 0.5 };
const LANTERN_ON_STUMP = [STUMP.x, 0.78, STUMP.z];
const focusPoint = new THREE.Vector3();
// La escalera sube a la plataforma: desde ahí se mira la isla entera con una cámara propia, a la altura de los ojos
const LADDER = { x: 0.97, foot: 1.5, top: 0.25, deck: 3.58, time: 0.9, reach: 1.7, dog: [0.95, 0.55] };
const LOOKOUT = { eye: [0.97, 5.55, 0.55], target: { x: 0, y: 0, z: 2 }, corners: [{ x: -24.5, y: 0, z: -1.6 }, { x: 22, y: 0, z: 2 }, { x: 0, y: 16, z: 30 }], low: 34, hint: { ahead: 5, low: 0.3 }, ground: 22 };
const ahead = new THREE.Vector3();

function releaseBenchCamera(state) {
 const camera = state.camera;
 if (camera && rig.focus === camera.focus) Object.assign(rig, camera.previous);
 state.camera = null;
 setSeeThroughNear(0);
}

const playlist = tracks.filter((file) => !seasonMusic.some((song) => file.endsWith(`/${song}`)) || season?.music.some((song) => file.endsWith(`/${song}`)));
const jukebox = { next: 0, playing: null, byHand: false };

function playJukebox() {
 if (!playlist.length || !isReady()) return;
 const file = playlist[jukebox.next % playlist.length];
 jukebox.next += 1;
 const name = `gramola:${file}`;
 jukebox.playing = name;
 hushAmbience(MUSIC.hush);
 loadExtra({ [name]: { file } }).then(() => jukebox.playing === name && startExtraLoop(name, MUSIC.volume, MUSIC.fade));
}

function stopJukebox() {
 if (!jukebox.playing) return;
 stopExtraLoop(jukebox.playing, MUSIC.fade);
 jukebox.playing = null;
 jukebox.byHand = false;
 hushAmbience(1);
}

function createJukebox() {
 const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
 const RED = ["#7d2a20", "#a8402c"];
 return [
  piece(box(0.72, 0.9, 0.46), { bottom: RED[0], top: RED[1], vary: 0.08, position: [0, 0.5, 0] }),
  piece(new THREE.CylinderGeometry(0.36, 0.36, 0.46, 10, 1, false, 0, Math.PI).rotateZ(Math.PI / 2).rotateY(Math.PI / 2), { bottom: RED[0], top: RED[1], vary: 0.08, position: [0, 0.95, 0] }),
  piece(box(0.8, 0.08, 0.52), { color: WOOD.dark, position: [0, 0.04, 0] }),
  piece(box(0.5, 0.3, 0.03), { color: "#2a2622", position: [0, 0.32, 0.235] }),
  ...[0.24, 0.32, 0.4].map((y) => piece(box(0.46, 0.02, 0.035), { color: "#c9a25a", position: [0, y, 0.24] })),
  piece(box(0.5, 0.26, 0.03), { color: "#e9dcc0", position: [0, 0.72, 0.235] }),
  piece(new THREE.CylinderGeometry(0.09, 0.09, 0.02, 10).rotateX(Math.PI / 2), { color: "#1f1c1a", position: [0, 0.72, 0.255] }),
  ...[-1, 1].map((side) => piece(box(0.05, 0.05, 0.05), { color: "#c9a25a", position: [side * 0.2, 0.52, 0.245] })),
 ];
}

function createCorner() {
 const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
 const parts = [];
 const placed = (list, at) => {
  const helper = new THREE.Object3D();
  helper.position.set(at.x, 0, at.z);
  helper.rotation.y = at.turn ?? 0;
  helper.updateMatrix();
  for (const part of list) parts.push(part.applyMatrix4(helper.matrix));
 };
 placed(
  [
   piece(box(1.7, 0.08, 0.5), { bottom: WOOD.mid, top: WOOD.light, vary: 0.1, position: [0, 0.46, 0] }),
   piece(box(1.7, 0.46, 0.07), { bottom: WOOD.mid, top: WOOD.pale, vary: 0.1, position: [0, 0.8, 0.22], rotation: [-0.16, 0, 0] }),
   ...[-0.72, 0.72].flatMap((x) => [piece(box(0.1, 0.46, 0.46), { color: WOOD.dark, position: [x, 0.23, 0] }), piece(box(0.1, 0.07, 0.56), { color: WOOD.dark, position: [x, 0.7, 0.0] }), piece(box(0.08, 0.26, 0.08), { color: WOOD.dark, position: [x, 0.58, -0.2] })]),
  ],
  BENCH,
 );
 placed(createJukebox(), JUKEBOX);
 placed(
  [
   piece(new THREE.CylinderGeometry(0.42, 0.52, 0.56, 9), { bottom: WOOD.dark, top: WOOD.mid, jitter: 0.03, vary: 0.1, position: [0, 0.28, 0] }),
   piece(new THREE.CylinderGeometry(0.4, 0.4, 0.03, 9), { color: WOOD.pale, position: [0, 0.575, 0] }),
   piece(new THREE.CylinderGeometry(0.2, 0.2, 0.012, 9), { color: WOOD.light, position: [0, 0.593, 0] }),
   piece(box(0.2, 0.04, 0.2), { color: "#2a2622", position: [0, 0.62, 0] }),
   ...[[-1, -1], [-1, 1], [1, -1], [1, 1]].map(([x, z]) => piece(box(0.02, 0.3, 0.02), { color: "#2a2622", position: [x * 0.085, 0.78, z * 0.085] })),
   piece(new THREE.ConeGeometry(0.17, 0.12, 4).rotateY(Math.PI / 4), { color: "#2a2622", position: [0, 0.99, 0] }),
   piece(new THREE.CylinderGeometry(0.05, 0.04, 0.09, 7), { color: "#e8e2d4", position: [0.24, 0.64, 0.12] }),
  ],
  STUMP,
 );
 const bed = [piece(new THREE.CylinderGeometry(BED.r - 0.08, BED.r - 0.08, 0.1, 12), { color: "#6d4a33", vary: 0.08, position: [0, 0.05, 0] })];
 for (let i = 0; i < 11; i++) {
  const angle = (i / 11) * Math.PI * 2;
  bed.push(piece(box(0.56, 0.24, 0.3), { bottom: STONE.dark, top: i % 3 ? STONE.light : STONE.mid, jitter: 0.035, vary: 0.1, seed: i, position: [Math.cos(angle) * BED.r, 0.1, Math.sin(angle) * BED.r], rotation: [0, -angle + Math.PI / 2, 0] }));
 }
 const FLOWERS = ["#ff8fb5", "#ffd45a", "#ffffff", "#c79bff", "#ff9a5a"];
 for (let i = 0; i < 16; i++) {
  const angle = i * 2.4, radius = 0.2 + ((i * 0.37) % 1) * (BED.r - 0.5);
  const x = Math.cos(angle) * radius, z = Math.sin(angle) * radius, tall = 0.24 + ((i * 0.61) % 1) * 0.26;
  bed.push(piece(box(0.025, tall, 0.025), { color: "#3f8a45", position: [x, 0.1 + tall / 2, z] }));
  bed.push(piece(new THREE.OctahedronGeometry(0.075, 0), { color: FLOWERS[i % FLOWERS.length], position: [x, 0.12 + tall, z], scale: [1, 0.7, 1] }));
 }
 for (let i = 0; i < 5; i++) bed.push(piece(blob(0), { bottom: "#3a8a47", top: "#86c95e", jitter: 0.16, seed: i, position: [Math.cos(i * 1.9 + 0.6) * 0.62, 0.22, Math.sin(i * 1.9 + 0.6) * 0.62], scale: [0.26, 0.2, 0.26] }));
 placed(bed, BED);
 placed(
  [[-0.24, 0.12], [0, 0.12], [0.24, 0.12], [-0.12, 0.33], [0.12, 0.33]].flatMap(([x, y], i) => [
   piece(new THREE.CylinderGeometry(0.12, 0.12, 0.9, 7).rotateX(Math.PI / 2), { color: i % 2 ? WOOD.dark : "#7a5238", vary: 0.1, seed: i, position: [x, y, 0] }),
   piece(new THREE.CircleGeometry(0.105, 7), { color: WOOD.pale, position: [x, y, 0.452] }),
  ]),
  LOGS,
 );
 return merge(parts, { ground: 0.18, groundHeight: 0.5 });
}

function useBench() {
 const state = useRef({ busy: false, camera: null, idle: 0, siesta: null });
 const facing = BENCH.turn;
 const fx = -Math.sin(facing), fz = -Math.cos(facing);
 const bench = { x: TREEHOUSE.x + BENCH.x, y: PLATEAU.height, z: TREEHOUSE.z + BENCH.z };
 const seat = { x: bench.x + fx * SEAT.ahead, y: bench.y + SEAT.lift, z: bench.z + fz * SEAT.ahead };
 const sit = () => {
  if (state.current.busy || player.seated || !player.grounded) return;
  state.current.busy = true;
  Object.assign(player, { frozen: true, seated: true, facing });
  player.velocity.set(0, 0, 0);
  player.position.set(seat.x, seat.y, seat.z);
  const front = besideBench(SEAT.woody[0], SEAT.woody[1]);
  woody.post = { x: TREEHOUSE.x + front.x, z: TREEHOUSE.z + front.z, look: player.position, bench: true, sit: true };
  const focus = { x: bench.x + fx * VIEW.ahead, y: bench.y + VIEW.height, z: bench.z + fz * VIEW.ahead };
  state.current.camera = { focus, previous: { focus: rig.focus, distance: rig.distance, tilt: rig.tilt, yaw: rig.yaw, lift: rig.lift } };
  Object.assign(rig, { focus, distance: VIEW.distance, tilt: 0, yaw: VIEW.yaw, lift: VIEW.lift });
  if (!jukebox.playing) playJukebox();
  (player.act?.("Astro_Sit", { fade: 0.18 }) ?? Promise.resolve()).then(() => (state.current.busy = false));
 };
 const wake = () => {
  const nap = state.current.siesta;
  if (!nap) return;
  state.current.siesta = null;
  restoreTheme(nap.theme);
 };
 const getUp = (sleepy) => {
  wake();
  if (!jukebox.byHand) stopJukebox();
  releaseBenchCamera(state.current);
  (player.act?.("Astro_StandFromSit", { fade: 0.15, speed: sleepy ? WAKE.speed : 1 }) ?? Promise.resolve()).then(() => {
   player.position.set(seat.x + fx * 0.5, seat.y, seat.z + fz * 0.5);
   Object.assign(player, { frozen: false, seated: false });
   if (woody.post?.bench) woody.post = null;
   state.current.busy = false;
  });
 };
 const stand = () => {
  if (state.current.busy || !player.seated) return;
  state.current.busy = true;
  const sleepy = player.asleep;
  player.asleep = false;
  if (!sleepy) return getUp(false);
  emit("toast", { text: "Cinco minutitos más…", at: { x: seat.x, y: seat.y + 1.9, z: seat.z } });
  window.setTimeout(() => (player.seated ? getUp(true) : (state.current.busy = false)), WAKE.delay * 1000);
 };
 useInteractable({
  position: { x: bench.x + fx * 0.4, y: bench.y, z: bench.z + fz * 0.4 },
  radius: 2.4,
  height: 2.2,
  hint: () => (player.seated ? "Levantarse" : "Sentarse en el banco"),
  enabled: () => !state.current.busy && !player.hidden,
  action: () => (player.seated ? stand() : sit()),
 });
 const box = { x: TREEHOUSE.x + JUKEBOX.x, y: PLATEAU.height, z: TREEHOUSE.z + JUKEBOX.z };
 useInteractable({
  position: box,
  radius: 1.9,
  height: 1.9,
  hint: () => (jukebox.playing ? "Cambiar de canción" : "Poner música"),
  help: () => (jukebox.playing ? "La gramola suena mientras sigas en la meseta" : null),
  enabled: () => playlist.length > 0 && !player.seated && !player.hidden,
  action: () => {
   if (jukebox.playing) stopExtraLoop(jukebox.playing, MUSIC.fade);
   playJukebox();
   jukebox.byHand = true;
  },
 });
 useFrame(() => {
  if (jukebox.byHand && !player.seated && Math.hypot(player.position.x - box.x, player.position.z - box.z) > MUSIC.reach) stopJukebox();
 });
 useFrame(({ camera }, rawDelta) => {
  const bench = state.current;
  // Solo manda en el jugador si lo ha sentado el banco: el trineo también lo sienta
  if (!player.seated || !bench.camera) {
   bench.idle = 0;
   return;
  }
  const { keys, stick } = input;
  if (keys.forward || keys.back || keys.left || keys.right || Math.hypot(stick.x, stick.y) > 0.35 || input.jumpQueued) {
   input.jumpQueued = false;
   stand();
  }
  if (player.hidden) {
   wake();
   stopJukebox();
   releaseBenchCamera(bench);
   Object.assign(player, { seated: false, asleep: false });
   return;
  }
  bench.idle += Math.min(rawDelta, 0.05);
  if (!bench.siesta && !bench.busy && bench.idle >= SIESTA.after) {
   bench.siesta = { theme: theme.manual, t: 0 };
   player.asleep = true;
   setTheme("night");
   emit("secret", { id: "siesta-en-la-meseta" });
  }
  const nap = bench.siesta;
  if (nap && bench.camera) {
   nap.t += Math.min(rawDelta, 0.05);
   const k = Math.min(1, nap.t / SIESTA.pull), ease = k * k * (3 - 2 * k);
   rig.distance = VIEW.distance + (SIESTA.distance - VIEW.distance) * ease;
   rig.lift = VIEW.lift + (SIESTA.lift - VIEW.lift) * ease;
  }
  if (bench.camera) setSeeThroughNear(Math.max(0, camera.position.distanceTo(focusPoint.set(bench.camera.focus.x, bench.camera.focus.y, bench.camera.focus.z)) - VIEW.clear));
 });
 useEffect(
  () => () => {
   wake();
   stopJukebox();
   releaseBenchCamera(state.current);
   if (player.seated && state.current.camera) Object.assign(player, { frozen: false, seated: false, asleep: false });
   if (woody.post?.bench) woody.post = null;
  },
  [],
 );
 if (import.meta.env.DEV) window.__world.bench = { sit, stand, at: bench, state: state.current, jukebox };
 return { state, seat };
}

function useLookout() {
 const state = useRef({ up: false, from: null, climb: 1, landing: false });
 const foot = { x: TREEHOUSE.x + LADDER.x, y: PLATEAU.height, z: TREEHOUSE.z + LADDER.foot };
 const top = { x: foot.x, y: PLATEAU.height + LADDER.deck, z: TREEHOUSE.z + LADDER.top };
 const shot = useMemo(() => ({ eye: new THREE.Vector3(TREEHOUSE.x + LOOKOUT.eye[0], PLATEAU.height + LOOKOUT.eye[1], TREEHOUSE.z + LOOKOUT.eye[2]), target: LOOKOUT.target, corners: LOOKOUT.corners.map((one) => new THREE.Vector3(one.x, one.y, one.z)), low: LOOKOUT.low }), []);
 const climb = () => {
  const look = state.current;
  if (look.up || look.landing || player.seated || !player.grounded) return;
  Object.assign(look, { up: true, from: player.position.clone(), climb: 0 });
  Object.assign(player, { frozen: true, seated: true, facing: 0 });
  player.velocity.set(0, 0, 0);
  player.position.set(foot.x, foot.y, foot.z);
  woody.post = { x: foot.x + LADDER.dog[0], z: foot.z + LADDER.dog[1], look: player.position, sit: true, lookout: true };
  takeSeat(shot);
 };
 const comeDown = () => {
  const look = state.current;
  if (!look.up) return;
  Object.assign(look, { up: false, landing: true, climb: 1 });
  player.position.set(foot.x, foot.y, foot.z);
  player.facing = Math.PI;
  leaveSeat({ x: foot.x - look.from.x, y: foot.y - look.from.y, z: foot.z - look.from.z });
  standClear();
 };
 const release = () => {
  state.current.landing = false;
  Object.assign(player, { frozen: false, seated: false });
  if (woody.post?.lookout) woody.post = null;
 };
 // Arriba el aviso iría a los pies de la escalera, fuera de plano: se ancla delante de la cámara, mire a donde mire
 const inView = (distance, drop) => {
  const camera = view.camera;
  camera.getWorldDirection(ahead);
  return { x: camera.position.x + ahead.x * distance, y: camera.position.y + ahead.y * distance - drop, z: camera.position.z + ahead.z * distance };
 };
 useInteractable({
  get position() {
   return state.current.up && view.camera ? inView(LOOKOUT.ground, 0) : foot;
  },
  get sign() {
   if (!state.current.up || !view.camera) return null;
   // A media altura de la mitad de abajo, sea cual sea el campo de visión: más abajo lo pisa la ayuda
   return inView(LOOKOUT.hint.ahead, LOOKOUT.hint.ahead * Math.tan(THREE.MathUtils.degToRad(view.camera.fov / 2)) * LOOKOUT.hint.low);
  },
  get radius() {
   return state.current.up ? LOOKOUT.ground * 2 : LADDER.reach;
  },
  height: 2.6,
  hint: () => (state.current.up ? "Bajar del mirador" : "Subir al mirador"),
  help: () => (state.current.up ? "Arrastra para mirar alrededor" : null),
  enabled: () => !player.hidden && !state.current.landing && (state.current.up || !player.seated),
  action: () => (state.current.up ? comeDown() : climb()),
 });
 useFrame((_, rawDelta) => {
  const look = state.current;
  if (look.landing && !isSeated()) release();
  if (!look.up) return;
  if (look.climb < 1) {
   look.climb = Math.min(1, look.climb + Math.min(rawDelta, 0.05) / LADDER.time);
   const k = look.climb * look.climb * (3 - 2 * look.climb);
   player.position.set(foot.x, foot.y + (top.y - foot.y) * k, foot.z + (top.z - foot.z) * k);
  }
  const { keys, stick } = input;
  if (player.hidden || keys.forward || keys.back || keys.left || keys.right || Math.hypot(stick.x, stick.y) > 0.35 || input.jumpQueued) {
   input.jumpQueued = false;
   comeDown();
  }
 });
 useEffect(
  () => () => {
   if (!state.current.up && !state.current.landing) return;
   dropSeat();
   release();
  },
  [],
 );
 if (import.meta.env.DEV) window.__world.lookout = { climb, comeDown, state: state.current, foot, top };
}

function createLetter() {
 const canvas = document.createElement("canvas");
 canvas.width = canvas.height = 128;
 const ctx = canvas.getContext("2d");
 ctx.font = '800 112px "Bricolage Grotesque", sans-serif';
 ctx.textAlign = "center";
 ctx.textBaseline = "middle";
 ctx.lineWidth = 14;
 ctx.strokeStyle = "#2b2350";
 ctx.strokeText("Z", 64, 68);
 ctx.fillStyle = "#fff4e0";
 ctx.fillText("Z", 64, 68);
 const texture = new THREE.CanvasTexture(canvas);
 texture.colorSpace = THREE.SRGBColorSpace;
 return texture;
}

function Snores({ seat }) {
 const letters = useRef([]);
 const texture = useMemo(createLetter, []);
 useEffect(() => () => texture.dispose(), [texture]);
 const shown = useRef(0);
 useFrame(({ clock }, delta) => {
  shown.current += ((player.asleep ? 1 : 0) - shown.current) * Math.min(1, delta * 2.5);
  letters.current.forEach((letter, i) => {
   const t = (clock.elapsedTime / SNORE.every + i / SNORE.letters) % 1;
   letter.visible = shown.current > 0.02;
   letter.position.set(seat.x + 0.2 + t * 0.35 + Math.sin(t * 6 + i) * 0.06, seat.y + 1.25 + t * SNORE.rise, seat.z);
   letter.scale.setScalar(0.3 + t * 0.35);
   letter.material.opacity = shown.current * Math.min(1, t * 4) * (1 - t);
  });
 });
 return Array.from({ length: SNORE.letters }, (_, i) => (
  <sprite key={i} name="ronquido" ref={(node) => (letters.current[i] = node)} visible={false}>
   <spriteMaterial map={texture} transparent depthWrite={false} toneMapped={false} fog={false} />
  </sprite>
 ));
}

function ShootingStars({ bench }) {
 const lines = useRef([]);
 const stars = useMemo(() => [0, 1].map(() => ({ start: -1, from: new THREE.Vector3(), way: new THREE.Vector3() })), []);
 const next = useRef(0);
 const geometry = useMemo(
  () =>
   stars.map(() => {
    const one = new THREE.BufferGeometry();
    one.setAttribute("position", new THREE.BufferAttribute(new Float32Array(6), 3));
    one.setAttribute("color", new THREE.BufferAttribute(new Float32Array([1, 1, 1, 0, 0, 0]), 3));
    return one;
   }),
  [stars],
 );
 useEffect(() => () => geometry.forEach((one) => one.dispose()), [geometry]);
 const side = useMemo(() => new THREE.Vector3(), []);
 const up = useMemo(() => new THREE.Vector3(), []);
 useFrame(({ camera, clock }) => {
  const time = clock.elapsedTime;
  const awake = !bench.current.siesta;
  if (!awake && time > next.current) {
   const free = stars.find((one) => one.start < 0);
   if (free) {
    camera.getWorldDirection(free.from);
    side.set(1, 0, 0).applyQuaternion(camera.quaternion);
    up.set(0, 1, 0).applyQuaternion(camera.quaternion);
    const way = Math.random() < 0.5 ? -1 : 1;
    free.from.multiplyScalar(STARS.far).add(camera.position).addScaledVector(up, 22 + Math.random() * 14).addScaledVector(side, (Math.random() - 0.5) * 50 - way * 12);
    free.way.copy(side).multiplyScalar(way * 20).addScaledVector(up, -8);
    free.start = time;
   }
   next.current = time + STARS.every[0] + Math.random() * (STARS.every[1] - STARS.every[0]);
  }
  stars.forEach((one, i) => {
   const line = lines.current[i];
   const t = one.start < 0 ? 2 : (time - one.start) / STARS.lasts;
   if (t > 1 || awake) {
    one.start = -1;
    line.visible = false;
    return;
   }
   line.visible = true;
   const head = Math.min(1, t * 1.3), tail = Math.max(0, t * 1.3 - 0.35);
   const position = geometry[i].attributes.position;
   position.setXYZ(0, one.from.x + one.way.x * head, one.from.y + one.way.y * head, one.from.z + one.way.z * head);
   position.setXYZ(1, one.from.x + one.way.x * tail, one.from.y + one.way.y * tail, one.from.z + one.way.z * tail);
   position.needsUpdate = true;
   line.material.opacity = Math.min(1, (1 - t) * 3);
  });
 });
 return stars.map((_, i) => (
  <line key={i} ref={(node) => (lines.current[i] = node)} geometry={geometry[i]} visible={false} frustumCulled={false}>
   <lineBasicMaterial vertexColors transparent depthWrite={false} fog={false} toneMapped={false} blending={THREE.AdditiveBlending} />
  </line>
 ));
}

export function Treehouse() {
 const { x, z } = TREEHOUSE;
 const { state: bench, seat } = useBench();
 useLookout();
 const tree = useModel("casa-arbol");
 const corner = useMemo(createCorner, []);
 const material = useMemo(() => ({ tree: createModelMaterial(), corner: lambert() }), []);
 useEffect(
  () => () => {
   corner.dispose();
   Object.values(material).forEach((one) => one.dispose());
  },
  [corner, material],
 );

 return (
  <>
   <group position={[x, PLATEAU.height, z]}>
    <mesh name="casa del árbol" userData={{ rests: 0, foot: 2.4 }} geometry={tree} material={material.tree} position={[0.2, -0.05, -1.2]} scale={TREEHOUSE_SIZE} castShadow receiveShadow />
    <mesh name="rincón de la casa del árbol" userData={{ rests: 0 }} geometry={corner} material={material.corner} castShadow receiveShadow />
    <Glow power={0.6} forward={1.2} drop={0.3} night={2.2} position={[0.9, 3.9, 0.4]}>
     <boxGeometry args={[0.15, 0.22, 0.15]} />
    </Glow>
    <Glow power={0.7} reach={7} forward={0} drop={0} night={2.4} position={LANTERN_ON_STUMP}>
     <boxGeometry args={[0.15, 0.26, 0.15]} />
    </Glow>
   </group>
   <ShootingStars bench={bench} />
   <Snores seat={seat} />
  </>
 );
}

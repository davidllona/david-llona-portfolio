import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import { positionGeometry, sin, vec3 } from "three/tsl";
import { CINE } from "../../content/cine";
import { Instances } from "../../experience/Instances";
import { useInteractable } from "../../experience/interact";
import { addWarmSource } from "../../experience/lightSources";
import { unlit } from "../../experience/materials";
import { events, player, rig, woody } from "../../experience/state";
import { uniforms } from "../../experience/theme";
import { cinema, createScreenTexture, sitIn, standUp, step } from "./cinema";
import { BOOTH, CARS, GRAVITY, POPCORN, SCREEN, ahead, ground } from "./layout";
import { glassy, growing } from "./materials";
import { CAR, createBooth, createBubbleCar, createScreenFrame, createSpeaker } from "./models";
import { preloadLabModel, useLabModel } from "./useLabModel";

preloadLabModel("proyector");
preloadLabModel("palomitas");

const base = (at) => ground(at.x, at.z);
const SCREEN_MIDDLE = { x: SCREEN.x, y: base(SCREEN) + SCREEN.lift + SCREEN.height / 2, z: SCREEN.z };
const LENS = { ...ahead(BOOTH, BOOTH.turn, BOOTH.depth / 2 - 0.55), y: base(BOOTH) + 1.95 };
// Desde detrás de los asientos: la pantalla entera arriba y los cascos del astronauta y de Woody abajo
const RIDE = { back: 1.5, height: 1.85, below: -0.2, seat: -0.33, dog: 0.36, drop: 0.12 };
const SCREEN_TOP = base(SCREEN) + SCREEN.lift + SCREEN.height + 0.9;
const BUCKET = { size: 0.85, stand: 0.75 };
const KERNELS = { count: 18, rest: 9, every: [1.2, 2.6], near: 12, bite: 0.8 };

function Screen() {
 const frame = useMemo(() => createScreenFrame(SCREEN), []);
 const frameMaterial = useMemo(() => growing({ gain: 1.6, cut: true }), []);
 const { texture, redraw } = useMemo(createScreenTexture, []);
 const picture = useMemo(() => new THREE.MeshBasicMaterial({ map: texture, toneMapped: false }), [texture]);
 useEffect(() => {
  events.addEventListener("cine", redraw);
  document.fonts?.ready.then(redraw);
  const spill = addWarmSource({ ...ahead(SCREEN, SCREEN.turn, 4.5), y: SCREEN_MIDDLE.y - 1.5, color: "#a9d8ff", power: 1.4, reach: 15, flicker: 0.12 });
  if (import.meta.env.DEV) window.__world.cinema = cinema;
  return () => {
   events.removeEventListener("cine", redraw);
   spill();
   [frame, frameMaterial, texture, picture].forEach((one) => one.dispose());
  };
 }, [frame, frameMaterial, texture, picture, redraw]);
 const tap = (event) => {
  if (cinema.car === null || cinema.quiz) return;
  event.stopPropagation();
  step(1);
 };
 return (
  <group name="autocine" position={[SCREEN.x, base(SCREEN), SCREEN.z]} rotation-y={SCREEN.turn}>
   <mesh geometry={frame} material={frameMaterial} castShadow receiveShadow />
   <mesh name="pantalla del autocine" material={picture} position-y={SCREEN.lift + SCREEN.height / 2} onClick={tap}>
    <planeGeometry args={[SCREEN.width, SCREEN.height]} />
   </mesh>
  </group>
 );
}

function createBeam() {
 const to = new THREE.Vector3(SCREEN_MIDDLE.x, SCREEN_MIDDLE.y, SCREEN_MIDDLE.z);
 const from = new THREE.Vector3(LENS.x, LENS.y, LENS.z);
 const length = from.distanceTo(to);
 const geometry = new THREE.CylinderGeometry(SCREEN.height * 0.42, 0.12, length, 20, 1, true);
 const material = unlit({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false });
 const toLens = positionGeometry.y.div(length).add(0.5);
 const flicker = sin(uniforms.uTime.mul(23)).mul(0.08).add(0.92);
 material.colorNode = vec3(0.55, 0.78, 1.0);
 material.opacityNode = toLens.mul(0.05).add(0.008).mul(flicker);
 const quaternion = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), from.clone().sub(to).normalize());
 return { geometry, material, quaternion, middle: from.add(to).multiplyScalar(0.5) };
}

function Booth() {
 const booth = useMemo(() => createBooth(BOOTH), []);
 const material = useMemo(() => growing({ gain: 1.4, cut: true }), []);
 const projector = useLabModel("proyector");
 const beam = useMemo(createBeam, []);
 useEffect(() => () => [booth, material, beam.geometry, beam.material].forEach((one) => one.dispose()), [booth, material, beam]);
 return (
  <>
   <group name="caseta del proyector" position={[BOOTH.x, base(BOOTH), BOOTH.z]} rotation-y={BOOTH.turn}>
    <mesh geometry={booth} material={material} castShadow receiveShadow />
    <mesh name="proyector" geometry={projector} material={material} position={[0, 1.15, BOOTH.depth / 2 - 0.75]} scale={1.1} rotation-y={Math.PI / 2} castShadow />
   </group>
   <mesh name="haz del proyector" geometry={beam.geometry} material={beam.material} position={beam.middle} quaternion={beam.quaternion} renderOrder={5} />
  </>
 );
}

function createRide() {
 const saved = { current: null };
 const leave = () => {
  const car = CARS[cinema.car];
  if (!car || saved.current?.busy) return;
  saved.current.busy = true;
  standUp();
  if (rig.focus === saved.current.focus) Object.assign(rig, saved.current.previous);
  woody.pin = null;
  (player.act?.("Astro_StandFromSit", { fade: 0.15 }) ?? Promise.resolve()).then(() => {
   player.position.set(car.use.x, base(car.use), car.use.z);
   Object.assign(player, { frozen: false, seated: false });
   saved.current = null;
  });
 };
 const board = (car) => {
  if (cinema.car !== null || player.seated || !player.grounded) return;
  const floor = base(car) + CAR.seat - RIDE.drop, facing = car.turn + Math.PI;
  const seat = ahead(car, car.turn, -0.12, RIDE.seat);
  Object.assign(player, { frozen: true, seated: true, facing });
  player.velocity.set(0, 0, 0);
  player.position.set(seat.x, floor, seat.z);
  const dog = ahead(car, car.turn, -0.05, RIDE.dog);
  woody.pin = { x: dog.x, y: floor + 0.04, z: dog.z, facing, clip: "Woody_SitIdle" };
  const eye = { ...ahead(car, car.turn, -RIDE.back), y: base(car) + RIDE.height };
  const across = Math.hypot(eye.x - SCREEN.x, eye.z - SCREEN.z);
  const pitch = (Math.atan2(SCREEN_TOP - eye.y, across) + RIDE.below) / 2;
  const distance = across / (10.41 * rig.zoom);
  const focus = { x: SCREEN.x, y: eye.y + Math.tan(pitch) * across, z: SCREEN.z };
  saved.current = { focus, busy: false, previous: { focus: rig.focus, distance: rig.distance, tilt: rig.tilt, yaw: rig.yaw, lift: rig.lift } };
  Object.assign(rig, { focus, distance, tilt: 0, yaw: Math.atan2(eye.x - focus.x, eye.z - focus.z), lift: (eye.y - focus.y) / (8.43 * distance * rig.zoom) });
  sitIn(car.i);
  player.act?.("Astro_Sit", { fade: 0.18 });
 };
 const drop = () => {
  if (cinema.car === null) return;
  if (saved.current && rig.focus === saved.current.focus) Object.assign(rig, saved.current.previous);
  woody.pin = null;
  Object.assign(player, { frozen: false, seated: false });
  standUp();
 };
 return { board, leave, drop };
}

function useRide() {
 const ride = useMemo(createRide, []);
 useEffect(() => {
  cinema.leave = ride.leave;
  return () => {
   cinema.leave = null;
   ride.drop();
  };
 }, [ride]);
 useFrame(() => {
  if (cinema.car !== null && player.hidden) ride.leave();
 });
 return ride;
}

// Dentro del coche el aviso quedaría fuera de cámara: para bajar está el botón del panel y la E
function CarDoor({ car, ride, doors }) {
 doors[car.i] = useInteractable({
  position: car.use,
  radius: 1.8,
  height: 2.2,
  hint: CINE.enter,
  enabled: () => cinema.car === null && !player.seated && !player.hidden,
  action: () => ride.board(car),
 });
 return null;
}

function Cars() {
 const model = useMemo(createBubbleCar, []);
 const speaker = useMemo(createSpeaker, []);
 const material = useMemo(() => ({ body: growing({ gain: 1.8, cut: true }), glass: glassy("#e4ccff", { body: 0.04, rim: 0.22 }) }), []);
 useEffect(() => () => [model.body, model.glass, speaker, material.body, material.glass].forEach((one) => one.dispose()), [model, speaker, material]);
 const ride = useRide();
 const doors = useRef([]).current;
 const cars = useMemo(() => CARS.map((car) => ({ position: [car.x, base(car), car.z], rotation: [0, car.turn, 0] })), []);
 const speakers = useMemo(() => CARS.map((car) => ({ position: [car.speaker.x, base(car.speaker), car.speaker.z], rotation: [0, Math.atan2(car.x - car.speaker.x, car.z - car.speaker.z), 0] })), []);
 const click = (event) => doors[event.instanceId]?.onClick(event);
 return (
  <>
   {CARS.map((car) => (
    <CarDoor key={car.i} car={car} ride={ride} doors={doors} />
   ))}
   <Instances name="coches burbuja" geometry={model.body} material={material.body} items={cars} castShadow receiveShadow onClick={click} />
   <Instances name="cúpulas de los coches" geometry={model.glass} material={material.glass} items={cars} renderOrder={4} />
   <Instances name="altavoces del autocine" geometry={speaker} material={material.body} items={speakers} castShadow />
  </>
 );
}

const between = ([low, high]) => low + Math.random() * (high - low);
function Popcorn() {
 const bucket = useLabModel("palomitas", { lit: 0 });
 const material = useMemo(() => growing({ gain: 1.2, cut: true }), []);
 const kernel = useMemo(() => new THREE.IcosahedronGeometry(0.06, 0), []);
 const kernelMaterial = useMemo(() => new THREE.MeshLambertMaterial({ color: "#fff1c4", emissive: "#5a4a20" }), []);
 const mesh = useRef(null);
 const top = base(POPCORN) + BUCKET.stand + BUCKET.size * 0.9;
 const state = useRef({ kernels: Array.from({ length: KERNELS.count }, () => ({ live: false, resting: false, at: new THREE.Vector3(), speed: new THREE.Vector3() })), next: 2, meal: null });
 const helper = useMemo(() => new THREE.Object3D(), []);
 useEffect(
  () => () => {
   if (woody.post?.popcorn) woody.post = null;
   if (woody.pin?.popcorn) woody.pin = null;
   [material, kernel, kernelMaterial].forEach((one) => one.dispose());
  },
  [material, kernel, kernelMaterial],
 );
 useFrame((_, rawDelta) => {
  const dt = Math.min(rawDelta, 0.05), s = state.current, near = Math.hypot(player.position.x - POPCORN.x, player.position.z - POPCORN.z);
  s.next -= dt;
  const resting = s.kernels.filter((one) => one.live && one.resting);
  if (s.next <= 0 && near < KERNELS.near && resting.length < KERNELS.rest) {
   s.next = between(KERNELS.every);
   const free = s.kernels.find((one) => !one.live);
   if (free) {
    const angle = Math.random() * Math.PI * 2, push = 0.5 + Math.random() * 0.7;
    free.at.set(POPCORN.x + Math.cos(angle) * 0.2, top, POPCORN.z + Math.sin(angle) * 0.2);
    free.speed.set(Math.cos(angle) * push, 1.6 + Math.random(), Math.sin(angle) * push);
    Object.assign(free, { live: true, resting: false });
   }
  }
  for (const one of s.kernels) {
   if (!one.live || one.resting) continue;
   one.speed.y -= 9.8 * GRAVITY * dt;
   one.at.addScaledVector(one.speed, dt);
   const floor = ground(one.at.x, one.at.z) + 0.05;
   if (one.at.y <= floor) {
    one.at.y = floor;
    one.resting = true;
   }
  }
  eat(s, resting, near, dt);
  s.kernels.forEach((one, i) => {
   helper.position.copy(one.at);
   helper.scale.setScalar(one.live ? 1 : 0);
   helper.rotation.set(i, i * 2.3, 0);
   helper.updateMatrix();
   mesh.current.setMatrixAt(i, helper.matrix);
  });
  mesh.current.instanceMatrix.needsUpdate = true;
 });
 return (
  <group name="palomitas">
   <mesh position={[POPCORN.x, base(POPCORN), POPCORN.z]} material={material} castShadow>
    <cylinderGeometry args={[0.32, 0.42, BUCKET.stand, 10]} />
   </mesh>
   <mesh name="cubo de palomitas" geometry={bucket} material={material} position={[POPCORN.x, base(POPCORN) + BUCKET.stand, POPCORN.z]} scale={BUCKET.size} castShadow />
   <instancedMesh ref={mesh} args={[kernel, kernelMaterial, KERNELS.count]} frustumCulled={false} />
  </group>
 );
}

// Woody va a por la palomita más cercana, la olfatea y desaparece; solo si está libre y el jugador anda cerca
function eat(s, resting, near, dt) {
 const meal = s.meal;
 if (meal) {
  const gone = !meal.kernel.live || woody.post !== meal.post || cinema.car !== null;
  if (gone) return finish(s);
  if (woody.pin === meal.pin) {
   meal.left -= dt;
   if (meal.left <= 0) {
    meal.kernel.live = false;
    finish(s);
   }
  } else if (Math.hypot(woody.position.x - meal.kernel.at.x, woody.position.z - meal.kernel.at.z) < 0.75) {
   meal.pin = { x: woody.position.x, y: woody.position.y, z: woody.position.z, facing: Math.atan2(woody.position.x - meal.kernel.at.x, woody.position.z - meal.kernel.at.z), clip: "Woody_SniffGround", popcorn: true };
   meal.left = KERNELS.bite;
   woody.pin = meal.pin;
  }
  return;
 }
 if (!resting.length || near > 6 || woody.post || woody.pin || woody.mode !== "follow" || cinema.car !== null) return;
 const kernel = resting.reduce((best, one) => (one.at.distanceTo(woody.position) < best.at.distanceTo(woody.position) ? one : best));
 const post = { x: kernel.at.x, z: kernel.at.z, look: kernel.at, popcorn: true };
 s.meal = { kernel, post, pin: null, left: 0 };
 woody.post = post;
}
function finish(s) {
 if (woody.pin === s.meal.pin && s.meal.pin) woody.pin = null;
 if (woody.post === s.meal.post) woody.post = null;
 s.meal = null;
}

export function DriveIn() {
 return (
  <group>
   <Screen />
   <Booth />
   <Cars />
   <Popcorn />
  </group>
 );
}

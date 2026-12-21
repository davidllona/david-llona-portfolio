import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import { hash, mix, normalView, positionGeometry, smoothstep, step, texture, uv, vec2, vec3 } from "three/tsl";
import { CINEMA } from "../../content/cosmic";
import { noiseTexture } from "../../experience/environment/noise";
import { Instances } from "../../experience/Instances";
import { useInteractable } from "../../experience/interact";
import { addWarmSource } from "../../experience/lightSources";
import { unlit } from "../../experience/materials";
import { events, player, rig, view, woody } from "../../experience/state";
import { uniforms } from "../../experience/theme";
import { season } from "../../game/season";
import { FONT } from "./canvas";
import { cinema, playCredits, sitIn, standUp } from "./cinema";
import { CREDITS_LIGHT, useCreditsRoll } from "./creditsRoll";
import { BOOTH, CARS, GRAVITY, POPCORN, QUEUE, SCREEN, ahead, ground } from "./layout";
import { glassy, growing, solid } from "./materials";
import { CAR, createBubbleCar, createProjectorWindow, createScreenFrame, createSnackTable, createSpeaker } from "./models";
import { useShorts } from "./shorts/useShorts";
import { preloadLabModel, useLabModel } from "./useLabModel";

preloadLabModel("proyector");
preloadLabModel("palomitas");
preloadLabModel("taquilla");
preloadLabModel("cordon");

const base = (at) => ground(at.x, at.z);
const SCREEN_MIDDLE = { x: SCREEN.x, y: base(SCREEN) + SCREEN.lift + SCREEN.height / 2, z: SCREEN.z };
const SCREEN_VIEW = { ...SCREEN_MIDDLE, radius: SCREEN.width / 2 + 1 };
// Medidas sobre la taquilla a escala: la trasera queda a 1,24 m del centro y el rótulo de delante, a 1,15 m
const WINDOW = { y: 1.45, z: 1.24, width: 0.95, height: 0.62 };
const SIGN = { y: 2.75, z: 1.15, width: 1.7, height: 0.46 };
const LENS = { ...ahead(BOOTH, BOOTH.turn, WINDOW.z + 0.6), y: base(BOOTH) + WINDOW.y + 0.32 };
// Por encima del hombro del conductor y algo más alto que el casco, para que no tape la parte de abajo de la pantalla.
// En vertical la pantalla no cabe desde el asiento: la cámara sube y se aleja en la línea del coche, por encima de la taquilla
const RIDE = { seat: -0.33, dog: 0.36, drop: 0.12, shoulder: { back: 0.95, side: -0.62, height: 1.75 }, tall: { far: 24, height: 7.5 } };
// Un cubo de verdad, de unos 35 cm, sobre una mesita alta junto a la taquilla
const BUCKET = { size: 0.34, stand: 0.82 };
const KERNELS = { count: 18, rest: 9, every: [1.2, 2.6], near: 12, bite: 0.8 };
// La pared de la caseta queda a medio metro de la mesita y la trasera de un coche a menos de uno: las palomitas saltan hacia el otro lado de la caseta
// y caen justo pasado el tablero, o se meterían en la pared o bajo el coche
const AWAY_FROM_BOOTH = Math.atan2(POPCORN.z - BOOTH.z, POPCORN.x - BOOTH.x);

const SPILL = 2.6;

function Screen() {
 const frame = useMemo(() => createScreenFrame(SCREEN), []);
 const frameMaterial = useMemo(() => growing({ gain: 1.6, cut: true }), []);
 const film = useShorts(SCREEN_VIEW);
 const picture = useMemo(() => createFilmMaterial(film.target.texture, film.look), [film]);
 const screen = useRef(null);
 useCreditsRoll(screen, picture);
 const spill = useMemo(() => addWarmSource({ ...ahead(SCREEN, SCREEN.turn, 7), y: SCREEN_MIDDLE.y - 2, color: "#d8e4ff", power: SPILL, reach: 15, flicker: 0 }), []);
 useEffect(() => {
  if (import.meta.env.DEV) window.__world.cinema = cinema;
  return () => {
   spill();
   [frame, frameMaterial, picture].forEach((one) => one.dispose());
  };
 }, [frame, frameMaterial, picture, spill]);
 useFrame(() => {
  spill.source.power = SPILL * (cinema.credits === null ? film.look.light : CREDITS_LIGHT);
 });
 return (
  <group name="autocine" position={[SCREEN.x, base(SCREEN), SCREEN.z]} rotation-y={SCREEN.turn}>
   <mesh geometry={frame} material={frameMaterial} castShadow receiveShadow />
   <mesh ref={screen} name="pantalla del autocine" material={picture} position-y={SCREEN.lift + SCREEN.height / 2}>
    <planeGeometry args={[SCREEN.width, SCREEN.height]} />
   </mesh>
  </group>
 );
}

// Cine mudo: el corto en un solo tono con algo de su color, grano fino, parpadeo, alguna raya y el iris que abre y cierra cada corto.
// La exposición sube con hombro suave para que desde los coches se vea a los personajes sin quemar los blancos.
// El render target sale con la vertical al revés respecto a una textura normal
const FILM = { exposure: 2.2, shoulder: 0.45, grain: 0.008 };
function createFilmMaterial(map, look) {
 const material = unlit();
 const at = uv();
 const picture = texture(map, vec2(at.x, at.y.oneMinus())).rgb;
 const mono = mix(look.tint.mul(picture.dot(vec3(0.3, 0.59, 0.11)).mul(1.5)), picture.mul(1.2), 0.3).mul(FILM.exposure);
 const toned = mono.div(mono.mul(FILM.shoulder).add(1));
 const cell = at.mul(vec2(map.image.width, map.image.height)).floor();
 const grain = hash(cell.x.add(cell.y.mul(389)).add(look.frame.mul(7919))).sub(0.5).mul(FILM.grain);
 const flicker = hash(look.frame.add(0.5)).sub(0.5).mul(0.07).add(1);
 const centered = at.sub(0.5).mul(vec2(16 / 9, 1)).length();
 const vignette = smoothstep(1.05, 0.45, centered);
 const iris = smoothstep(look.iris.mul(1.05), look.iris.mul(1.05).sub(0.03), centered);
 const scratch = step(0.8, hash(look.frame.add(9))).mul(smoothstep(0.003, 0, at.x.sub(hash(look.frame.add(3))).abs())).mul(0.25);
 material.colorNode = toned.mul(flicker).add(grain).mul(vignette).add(scratch).mul(iris).max(0);
 material.toneMapped = false;
 return material;
}

// El haz es casi invisible por el centro y más todavía por los bordes; el polvo flota despacio dentro
function createBeam() {
 const to = new THREE.Vector3(SCREEN_MIDDLE.x, SCREEN_MIDDLE.y, SCREEN_MIDDLE.z);
 const from = new THREE.Vector3(LENS.x, LENS.y, LENS.z);
 const length = from.distanceTo(to);
 const geometry = new THREE.CylinderGeometry(SCREEN.height * 0.42, 0.1, length, 24, 1, true);
 const material = unlit({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false });
 const toLens = positionGeometry.y.div(length).add(0.5);
 const facing = normalView.normalize().z.abs().pow(1.5);
 const drift = vec2(uniforms.uTime.mul(0.006), uniforms.uTime.mul(-0.018));
 const dust = texture(noiseTexture, uv().mul(vec2(3, 7)).add(drift)).r.smoothstep(0.45, 0.85);
 material.colorNode = vec3(0.6, 0.8, 1.0);
 material.opacityNode = toLens.mul(0.045).add(0.01).mul(facing).mul(dust.mul(1.4).add(0.5));
 const quaternion = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), from.clone().sub(to).normalize());
 return { geometry, material, quaternion, middle: from.add(to).multiplyScalar(0.5) };
}

function useSign() {
 return useMemo(() => {
  const canvas = Object.assign(document.createElement("canvas"), { width: 512, height: 140 });
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  const draw = () => {
   const ctx = canvas.getContext("2d");
   ctx.fillStyle = "#0c0718";
   ctx.fillRect(0, 0, canvas.width, canvas.height);
   ctx.textAlign = "center";
   ctx.textBaseline = "middle";
   ctx.font = `800 84px ${FONT}`;
   ctx.shadowColor = "#3ff2dc";
   ctx.shadowBlur = 24;
   ctx.fillStyle = "#eaffb4";
   ctx.fillText(CINEMA.sign.toUpperCase(), canvas.width / 2, canvas.height / 2 + 4, canvas.width - 40);
   map.needsUpdate = true;
  };
  draw();
  document.fonts?.ready.then(draw);
  return { map, material: new THREE.MeshBasicMaterial({ map, toneMapped: false }) };
 }, []);
}

function Booth() {
 const booth = useLabModel("taquilla");
 const projector = useLabModel("proyector");
 const rope = useLabModel("cordon", { lit: 0 });
 const frame = useMemo(() => createProjectorWindow(WINDOW), []);
 const material = useMemo(() => growing({ gain: 1.4, cut: true }), []);
 const sign = useSign();
 const beam = useMemo(createBeam, []);
 useEffect(() => () => [frame, material, sign.map, sign.material, beam.geometry, beam.material].forEach((one) => one.dispose()), [frame, material, sign, beam]);
 return (
  <>
   <group name="caseta del proyector" position={[BOOTH.x, base(BOOTH), BOOTH.z]} rotation-y={BOOTH.turn}>
    <mesh name="taquilla" geometry={booth} material={material} scale={BOOTH.size} rotation-y={Math.PI} castShadow receiveShadow />
    <mesh name="rótulo del autocine" material={sign.material} position={[0, SIGN.y, -SIGN.z - 0.01]} rotation-y={Math.PI}>
     <planeGeometry args={[SIGN.width, SIGN.height]} />
    </mesh>
    <mesh name="ventana del proyector" geometry={frame} material={material} position={[0, WINDOW.y, WINDOW.z]} />
    <mesh name="proyector" geometry={projector} material={material} position={[0, WINDOW.y - 0.05, WINDOW.z + 0.02]} scale={1.1} rotation-y={-Math.PI / 2} castShadow />
   </group>
   {season?.id !== "estreno" &&
    QUEUE.map((one, i) => <mesh key={i} name="cordón de la cola" geometry={rope} material={material} position={[one.x, base(one), one.z]} rotation-y={one.turn} scale={one.length} castShadow />)}
   <mesh name="haz del proyector" geometry={beam.geometry} material={beam.material} position={beam.middle} quaternion={beam.quaternion} renderOrder={5} />
  </>
 );
}

function createRide() {
 const saved = { current: null };
 // El plano desde el coche depende de si la pantalla está en vertical: se rehace si el móvil gira estando sentado
 const aim = () => {
  const { car, focus } = saved.current, tall = Math.max(1, 1.15 / (view.camera?.aspect ?? 1.6)), { shoulder } = RIDE;
  const eye = tall > 1 ? { ...ahead(SCREEN, Math.atan2(car.x - SCREEN.x, car.z - SCREEN.z), RIDE.tall.far), y: base(SCREEN) + RIDE.tall.height } : { ...ahead(car, car.turn, -shoulder.back, shoulder.side), y: base(car) + shoulder.height };
  const distance = Math.hypot(eye.x - focus.x, eye.z - focus.z) / (10.41 * tall);
  saved.current.tall = tall;
  Object.assign(rig, { focus, distance, tilt: 0, yaw: Math.atan2(eye.x - focus.x, eye.z - focus.z), lift: (eye.y - focus.y) / (8.43 * distance * tall) });
 };
 const turned = () => {
  const shot = saved.current;
  if (shot && !shot.busy && rig.focus === shot.focus && shot.tall !== Math.max(1, 1.15 / (view.camera?.aspect ?? 1.6))) aim();
 };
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
  const focus = { ...SCREEN_MIDDLE };
  saved.current = { focus, car, tall: 0, busy: false, previous: { focus: rig.focus, distance: rig.distance, tilt: rig.tilt, yaw: rig.yaw, lift: rig.lift } };
  aim();
  sitIn(car.i);
  player.act?.("Astro_Sit", { fade: 0.18 });
 };
 // Desde el panel de logros: se sienta en el coche libre más cercano y vuelven a salir los créditos
 const watch = () => {
  if (cinema.car === null && !player.hidden) board(CARS.reduce((best, one) => (Math.hypot(one.use.x - player.position.x, one.use.z - player.position.z) < Math.hypot(best.use.x - player.position.x, best.use.z - player.position.z) ? one : best)));
  if (cinema.car === null) return false;
  playCredits();
  return true;
 };
 const drop = () => {
  if (cinema.car === null) return;
  if (saved.current && rig.focus === saved.current.focus) Object.assign(rig, saved.current.previous);
  woody.pin = null;
  Object.assign(player, { frozen: false, seated: false });
  standUp();
 };
 return { board, leave, drop, turned, watch };
}

function useRide() {
 const ride = useMemo(createRide, []);
 useEffect(() => {
  cinema.leave = ride.leave;
  const onCredits = (event) => (event.detail.taken = ride.watch());
  events.addEventListener("credits", onCredits);
  return () => {
   cinema.leave = null;
   events.removeEventListener("credits", onCredits);
   ride.drop();
  };
 }, [ride]);
 useFrame(() => {
  if (cinema.car !== null && player.hidden) ride.leave();
  ride.turned();
 });
 return ride;
}

// Dentro del coche el aviso quedaría fuera de cámara: para bajar está el botón del panel y la E
function CarDoor({ car, ride, doors }) {
 doors[car.i] = useInteractable({
  position: car.use,
  radius: 1.8,
  height: 2.2,
  hint: CINEMA.enter,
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
 const table = useMemo(createSnackTable, []);
 const tableMaterial = useMemo(() => solid(), []);
 const kernel = useMemo(() => new THREE.IcosahedronGeometry(0.035, 0), []);
 const kernelMaterial = useMemo(() => new THREE.MeshLambertMaterial({ color: "#fff1c4", emissive: "#5a4a20" }), []);
 const mesh = useRef(null);
 const top = base(POPCORN) + BUCKET.stand + BUCKET.size * 0.9;
 const state = useRef({ kernels: Array.from({ length: KERNELS.count }, () => ({ live: false, resting: false, at: new THREE.Vector3(), speed: new THREE.Vector3() })), next: 2, meal: null });
 const helper = useMemo(() => new THREE.Object3D(), []);
 useEffect(
  () => () => {
   if (woody.post?.popcorn) woody.post = null;
   if (woody.pin?.popcorn) woody.pin = null;
   [material, table, tableMaterial, kernel, kernelMaterial].forEach((one) => one.dispose());
  },
  [material, table, tableMaterial, kernel, kernelMaterial],
 );
 useFrame((_, rawDelta) => {
  const dt = Math.min(rawDelta, 0.05), s = state.current, near = Math.hypot(player.position.x - POPCORN.x, player.position.z - POPCORN.z);
  s.next -= dt;
  const resting = s.kernels.filter((one) => one.live && one.resting);
  if (s.next <= 0 && near < KERNELS.near && resting.length < KERNELS.rest) {
   s.next = between(KERNELS.every);
   const free = s.kernels.find((one) => !one.live);
   if (free) {
    const angle = AWAY_FROM_BOOTH + (Math.random() - 0.5) * Math.PI, push = 0.3 + Math.random() * 0.15;
    free.at.set(POPCORN.x + Math.cos(angle) * 0.08, top, POPCORN.z + Math.sin(angle) * 0.08);
    free.speed.set(Math.cos(angle) * push, 1.3 + Math.random() * 0.7, Math.sin(angle) * push);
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
   <mesh name="mesita de las palomitas" geometry={table} material={tableMaterial} position={[POPCORN.x, base(POPCORN), POPCORN.z]} castShadow receiveShadow />
   <mesh name="cubo de palomitas" geometry={bucket} material={material} position={[POPCORN.x, base(POPCORN) + BUCKET.stand, POPCORN.z]} scale={BUCKET.size} castShadow />
   <instancedMesh ref={mesh} name="palomitas sueltas" args={[kernel, kernelMaterial, KERNELS.count]} frustumCulled={false} />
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

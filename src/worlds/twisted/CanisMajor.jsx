import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import { clickable, useInteractable } from "../../experience/interact";
import { solid } from "./materials";
import { emit, events, input, rig } from "../../experience/state";
import { quest, stargazing } from "../../game/moonQuest";
import { merge, piece } from "../../kit/geometry";
import { IRON } from "./models";
import { STOP_PROPS, ground } from "./layout";

const STARS = [
 { name: "Mirzam", x: 30, y: 36, size: 0.8 },
 { name: "Sirio", x: 48, y: 30, size: 1.3 },
 { name: "Muliphein", x: 58, y: 17, size: 0.7 },
 { name: "Wezen", x: 56, y: 58, size: 0.95 },
 { name: "Aludra", x: 74, y: 66, size: 0.75 },
 { name: "Adhara", x: 46, y: 74, size: 1.0 },
];
// Cada estrella se une con las suyas, no con la anterior: al final sale el perro y no un zigzag
const EDGES = [[0, 1], [1, 2], [1, 3], [3, 4], [3, 5]];
const SKY = { x: -6.5, y: 29, z: -41, scale: 0.15 };
const VIEW = { focus: { x: -4, y: 28, z: -40 }, distance: 1.6, lift: -0.35 };
const HOLD = 4.2;
const KEY_GUARD = 300;
const DONE = "El Can Mayor, el perro del cielo. Su estrella más brillante es Sirio.";
const SPYGLASS = STOP_PROPS.spyglass;
const TINT = { idle: "#dfe8ff", next: "#fff3c4", joined: "#ffd98a" };
const STAR_SIZE = 2.3;
const BLINK = { speed: 5.2, swell: 0.55, ring: 2.1 };

// Núcleo nítido, cuatro puntas y un halo corto: de lejos se lee como estrella y no como copo
function createStarTexture() {
 const canvas = document.createElement("canvas");
 canvas.width = canvas.height = 256;
 const ctx = canvas.getContext("2d"), c = 128;
 const halo = ctx.createRadialGradient(c, c, 0, c, c, 74);
 halo.addColorStop(0, "rgba(255,255,255,0.55)");
 halo.addColorStop(0.3, "rgba(255,255,255,0.16)");
 halo.addColorStop(1, "rgba(255,255,255,0)");
 ctx.fillStyle = halo;
 ctx.fillRect(0, 0, 256, 256);
 ctx.fillStyle = "#fff";
 for (const [long, thin] of [[124, 7], [62, 5]]) {
  ctx.save();
  ctx.translate(c, c);
  if (long < 100) ctx.rotate(Math.PI / 4);
  for (let k = 0; k < 4; k++) {
   ctx.rotate(Math.PI / 2);
   ctx.beginPath();
   ctx.moveTo(0, -thin);
   ctx.quadraticCurveTo(long * 0.25, -1, long, 0);
   ctx.quadraticCurveTo(long * 0.25, 1, 0, thin);
   ctx.fill();
  }
  ctx.restore();
 }
 ctx.beginPath();
 ctx.arc(c, c, 15, 0, Math.PI * 2);
 ctx.fill();
 const texture = new THREE.CanvasTexture(canvas);
 texture.colorSpace = THREE.SRGBColorSpace;
 return texture;
}

function createRingTexture() {
 const canvas = document.createElement("canvas");
 canvas.width = canvas.height = 128;
 const ctx = canvas.getContext("2d");
 ctx.strokeStyle = "#fff";
 ctx.lineWidth = 5;
 ctx.beginPath();
 ctx.arc(64, 64, 56, 0, Math.PI * 2);
 ctx.stroke();
 const texture = new THREE.CanvasTexture(canvas);
 texture.colorSpace = THREE.SRGBColorSpace;
 return texture;
}

const skyPoint = (star) => new THREE.Vector3(SKY.x + (star.x - 50) * SKY.scale, SKY.y + (50 - star.y) * SKY.scale, SKY.z);
const caption = (found) => (found === 0 ? "Une las estrellas en orden. Empieza por la que parpadea." : `Bien. Ahora ${STARS[found].name}, la que parpadea.`);

function createSpyglass() {
 const brass = { bottom: "#8a6427", top: "#e3bd62" };
 const legs = [0, 1, 2].map((i) => {
  const a = (i / 3) * Math.PI * 2;
  return piece(new THREE.CylinderGeometry(0.025, 0.03, 1.1, 5), { color: IRON, position: [Math.cos(a) * 0.2, 0.52, Math.sin(a) * 0.2], rotation: [Math.sin(a) * 0.36, 0, -Math.cos(a) * 0.36] });
 });
 return merge([...legs, piece(new THREE.SphereGeometry(0.07, 8, 6), { ...brass, position: [0, 1.05, 0] })]);
}

function createTube() {
 const brass = { bottom: "#8a6427", top: "#e3bd62" };
 return merge([
  piece(new THREE.CylinderGeometry(0.055, 0.075, 0.8, 10).rotateX(Math.PI / 2), { ...brass, position: [0, 0, 0.12] }),
  piece(new THREE.CylinderGeometry(0.09, 0.09, 0.08, 10).rotateX(Math.PI / 2), { color: "#c1933f", position: [0, 0, 0.52] }),
  piece(new THREE.CylinderGeometry(0.035, 0.035, 0.16, 8).rotateX(Math.PI / 2), { color: IRON, position: [0, 0, -0.34] }),
 ]);
}

export function CanisMajor() {
 const points = useMemo(() => STARS.map(skyPoint), []);
 const glow = useMemo(createStarTexture, []);
 const halo = useMemo(createRingTexture, []);
 const stand = useMemo(createSpyglass, []);
 const tube = useMemo(createTube, []);
 const material = useMemo(() => solid(), []);
 const line = useMemo(() => new THREE.MeshBasicMaterial({ color: "#ffd98a", transparent: true, opacity: 0.9, toneMapped: false, fog: false }), []);
 const rod = useMemo(() => new THREE.CylinderGeometry(0.06, 0.06, 1, 6).translate(0, 0.5, 0), []);
 const sprites = useRef([]);
 const ring = useRef(null);
 const bars = useRef([]);
 const state = useRef({ phase: "idle", found: 0, t: 0, since: 0, grow: EDGES.map(() => 0) });
 useEffect(
  () => () => {
   glow.dispose();
   halo.dispose();
   stand.dispose();
   tube.dispose();
   material.dispose();
   line.dispose();
   rod.dispose();
  },
  [glow, halo, stand, tube, material, line, rod],
 );

 const base = useMemo(() => ({ x: SPYGLASS.x, y: ground(SPYGLASS.x, SPYGLASS.z), z: SPYGLASS.z }), []);
 const aim = useMemo(() => {
  const dx = SKY.x - base.x, dy = SKY.y - base.y, dz = SKY.z - base.z;
  return [-Math.atan2(dy, Math.hypot(dx, dz)), Math.atan2(dx, dz), 0, "YXZ"];
 }, [base]);

 const stop = () => {
  const s = state.current;
  if (s.phase === "idle") return;
  if (s.phase === "watching") s.found = 0;
  s.phase = "idle";
  stargazing.on = false;
  input.actionQueued = false;
  Object.assign(rig, { focus: null, distance: 1, lift: 1 });
  emit("sky-guide", null);
 };
 const start = () => {
  const s = state.current;
  const done = quest.flag("canMayor");
  Object.assign(s, { phase: done ? "admire" : "watching", t: 0, since: performance.now(), found: done ? STARS.length : 0 });
  stargazing.on = true;
  Object.assign(rig, { focus: { ...VIEW.focus }, distance: VIEW.distance, lift: VIEW.lift, yaw: 0 });
  emit("sky-guide", { caption: done ? DONE : caption(0), found: s.found, total: STARS.length });
 };
 const pick = (i) => {
  const s = state.current;
  if (s.phase !== "watching") return;
  if (i !== s.found) {
   emit("sound", { id: "ui-toggle" });
   return;
  }
  s.found += 1;
  emit("sound", { id: `star-${i}` });
  if (s.found < STARS.length) {
   emit("sky-guide", { caption: caption(s.found), found: s.found, total: STARS.length });
   return;
  }
  Object.assign(s, { phase: "admire", t: 0 });
  quest.setFlag("canMayor");
  emit("secret", { id: "mitologo" });
  emit("woody-react", { clip: "Woody_ReactCurious", sound: "howl" });
  emit("sound", { id: "chime-song" });
  emit("sky-guide", { caption: DONE, found: s.found, total: STARS.length });
 };

 useEffect(() => {
  const onKey = (event) => {
   const s = state.current;
   if (event.code !== "KeyE" || event.repeat || s.phase !== "watching" || performance.now() - s.since < KEY_GUARD) return;
   pick(s.found);
  };
  const onClose = () => stop();
  window.addEventListener("keydown", onKey);
  events.addEventListener("sky-guide-close", onClose);
  if (import.meta.env.DEV) window.__world.canisMajor = { state: state.current, points, pick, start, stop };
  return () => {
   window.removeEventListener("keydown", onKey);
   events.removeEventListener("sky-guide-close", onClose);
   stop();
  };
 }, [points]);

 const use = useInteractable({
  position: base,
  radius: 1.7,
  height: 1.9,
  priority: 1,
  hint: () => (quest.flag("canMayor") ? "Mirar el Can Mayor" : "Mirar por el catalejo"),
  enabled: () => quest.running() && state.current.phase === "idle",
  action: start,
 });

 useFrame(({ clock }, rawDelta) => {
  const s = state.current;
  const dt = Math.min(rawDelta, 0.05);
  const time = clock.elapsedTime;
  const lit = quest.flag("canMayor") || s.phase !== "idle";
  if (s.phase === "admire") {
   s.t += dt;
   if (s.t > HOLD) stop();
  }
  const drawn = s.phase === "watching" ? s.found : quest.flag("canMayor") ? STARS.length : 0;
  EDGES.forEach(([a, b], i) => {
   const target = Math.max(a, b) < drawn ? 1 : 0;
   s.grow[i] = target ? Math.min(1, s.grow[i] + dt * 2.2) : 0;
   const bar = bars.current[i];
   bar.visible = s.grow[i] > 0;
   if (!bar.visible) return;
   const from = points[Math.min(a, b)], to = points[Math.max(a, b)];
   bar.position.copy(from);
   bar.quaternion.setFromUnitVectors(THREE.Object3D.DEFAULT_UP, to.clone().sub(from).normalize());
   bar.scale.set(1, from.distanceTo(to) * s.grow[i], 1);
  });
  line.opacity = s.phase === "idle" ? 0.55 : 0.9;
  let blinking = -1;
  const beat = (Math.sin(time * BLINK.speed) + 1) / 2;
  STARS.forEach((star, i) => {
   const sprite = sprites.current[i];
   const next = s.phase === "watching" && i === s.found;
   const teaser = s.phase === "idle" && quest.running() && !quest.flag("canMayor") && i === 0;
   if (next) blinking = i;
   const pulse = next || teaser ? 1 + beat * BLINK.swell : 1;
   sprite.scale.setScalar(star.size * STAR_SIZE * (lit ? 1.15 : 0.9) * pulse);
   sprite.material.color.set(i < drawn ? TINT.joined : next ? TINT.next : TINT.idle);
   sprite.material.opacity = next || i < drawn || s.phase !== "watching" ? 1 : 0.7;
  });
  // Un aro que se abre y se apaga alrededor de la que toca: el parpadeo se ve aunque la estrella sea pequeña
  const mark = ring.current;
  mark.visible = blinking >= 0;
  if (mark.visible) {
   const wave = (time * BLINK.speed) / (Math.PI * 2) % 1;
   mark.position.copy(points[blinking]);
   mark.scale.setScalar(STARS[blinking].size * (0.9 + wave * BLINK.ring));
   mark.material.opacity = (1 - wave) * 0.85;
  }
 });

 return (
  <group name="Can Mayor">
   <group name="catalejo de la torre" position={[base.x, base.y, base.z]} {...use}>
    <mesh geometry={stand} material={material} castShadow />
    <mesh position-y={0.8}>
     <cylinderGeometry args={[0.45, 0.45, 1.6, 8]} />
     <meshBasicMaterial transparent opacity={0} depthWrite={false} />
    </mesh>
    <group position-y={1.05} rotation={aim}>
     <mesh geometry={tube} material={material} castShadow />
    </group>
   </group>
   {STARS.map((star, i) => (
    <group key={star.name} position={points[i]}>
     <sprite ref={(node) => (sprites.current[i] = node)} name={`estrella ${star.name}`}>
      <spriteMaterial map={glow} transparent depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false} fog={false} />
     </sprite>
     <mesh name="estrella que se toca" {...clickable(() => pick(i))}>
      <sphereGeometry args={[0.9, 8, 6]} />
      <meshBasicMaterial transparent opacity={0} depthWrite={false} />
     </mesh>
    </group>
   ))}
   <sprite ref={ring} name="aro de la estrella que toca" visible={false}>
    <spriteMaterial map={halo} color={TINT.next} transparent depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false} fog={false} />
   </sprite>
   {EDGES.map(([a, b], i) => (
    <mesh key={`${a}-${b}`} ref={(node) => (bars.current[i] = node)} name="línea del Can Mayor" geometry={rod} material={line} visible={false} />
   ))}
  </group>
 );
}

import { useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import { attribute, float, fract, positionView, smoothstep, uniform, vec3 } from "three/tsl";
import { ESCAPE } from "../../../content/guinos";
import { useInteractable } from "../../../experience/interact";
import { lambert, unlit } from "../../../experience/materials";
import { emit, player, woody } from "../../../experience/state";
import { uniforms } from "../../../experience/theme";
import { BOOTH, POOLS, ahead, ground } from "../layout";
import { solid } from "../materials";
import { aim, fade, shot, wait } from "./shared";

// En la pared de fuera de la taquilla, la que da a las palomitas
const POSTER = { front: -0.35, side: 1.31, y: 1.35, width: 0.62, height: 0.9 };
const POOL = POOLS[0];
const toBooth = (() => {
 const dx = BOOTH.x - POOL.x, dz = BOOTH.z - POOL.z, length = Math.hypot(dx, dz);
 return { x: dx / length, z: dz / length };
})();
const EXIT = { x: POOL.x + toBooth.x * (POOL.r + 0.6), z: POOL.z + toBooth.z * (POOL.r + 0.6) };
const START = ahead(BOOTH, BOOTH.turn, POSTER.front, POSTER.side + 0.6);
// El túnel cuelga en alto, fuera de la neblina del suelo; desde dentro no se nota
const DEPTH = 40;
const TUNNEL = { radius: 0.8, crawl: 6, rain: 6.5, behind: 4.2, eye: 0.35 };
// Dentro del túnel la tormenta llega apagada; al salir, a cielo abierto, suena entera
const STORM = { tunnel: 0.35, open: 1 };
const ALONG = (() => {
 const dx = EXIT.x - START.x, dz = EXIT.z - START.z, length = Math.hypot(dx, dz);
 return { x: dx / length, z: dz / length };
})();
// La boca del túnel queda detrás de la cámara, que sigue al astronauta desde lejos
const MOUTH = { x: START.x - ALONG.x * (TUNNEL.behind + 1), z: START.z - ALONG.z * (TUNNEL.behind + 1) };
const THUNDER = [0.9, 2.7, 4.1, 5.3];

function drawPoster() {
 const canvas = Object.assign(document.createElement("canvas"), { width: 256, height: 372 });
 const ctx = canvas.getContext("2d");
 const sky = ctx.createLinearGradient(0, 0, 0, 372);
 sky.addColorStop(0, "#0b0a2a");
 sky.addColorStop(1, "#3a1a5a");
 ctx.fillStyle = sky;
 ctx.fillRect(0, 0, 256, 372);
 for (let i = 0; i < 60; i++) {
  ctx.fillStyle = `rgba(255,255,255,${0.3 + ((i * 37) % 7) / 10})`;
  ctx.fillRect((i * 53) % 256, (i * 97) % 230, 2, 2);
 }
 ctx.fillStyle = "#f2d38a";
 ctx.beginPath();
 ctx.arc(128, 150, 70, 0, Math.PI * 2);
 ctx.fill();
 ctx.fillStyle = "#c9a35a";
 for (const [x, y, r] of [[105, 130, 14], [150, 175, 10], [140, 120, 7]]) {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
 }
 ctx.textAlign = "center";
 ctx.fillStyle = "#ffe9b8";
 ctx.font = '800 30px "Bricolage Grotesque", system-ui, sans-serif';
 ctx.fillText(ESCAPE.title, 128, 290, 230);
 ctx.font = '500 14px "Bricolage Grotesque", system-ui, sans-serif';
 ctx.fillText(ESCAPE.tagline, 128, 318, 230);
 const texture = new THREE.CanvasTexture(canvas);
 texture.colorSpace = THREE.SRGBColorSpace;
 return texture;
}

function createHammer() {
 const handle = new THREE.CylinderGeometry(0.015, 0.018, 0.32, 5).translate(0, 0.16, 0);
 const head = new THREE.BoxGeometry(0.16, 0.05, 0.05).translate(0.03, 0.33, 0);
 return { handle, head };
}

function createTunnel() {
 const path = new THREE.LineCurve3(new THREE.Vector3(MOUTH.x, DEPTH, MOUTH.z), new THREE.Vector3(EXIT.x, DEPTH, EXIT.z));
 const tube = new THREE.TubeGeometry(path, 24, TUNNEL.radius, 8, false);
 const flash = uniform(0);
 const material = lambert({ vertexColors: false, color: "#20160f", side: THREE.DoubleSide });
 material.emissiveNode = vec3(0.1, 0.07, 0.045).mul(smoothstep(9, 2, positionView.z.negate())).add(vec3(0.55, 0.6, 0.85).mul(flash));
 const glow = unlit({ color: "#cfe3ff" });
 return { tube, material, flash, glow, cap: new THREE.CircleGeometry(TUNNEL.radius * 1.3, 10) };
}

function createRain() {
 const streaks = [], phases = [];
 for (let i = 0; i < 140; i++) {
  const angle = i * 2.39996, r = Math.sqrt(i / 140) * 0.75;
  const x = Math.cos(angle) * r, z = Math.sin(angle) * r;
  streaks.push(new THREE.BoxGeometry(0.012, 0.32, 0.012).translate(x, 0, z));
  // Fase al azar: si dependiera de i como el ángulo, las gotas caerían en espiral
  phases.push((Math.abs(Math.sin(i * 12.9898) * 43758.5453) % 1) * 4);
 }
 const geometry = new THREE.BufferGeometry();
 const all = streaks.map((one) => one.toNonIndexed());
 const count = all.reduce((sum, one) => sum + one.attributes.position.count, 0);
 const position = new Float32Array(count * 3), phase = new Float32Array(count);
 let at = 0;
 all.forEach((one, i) => {
  position.set(one.attributes.position.array, at * 3);
  phase.fill(phases[i], at, at + one.attributes.position.count);
  at += one.attributes.position.count;
 });
 [...streaks, ...all].forEach((one) => one.dispose());
 geometry.setAttribute("position", new THREE.BufferAttribute(position, 3));
 geometry.setAttribute("phase", new THREE.BufferAttribute(phase, 1));
 const material = unlit({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
 const fall = fract(attribute("phase", "float").sub(uniforms.uTime.mul(7)).div(4)).mul(4);
 material.positionNode = attribute("position", "vec3").add(vec3(0, fall, 0));
 material.colorNode = vec3(0.6, 0.78, 1.0);
 material.opacityNode = float(0.55);
 return { geometry, material };
}

const crawlView = (x, z) => [
 { x: x - ALONG.x * TUNNEL.behind, y: DEPTH + TUNNEL.eye, z: z - ALONG.z * TUNNEL.behind },
 { x: x + ALONG.x * 1.5, y: DEPTH - 0.35, z: z + ALONG.z * 1.5 },
];

function useSequence({ tunnel, rain, flash }) {
 const run = useRef(null);
 const go = async () => {
  if (run.current) return;
  const state = (run.current = { phase: "in", t: 0, flashes: 0, restore: null });
  player.frozen = true;
  player.velocity.set(0, 0, 0);
  player.pose = { name: "Astro_Crouch", loop: false };
  woody.pin = { ...START, y: ground(START.x, START.z), facing: BOOTH.turn, clip: "Woody_SitIdle" };
  emit("musica", { level: 0.2 });
  await fade(1, 0.5);
  player.position.set(START.x, DEPTH - TUNNEL.radius + 0.05, START.z);
  player.facing = Math.atan2(-ALONG.x, -ALONG.z);
  player.pose = { name: "Astro_CrouchIdle" };
  state.restore = shot(...crawlView(START.x, START.z));
  tunnel.current.visible = true;
  emit("tormenta", { level: STORM.tunnel, x: EXIT.x, z: EXIT.z });
  Object.assign(state, { phase: "crawl", t: 0 });
  await fade(0, 0.5);
  await wait(TUNNEL.crawl);
  await fade(1, 0.4);
  tunnel.current.visible = false;
  state.phase = "rain";
  state.t = 0;
  const y = ground(EXIT.x, EXIT.z);
  player.position.set(EXIT.x, y, EXIT.z);
  player.facing = Math.atan2(toBooth.x, toBooth.z);
  player.pose = { name: "Astro_LookUp", loop: false, fade: 0.4 };
  const front = { x: EXIT.x - toBooth.x * 3.2, z: EXIT.z - toBooth.z * 3.2 };
  aim({ ...front, y: y + 0.45 }, { x: EXIT.x, y: y + 1.5, z: EXIT.z });
  rain.current.visible = true;
  rain.current.position.set(EXIT.x, y + 0.2, EXIT.z);
  emit("tormenta", { level: STORM.open, x: EXIT.x, z: EXIT.z });
  await fade(0, 0.6);
  await wait(TUNNEL.rain);
  emit("secret", { id: "libre" });
  emit("tormenta", { level: 0 });
  rain.current.visible = false;
  state.restore();
  woody.pin = null;
  Object.assign(player, { frozen: false, pose: null });
  emit("musica", { level: 1 });
  run.current = null;
 };
 useFrame((_, rawDelta) => {
  const state = run.current;
  if (!state) return;
  const dt = Math.min(rawDelta, 0.05);
  state.t += dt;
  if (state.phase === "crawl") {
   const k = Math.min(1, state.t / (TUNNEL.crawl + 0.5));
   const x = START.x + (EXIT.x - START.x) * k, z = START.z + (EXIT.z - START.z) * k;
   player.position.set(x, DEPTH - TUNNEL.radius + 0.05, z);
   aim(...crawlView(x, z));
   const next = THUNDER[state.flashes];
   if (next !== undefined && state.t > next) {
    state.flashes += 1;
    emit("sound", { id: "trueno", strength: 0.3 + state.flashes * 0.18 });
    flash.value = 0.4 + state.flashes * 0.2;
   }
   flash.value = Math.max(0, flash.value - dt * 3);
  }
 });
 useEffect(
  () => () => {
   if (!run.current) return;
   run.current.restore?.();
   Object.assign(player, { frozen: false, pose: null });
  },
  [],
 );
 return go;
}

// La caseta del proyector esconde un túnel: detrás del póster, a gatas hasta la piscina y bajo la lluvia
export function Escape() {
 const poster = useMemo(drawPoster, []);
 const hammer = useMemo(createHammer, []);
 const tunnel = useMemo(createTunnel, []);
 const rainParts = useMemo(createRain, []);
 const material = useMemo(() => ({ poster: new THREE.MeshLambertMaterial({ map: poster }), hole: new THREE.MeshBasicMaterial({ color: "#050304" }), wood: solid({ color: "#6a4a2a", vertexColors: false }), iron: solid({ color: "#5a5a6a", vertexColors: false }) }), [poster]);
 const [down, setDown] = useState(false);
 const tunnelGroup = useRef(null);
 const rain = useRef(null);
 const sequence = useSequence({ tunnel: tunnelGroup, rain, flash: tunnel.flash });
 useEffect(() => () => [poster, hammer.handle, hammer.head, tunnel.tube, tunnel.material, tunnel.glow, tunnel.cap, rainParts.geometry, rainParts.material, ...Object.values(material)].forEach((one) => one.dispose()), [poster, hammer, tunnel, rainParts, material]);
 const base = ground(BOOTH.x, BOOTH.z);
 useInteractable({
  position: { ...ahead(BOOTH, BOOTH.turn, POSTER.front, POSTER.side + 0.6), y: base },
  radius: 0.9,
  height: 2.0,
  hint: down ? ESCAPE.crawl : ESCAPE.poster,
  enabled: () => !player.frozen,
  action: () => {
   if (!down) {
    emit("sound", { id: "libro" });
    setDown(true);
   } else sequence();
  },
 });
 const end = Math.atan2(ALONG.x, ALONG.z);
 return (
  <>
   <group name="póster de la caseta" position={[BOOTH.x, base, BOOTH.z]} rotation-y={BOOTH.turn}>
    <mesh material={material.hole} position={[POSTER.side + 0.01, POSTER.y - 0.15, POSTER.front]} rotation-y={Math.PI / 2}>
     <planeGeometry args={[0.5, 0.55]} />
    </mesh>
    <mesh material={material.poster} position={down ? [POSTER.side + 0.4, 0.02, POSTER.front] : [POSTER.side + 0.02, POSTER.y, POSTER.front]} rotation={down ? [-Math.PI / 2, 0, 0.5] : [0, Math.PI / 2, 0]}>
     <planeGeometry args={[POSTER.width, POSTER.height]} />
    </mesh>
    <group position={[POSTER.side + 0.45, 0.03, POSTER.front + 0.55]} rotation={[Math.PI / 2, 0, 0.7]}>
     <mesh geometry={hammer.handle} material={material.wood} />
     <mesh geometry={hammer.head} material={material.iron} />
    </group>
   </group>
   <group ref={tunnelGroup} name="túnel" visible={false}>
    <mesh geometry={tunnel.tube} material={tunnel.material} frustumCulled={false} />
    <mesh geometry={tunnel.cap} material={material.hole} position={[MOUTH.x, DEPTH, MOUTH.z]} rotation-y={end} />
    <mesh geometry={tunnel.cap} material={tunnel.glow} position={[EXIT.x, DEPTH, EXIT.z]} rotation-y={end + Math.PI} />
   </group>
   <mesh ref={rain} name="lluvia" geometry={rainParts.geometry} material={rainParts.material} visible={false} frustumCulled={false} />
  </>
 );
}

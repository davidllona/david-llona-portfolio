import { Suspense, lazy, useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import { SOFA_TEXT } from "../../../content/guinos";
import { dust } from "../../../experience/effects/pools";
import { useInteractable } from "../../../experience/interact";
import { addWarmSource } from "../../../experience/lightSources";
import { ORBIT_VIEW, PLANET, emit, player, rig, woody } from "../../../experience/state";
import { useAlien } from "../alien";
import { POCKET, SOFA, TV, ahead, ground } from "../layout";
import { growing } from "../materials";
import { SOFA_SHAPE, TV_SHAPE, createRug, createSofa, createThrusters, createTvSet } from "./models";
import { aim, fade, shot, wait } from "./shared";

const Tesseract = lazy(() => import("./Tesseract"));
const base = ground(SOFA.x, SOFA.z);
const COUNT_KEY = "sofa-veces";
const FACING_TV = SOFA.turn + Math.PI;
const SEAT = { player: new THREE.Vector3(0, 0, 0.42), woody: new THREE.Vector3(0.72, SOFA_SHAPE.seat, 0.05), alien: -0.72 };
// El plano fijo de salón: desde detrás de la tele, un poco a un lado y a la altura de los ojos, con el cielo detrás del sofá
const CAMERA = { ...ahead(SOFA, SOFA.turn, 4.3, -0.45), y: base + 1.05 };
const LOOK = { x: SOFA.x, y: base + 1.15, z: SOFA.z };
const FLIGHT = { rise: 1, lap: 2.6, land: 1, high: 4.2, wide: 5 };
const ZOOM_OUT = { seconds: 4.4, hold: 0.8 };
const point = new THREE.Vector3();

function readCount() {
 try {
  return Number(window.localStorage.getItem(COUNT_KEY)) || 0;
 } catch {
  return 0;
 }
}
function saveCount(count) {
 try {
  window.localStorage.setItem(COUNT_KEY, String(count));
 } catch {
 }
}

// Primero en orden; desde la décima vez sale el de alejarse hasta la galaxia
function pickGag(count, last) {
 if (count < 5) return count + 1;
 if (count === 9) return 6;
 const pool = [1, 2, 3, 4, 5, ...(count > 9 ? [6] : [])].filter((one) => one !== last);
 return pool[Math.floor(Math.random() * pool.length)];
}

const smooth = (t) => {
 const k = Math.min(1, Math.max(0, t));
 return k * k * (3 - 2 * k);
};

function drawTv(ctx, t) {
 const { width: w, height: h } = ctx.canvas;
 const sky = ctx.createLinearGradient(0, 0, 0, h);
 sky.addColorStop(0, "#3aa8ff");
 sky.addColorStop(1, "#9fdcff");
 ctx.fillStyle = sky;
 ctx.fillRect(0, 0, w, h);
 const open = smooth((t - 0.5) / 1.8);
 ctx.fillStyle = "#ffffff";
 ctx.font = '800 38px "Bricolage Grotesque", system-ui, sans-serif';
 ctx.textAlign = "center";
 ctx.textBaseline = "middle";
 ctx.lineWidth = 6;
 ctx.strokeStyle = "#163a7a";
 ctx.strokeText(SOFA_TEXT.name, w / 2, h / 2, w - 30);
 ctx.fillText(SOFA_TEXT.name, w / 2, h / 2, w - 30);
 for (const side of [-1, 1]) {
  const x = w / 2 + side * (50 + open * 150);
  ctx.fillStyle = "#ffffff";
  for (const [dx, dy, r] of [[0, 0, 46], [side * 40, 14, 36], [-side * 38, 18, 34], [side * 10, -30, 32], [-side * 20, 40, 30]]) {
   ctx.beginPath();
   ctx.arc(x + dx, h / 2 + dy, r, 0, Math.PI * 2);
   ctx.fill();
  }
 }
 ctx.fillStyle = "rgba(0, 0, 0, 0.12)";
 for (let y = 0; y < h; y += 4) ctx.fillRect(0, y, w, 1);
 if (t < 0.35) {
  ctx.fillStyle = "#000000";
  const line = h * smooth(t / 0.35);
  ctx.fillRect(0, 0, w, (h - line) / 2);
  ctx.fillRect(0, (h + line) / 2, w, (h - line) / 2);
 }
}

function createGalaxy() {
 const size = 1024, mid = size / 2;
 const canvas = Object.assign(document.createElement("canvas"), { width: size, height: size });
 const ctx = canvas.getContext("2d");
 const core = ctx.createRadialGradient(mid, mid, 0, mid, mid, mid * 0.94);
 core.addColorStop(0, "rgba(255, 240, 210, 1)");
 core.addColorStop(0.2, "rgba(200, 150, 255, 0.45)");
 core.addColorStop(1, "rgba(0, 0, 0, 0)");
 ctx.fillStyle = core;
 ctx.fillRect(0, 0, size, size);
 for (let i = 0; i < 3000; i++) {
  const arm = i % 2, along = (i / 3000) * 3.2, spread = Math.sin(i * 12.9898) * 0.3;
  const angle = along * 2.2 + arm * Math.PI + spread, r = 40 + along * 136 + Math.sin(i * 78.233) * 14;
  ctx.fillStyle = `rgba(${200 + (i % 55)}, ${190 + (i % 40)}, 255, ${0.25 + (i % 7) / 10})`;
  ctx.beginPath();
  ctx.arc(mid + Math.cos(angle) * r, mid + Math.sin(angle) * r * 0.62, 1.2 + (i % 3) * 0.7, 0, Math.PI * 2);
  ctx.fill();
 }
 const texture = new THREE.CanvasTexture(canvas);
 texture.colorSpace = THREE.SRGBColorSpace;
 return texture;
}

function useTv() {
 return useMemo(() => {
  const canvas = Object.assign(document.createElement("canvas"), { width: 256, height: 192 });
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  const material = new THREE.MeshBasicMaterial({ color: "#050505", toneMapped: false });
  const light = addWarmSource({ ...ahead(TV, TV.turn, 0.8), y: base + 0.9, color: "#8fc4ff", power: 0, reach: 4.5, flicker: 0.08 });
  const tv = { on: false, t: 0 };
  return {
   tv,
   texture,
   material,
   switchOn: () => {
    Object.assign(tv, { on: true, t: 0 });
    Object.assign(material, { map: texture, color: new THREE.Color("#ffffff") });
    material.needsUpdate = true;
    emit("tele", { on: true });
   },
   switchOff: () => {
    tv.on = false;
    emit("tele", { on: false });
    Object.assign(material, { map: null, color: new THREE.Color("#050505") });
    material.needsUpdate = true;
    light.source.power = 0;
   },
   tick: (dt) => {
    if (!tv.on) return;
    tv.t += dt;
    if (tv.t < 3) {
     drawTv(canvas.getContext("2d"), tv.t);
     texture.needsUpdate = true;
    }
    light.source.power = Math.min(1, tv.t * 3) * (1.1 + Math.sin(tv.t * 9) * 0.12);
   },
   dispose: () => {
    light();
    texture.dispose();
    material.dispose();
   },
  };
 }, []);
}

export function Sofa() {
 const parts = useMemo(() => ({ sofa: createSofa(SOFA.width), tv: createTvSet(), rug: createRug(), thrusters: createThrusters(SOFA.width), galaxy: createGalaxy() }), []);
 const material = useMemo(() => growing({ gain: 1.6, cut: true }), []);
 const screen = useTv();
 const alien = useAlien(0.32);
 const sofa = useRef(null);
 const thrusters = useRef(null);
 const popper = useRef(null);
 const galaxy = useRef(null);
 const [cameo, setCameo] = useState(false);
 const run = useRef({ busy: false, seated: false, riding: false, last: 0, restore: null, zoom: null });
 useEffect(
  () => () => {
   [parts.sofa, parts.tv, parts.rug, parts.thrusters, parts.galaxy, material].forEach((one) => one.dispose());
   screen.dispose();
   run.current.restore?.();
  },
  [parts, material, screen],
 );

 const seatPlayer = () => {
  player.frozen = true;
  player.velocity.set(0, 0, 0);
  player.position.copy(sofa.current.localToWorld(point.copy(SEAT.player)));
  player.facing = FACING_TV;
  player.pose = { name: "Astro_SofaIdle" };
  player.act?.("Astro_SofaSitDown", { fade: 0.15 });
  woody.pin = { ...sofa.current.localToWorld(point.copy(SEAT.woody)), facing: FACING_TV, clip: "Woody_SitIdle" };
  run.current.riding = true;
  run.current.seated = true;
  screen.switchOn();
 };
 const release = () => {
  const s = run.current;
  s.riding = false;
  s.seated = false;
  woody.pin = null;
  screen.switchOff();
  s.restore?.();
  s.restore = null;
  Object.assign(player, { frozen: false, pose: null });
 };
 const standUp = async () => {
  const s = run.current;
  if (s.busy) return;
  s.busy = true;
  player.pose = null;
  await (player.act?.("Astro_SofaStandUp", { fade: 0.15 }) ?? wait(0.5));
  player.position.copy(sofa.current.localToWorld(point.set(0, 0, 0.95)));
  release();
  s.busy = false;
 };

 const gags = {
  1: async () => {
   woody.pin = { ...sofa.current.localToWorld(point.set(0, SOFA_SHAPE.seat, 0.1)), facing: SOFA.turn - Math.PI / 2, clip: "Woody_Sleep" };
   player.frozen = true;
   player.velocity.set(0, 0, 0);
   player.position.copy(sofa.current.localToWorld(point.set(-1.55, 0, 0.85)));
   player.facing = Math.atan2(player.position.x - SOFA.x, player.position.z - SOFA.z);
   await wait(0.6);
   await (player.act?.("Astro_Shrug", { fade: 0.2 }) ?? wait(1.2));
   await wait(2.2);
   release();
   return false;
  },
  2: async () => {
   seatPlayer();
   await wait(1.4);
   thrusters.current.visible = true;
   emit("sound", { id: "propulsor", x: SOFA.x, z: SOFA.z });
   const start = performance.now(), total = FLIGHT.rise + FLIGHT.lap + FLIGHT.land;
   await new Promise((resolve) => {
    run.current.flight = (now) => {
     const t = (now - start) / 1000;
     const up = t < FLIGHT.rise ? smooth(t / FLIGHT.rise) : t < FLIGHT.rise + FLIGHT.lap ? 1 : 1 - smooth((t - FLIGHT.rise - FLIGHT.lap) / FLIGHT.land);
     const around = smooth((t - FLIGHT.rise * 0.5) / (FLIGHT.lap + FLIGHT.rise * 0.5)) * Math.PI * 2;
     const reach = Math.sin(around / 2) * FLIGHT.wide;
     sofa.current.position.set(SOFA.x + Math.sin(SOFA.turn + Math.PI / 2 + around) * reach * 0.6, base + up * FLIGHT.high + Math.sin(t * 7) * 0.05 * up, SOFA.z + Math.cos(SOFA.turn + Math.PI / 2 + around) * reach * 0.6 - Math.sin(around) * reach * 0.3);
     sofa.current.rotation.set(Math.sin(t * 5) * 0.05 * up, SOFA.turn + around, Math.sin(around) * 0.25);
     aim(CAMERA, { x: sofa.current.position.x, y: sofa.current.position.y + 0.9, z: sofa.current.position.z });
     if (t >= total) resolve();
    };
   });
   run.current.flight = null;
   thrusters.current.visible = false;
   sofa.current.position.set(SOFA.x, base, SOFA.z);
   sofa.current.rotation.set(0, SOFA.turn, 0);
   aim(CAMERA, LOOK);
   dust(SOFA.x, base + 0.1, SOFA.z, { count: 10, speed: 2, size: 0.4, duration: 0.9 });
   return true;
  },
  3: async () => {
   seatPlayer();
   const loading = import("./Tesseract");
   setCameo(true);
   await Promise.all([loading, wait(1.4)]);
   await fade(1, 0.35);
   sofa.current.position.set(POCKET.x, POCKET.y, POCKET.z - 2);
   sofa.current.rotation.set(0, 0, 0);
   aim({ x: POCKET.x + 1.2, y: POCKET.y + 1.4, z: POCKET.z + 2.6 }, { x: POCKET.x, y: POCKET.y + 0.9, z: POCKET.z - 2 });
   await wait(0.25);
   await fade(0, 0.25);
   await wait(1.1);
   await fade(1, 0.3);
   sofa.current.position.set(SOFA.x, base, SOFA.z);
   sofa.current.rotation.set(0, SOFA.turn, 0);
   aim(CAMERA, LOOK);
   setCameo(false);
   await wait(0.25);
   await fade(0, 0.35);
   return true;
  },
  4: async () => {
   seatPlayer();
   await wait(1.3);
   const start = performance.now();
   await new Promise((resolve) => {
    run.current.flight = (now) => {
     const t = (now - start) / 1000;
     const up = t < 0.5 ? smooth(t / 0.5) : t < 2.3 ? 1 : 1 - smooth((t - 2.3) / 0.5);
     popper.current.visible = t < 2.8;
     popper.current.position.y = SOFA_SHAPE.seat - 0.45 + up * 0.55;
     popper.current.rotation.z = t > 0.6 && t < 2.2 ? Math.sin(t * 14) * 0.25 : 0;
     if (t >= 2.9) resolve();
    };
   });
   run.current.flight = null;
   popper.current.visible = false;
   return true;
  },
  5: async () => {
   seatPlayer();
   await wait(1.2);
   run.current.riding = false;
   const from = player.position.y;
   for (let t = 0; t <= 1; t += 1 / 30) {
    player.position.y = from - smooth(t) * 0.95;
    await wait(1 / 30);
   }
   dust(SOFA.x, base + 0.5, SOFA.z, { count: 8, speed: 1.2, size: 0.3, duration: 0.8 });
   await wait(0.7);
   const behind = sofa.current.localToWorld(point.set(0.3, 0, -1.0));
   player.pose = null;
   player.facing = FACING_TV;
   for (let t = 0; t <= 1; t += 1 / 30) {
    player.position.set(behind.x, base - 1 + smooth(t), behind.z);
    await wait(1 / 40);
   }
   await (player.act?.("Astro_Surprised", { fade: 0.15 }) ?? wait(0.8));
   await wait(0.8);
   release();
   return false;
  },
  6: async () => {
   seatPlayer();
   await wait(1.4);
   const start = performance.now(), from = { distance: rig.distance, lift: rig.lift };
   const sofaAt = { ...rig.focus }, centre = { x: 0, y: -PLANET.radius, z: 0 }, far = ORBIT_VIEW.distance * 2.6;
   // El foco baja al centro del planeta al ritmo al que se aleja la cámara, para no meterla bajo tierra
   const sinking = (distance) => smooth((distance - from.distance) / (ORBIT_VIEW.distance - from.distance));
   galaxy.current.visible = true;
   await new Promise((resolve) => {
    run.current.flight = (now, camera) => {
     const t = Math.min(1, (now - start) / 1000 / ZOOM_OUT.seconds);
     rig.distance = from.distance * Math.pow(far / from.distance, t);
     const k = sinking(rig.distance);
     Object.assign(rig.focus, { x: sofaAt.x + (centre.x - sofaAt.x) * k, y: sofaAt.y + (centre.y - sofaAt.y) * k, z: sofaAt.z + (centre.z - sofaAt.z) * k });
     rig.lift = from.lift + (1 - from.lift) * smooth(t * 1.5);
     rig.tilt = ORBIT_VIEW.tilt * k;
     rig.bend = k;
     rig.space = Math.min(1, t * 1.8);
     const look = point.set(centre.x, centre.y, centre.z).sub(camera.position).normalize();
     galaxy.current.position.copy(camera.position).addScaledVector(look, 1400);
     galaxy.current.quaternion.copy(camera.quaternion);
     galaxy.current.material.opacity = smooth((t - 0.55) / 0.4);
     if (t >= 1 && now - start > (ZOOM_OUT.seconds + ZOOM_OUT.hold) * 1000) resolve();
    };
   });
   run.current.flight = null;
   await fade(1, 0.06);
   galaxy.current.visible = false;
   Object.assign(rig, { bend: 0, space: 0, tilt: 0 });
   aim(CAMERA, LOOK);
   await wait(0.3);
   await fade(0, 0.12);
   return true;
  },
 };

 const sit = async () => {
  const s = run.current;
  if (s.busy) return;
  s.busy = true;
  const count = readCount();
  const gag = pickGag(count, s.last);
  saveCount(count + 1);
  s.last = gag;
  s.restore = shot(CAMERA, LOOK);
  const stays = await gags[gag]();
  emit("sofa", { gag });
  if (!stays && s.seated) release();
  s.busy = false;
 };

 useInteractable({
  position: () => ({ ...ahead(SOFA, SOFA.turn, 1.1), y: base }),
  radius: 1.6,
  height: 1.6,
  hint: () => (run.current.seated ? SOFA_TEXT.stand : SOFA_TEXT.sit),
  enabled: () => !run.current.busy && (run.current.seated || !player.frozen),
  action: () => (run.current.seated ? standUp() : sit()),
 });

 useFrame(({ camera }, rawDelta) => {
  const s = run.current;
  screen.tick(Math.min(rawDelta, 0.05));
  s.flight?.(performance.now(), camera);
  if (!s.riding) return;
  player.position.copy(sofa.current.localToWorld(point.copy(SEAT.player)));
  if (woody.pin?.clip === "Woody_SitIdle") Object.assign(woody.pin, sofa.current.localToWorld(point.copy(SEAT.woody)));
 });

 return (
  <>
   <mesh name="alfombra del salón" geometry={parts.rug} material={material} position={[SOFA.x + (TV.x - SOFA.x) * 0.5, base, SOFA.z + (TV.z - SOFA.z) * 0.5]} rotation-y={SOFA.turn} receiveShadow />
   <group ref={sofa} name="sofá" position={[SOFA.x, base, SOFA.z]} rotation-y={SOFA.turn}>
    <mesh geometry={parts.sofa} material={material} castShadow receiveShadow />
    <mesh ref={thrusters} geometry={parts.thrusters} material={material} visible={false} />
    <group ref={popper} position={[SEAT.alien, 0, 0.05]} visible={false}>
     <group scale={alien.size} position-y={-alien.feet * alien.size}>
      <primitive object={alien.body} />
     </group>
    </group>
   </group>
   <group name="tele" position={[TV.x, base, TV.z]} rotation-y={TV.turn}>
    <mesh geometry={parts.tv} material={material} castShadow receiveShadow />
    <mesh name="pantalla de la tele" material={screen.material} position={[0, TV_SHAPE.screen.y, TV_SHAPE.screen.z]}>
     <planeGeometry args={[TV_SHAPE.screen.width, TV_SHAPE.screen.height]} />
    </mesh>
   </group>
   <mesh ref={galaxy} name="galaxia" visible={false} scale={2600} frustumCulled={false} renderOrder={-6}>
    <planeGeometry />
    <meshBasicMaterial map={parts.galaxy} transparent opacity={0} depthWrite={false} fog={false} toneMapped={false} blending={THREE.AdditiveBlending} userData={{ flat: true }} />
   </mesh>
   {cameo && (
    <Suspense fallback={null}>
     <Tesseract onLeave={() => {}} />
    </Suspense>
   )}
  </>
 );
}

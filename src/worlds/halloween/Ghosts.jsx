import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import { attribute } from "three/tsl";
import { HAUNT } from "../../content/halloween";
import { emit, player, voyage } from "../../experience/state";
import { createGhost, createGhostMaterial } from "./ghost";
import { haunt } from "./sounds";

const FLY = { speed: 0.85, high: 0.85, bob: 0.22, sway: 0.7 };
const WALK = { speed: 0.62, hop: 0.035, pace: 6.4 };
const SCARE = { near: 2.7, time: 1.5, grow: 0.32, again: 9, away: 9, gone: [6, 14] };
const FADE = 1.1;
const LONG = 5;

let lastBoo = -SCARE.again;
let line = 0;
// Los de las puertas y los sueltos se turnan: dos sustos seguidos cansan
export function boo(time, { x, y, z }) {
 if (time - lastBoo < SCARE.again) return false;
 lastBoo = time;
 line = (line + 1) % HAUNT.boo.length;
 emit("toast", { text: HAUNT.boo[line], at: { x, y, z } });
 emit("woody-react", { clip: "Woody_ReactSurprised" });
 haunt(`fantasma-${1 + (line % 2)}`, { x, z }, { gain: 0.55 });
 return true;
}

const lengthOf = (route) => route.slice(1).reduce((sum, [x, z], i) => sum + Math.hypot(x - route[i][0], z - route[i][1]), 0);
function along(route, distance) {
 let left = distance;
 for (let i = 0; i < route.length - 1; i++) {
  const [ax, az] = route[i], [bx, bz] = route[i + 1], step = Math.hypot(bx - ax, bz - az);
  if (left <= step || i === route.length - 2) return { x: ax + ((bx - ax) * left) / step, z: az + ((bz - az) * left) / step, dx: (bx - ax) / step, dz: (bz - az) / step };
  left -= step;
 }
 return null;
}
const wrap = (angle) => Math.atan2(Math.sin(angle), Math.cos(angle));
const between = ([least, most]) => least + Math.random() * (most - least);

// Rondan por los caminos, unos flotando y otros a pie; si te acercas te dan el susto y se desvanecen
export function Ghosts({ name, routes, count, height, walks = false, alien = false }) {
 const mesh = useRef(null);
 const helper = useMemo(() => new THREE.Object3D(), []);
 const { ghosts, paths } = useMemo(() => {
  const long = routes.map((route) => ({ route, length: lengthOf(route) })).filter((one) => one.length > LONG);
  return {
   paths: long,
   ghosts: Array.from({ length: count }, (_, i) => {
    const path = long[Math.floor(((i + (walks ? 0.5 : 0)) / count) * long.length)];
    return { path, at: path.length * ((i * 0.37 + 0.2) % 1), way: i % 2 ? -1 : 1, turn: 0, fade: 0, step: i * 2.3, scare: 0, gone: 0, size: 0.92 + ((i * 0.31) % 1) * 0.22, x: 0, y: 0, z: 0 };
   }),
  };
 }, [routes, count, walks]);
 const model = useMemo(() => {
  const geometry = createGhost({ walks, alien });
  const values = () => new THREE.InstancedBufferAttribute(new Float32Array(count), 1).setUsage(THREE.DynamicDrawUsage);
  geometry.setAttribute("fade", values());
  geometry.setAttribute("step", values());
  return { geometry, material: createGhostMaterial({ lift: geometry.userData.lift, fade: attribute("fade", "float"), step: attribute("step", "float") }) };
 }, [walks, alien, count]);
 useEffect(
  () => () => {
   model.geometry.dispose();
   model.material.dispose();
  },
  [model],
 );

 useFrame(({ clock }, rawDelta) => {
  const dt = Math.min(rawDelta, 0.05), time = clock.elapsedTime, { position } = player, { fade, step } = model.geometry.attributes;
  ghosts.forEach((one, i) => {
   if (one.gone > 0) {
    one.gone -= dt;
    if (one.gone <= 0) {
     const free = paths.map((path) => ({ path, at: path.length * Math.random() })).filter(({ path, at }) => {
      const spot = along(path.route, at);
      return Math.hypot(spot.x - position.x, spot.z - position.z) > SCARE.away;
     });
     if (free.length) Object.assign(one, free[Math.floor(Math.random() * free.length)]);
     else one.gone = 1;
    }
   }
   const { speed } = walks ? WALK : FLY;
   if (!one.scare && one.gone <= 0) one.at += one.way * speed * dt;
   if (one.at < 0 || one.at > one.path.length) {
    one.way = one.at < 0 ? 1 : -1;
    one.at = THREE.MathUtils.clamp(one.at, 0, one.path.length);
   }
   const spot = along(one.path.route, one.at), sway = walks ? 0 : Math.sin(time * 0.7 + i * 2) * FLY.sway;
   const x = spot.x - spot.dz * sway, z = spot.z + spot.dx * sway;
   const close = one.gone <= 0 && !one.scare && one.fade > 0.8 && !player.hidden && voyage.phase === "idle" && Math.hypot(position.x - x, position.z - z) < SCARE.near && Math.abs(position.y - one.y) < 2.4;
   if (close && boo(time, { x, y: one.y + 1.7, z })) one.scare = 0.001;
   if (one.scare) {
    one.scare += dt / SCARE.time;
    if (one.scare >= 1) Object.assign(one, { scare: 0, gone: between(SCARE.gone), fade: 0 });
   }
   const heading = one.scare ? Math.atan2(position.x - x, position.z - z) : Math.atan2(spot.dx * one.way, spot.dz * one.way);
   one.turn += wrap(heading - one.turn) * Math.min(1, dt * (one.scare ? 14 : 2.5));
   const wanted = one.gone > 0 ? 0 : one.scare ? THREE.MathUtils.clamp((1 - one.scare) * 2.2, 0, 1) : 1;
   one.fade += THREE.MathUtils.clamp(wanted - one.fade, -dt / 0.25, dt / FADE);
   if (!one.scare) one.step += dt * (walks ? WALK.pace : 0);
   const floor = height(x, z), leap = Math.sin(Math.min(1, one.scare * 3) * Math.PI * 0.5);
   Object.assign(one, { x, z, y: floor + (walks ? Math.abs(Math.cos(one.step)) * WALK.hop : FLY.high + Math.sin(time * 1.3 + i * 1.9) * FLY.bob) });
   helper.position.set(x, one.y + (one.scare ? leap * 0.25 : 0), z);
   helper.rotation.set(one.scare ? 0.12 : walks ? 0.04 : 0.16, one.turn, Math.sin(walks ? one.step : time * 0.9 + i) * 0.05);
   helper.scale.setScalar(one.size * (1 + leap * SCARE.grow));
   helper.updateMatrix();
   mesh.current.setMatrixAt(i, helper.matrix);
   fade.array[i] = one.fade;
   step.array[i] = one.step;
  });
  mesh.current.instanceMatrix.needsUpdate = fade.needsUpdate = step.needsUpdate = true;
  if (import.meta.env.DEV) (window.__world.ghosts ??= {})[name] = ghosts;
 });
 return <instancedMesh ref={mesh} name={name} args={[model.geometry, model.material, count]} frustumCulled={false} renderOrder={5} />;
}

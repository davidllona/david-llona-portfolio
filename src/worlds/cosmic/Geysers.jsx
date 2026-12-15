import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { uniform } from "three/tsl";
import { useFrame } from "@react-three/fiber";
import { dust } from "../../experience/effects/pools";
import { emit, player } from "../../experience/state";
import { merge, piece } from "../living/kit/geometry";
import { beam, solid } from "./materials";
import { GEYSERS, ground } from "./layout";

const MOUTH = 0.75;
const LAUNCH = 9.5;
const REST = 1.4;
const PUFF = 0.45;
// Cada cierto tiempo revientan solos, aunque nadie los pise
const IDLE = { every: [12, 22], near: 30 };

function createVent() {
 return merge([
  piece(new THREE.CylinderGeometry(0.95, 1.25, 0.24, 12, 1, true), { color: "#4b3a78" }),
  piece(new THREE.TorusGeometry(0.95, 0.1, 6, 14).rotateX(Math.PI / 2), { color: "#6b56a8", position: [0, 0.12, 0] }),
 ]);
}

function erupt(spot, s) {
 Object.assign(s, { rest: REST, blast: 1, idle: IDLE.every[0] + Math.random() * (IDLE.every[1] - IDLE.every[0]) });
 emit("sound", { id: "geyser", x: spot.x, z: spot.z });
 emit("geiser", { x: spot.x, z: spot.z });
 dust(spot.x, spot.y + 0.3, spot.z, { count: 14, speed: 3.2, size: 0.42, duration: 1.1 });
}

export function Geysers() {
 const vent = useMemo(createVent, []);
 const rock = useMemo(() => solid(), []);
 const mouth = useMemo(() => new THREE.CircleGeometry(0.9, 20).rotateX(-Math.PI / 2), []);
 const glow = useMemo(() => new THREE.MeshBasicMaterial({ color: "#a6ffe4", toneMapped: false }), []);
 const column = useMemo(() => new THREE.CylinderGeometry(0.32, 0.6, 1, 12, 1, true).translate(0, 0.5, 0), []);
 const powers = useMemo(() => GEYSERS.map(() => uniform(0.2)), []);
 const rays = useMemo(() => powers.map((power) => beam(power, 0.55)), [powers]);
 useEffect(
  () => () => {
   [vent, rock, mouth, glow, column, ...rays].forEach((one) => one.dispose());
  },
  [vent, rock, mouth, glow, column, rays],
 );

 const spots = useMemo(() => GEYSERS.map((one) => ({ ...one, y: ground(one.x, one.z) })), []);
 const state = useRef(GEYSERS.map((_, i) => ({ rest: 0, blast: 0, puff: i * 0.15, idle: 5 + i * 4 })));
 const columns = useRef([]);
 useEffect(() => {
  if (import.meta.env.DEV) window.__world.geysers = state.current;
 }, []);

 useFrame(({ clock }, rawDelta) => {
  const dt = Math.min(rawDelta, 0.05);
  const time = clock.elapsedTime;
  const { position } = player;
  spots.forEach((spot, i) => {
   const s = state.current[i];
   s.rest = Math.max(0, s.rest - dt);
   s.blast = Math.max(0, s.blast - dt * 0.7);
   const far = Math.hypot(position.x - spot.x, position.z - spot.z);
   const over = far < MOUTH;
   if (over && player.grounded && !player.frozen && !player.hidden && s.rest === 0) {
    player.velocity.y = LAUNCH;
    player.grounded = false;
    erupt(spot, s);
   }
   if (far < IDLE.near) s.idle -= dt;
   if (s.idle <= 0 && s.rest === 0) erupt(spot, s);
   s.puff -= dt;
   if (s.puff < 0) {
    s.puff = PUFF;
    dust(spot.x + (Math.random() - 0.5) * 0.6, spot.y + 0.3, spot.z + (Math.random() - 0.5) * 0.6, { count: 1, speed: 0.9, size: 0.34, duration: 1.4 });
   }
   powers[i].value = 0.25 + Math.sin(time * 2.4 + i) * 0.08 + s.blast * 0.35;
   columns.current[i].scale.y = 1.6 + s.blast * 6;
  });
 });

 return (
  <group name="géiseres">
   {spots.map((spot, i) => (
    <group key={i} position={[spot.x, spot.y, spot.z]}>
     <mesh geometry={vent} material={rock} receiveShadow castShadow />
     <mesh geometry={mouth} material={glow} position-y={0.06} />
     <mesh ref={(node) => (columns.current[i] = node)} name="chorro del géiser" geometry={column} material={rays[i]} frustumCulled={false} />
    </group>
   ))}
  </group>
 );
}

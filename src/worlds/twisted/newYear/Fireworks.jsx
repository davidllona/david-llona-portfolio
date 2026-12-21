import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { MeshBasicNodeMaterial } from "three/webgpu";
import { useFrame } from "@react-three/fiber";
import { playSample } from "../../../audio/engine";
import { randomFrom } from "../../living/kit/geometry";
import { BELL } from "../layout";
import { TABLE } from "./grapes";

const COLORS = ["#ffd45a", "#ff5a5a", "#6dff9a", "#fff4dc", "#6ab8ff", "#ff8fd8"];
const ROCKETS = 12;
const SPARKS = 44;
const RISE = 1.1;
const LIFE = 2;
const DRAG = 1.5;
const GRAVITY = 2.6;
const BRIGHT = 2.6;
const helper = new THREE.Object3D();
// Detrás de la torre según se la mira desde la mesa, a la altura de la esfera: es lo que enseña la cámara durante el brindis
const AHEAD = new THREE.Vector3(BELL.x - TABLE.x, 0, BELL.z - TABLE.z).normalize();

function plan() {
 const random = randomFrom(0.31);
 return Array.from({ length: ROCKETS }, (_, i) => {
  const side = i % 2 ? 1 : -1, behind = 6 + random() * 5, across = side * (3.5 + random() * 5.5);
  const burst = new THREE.Vector3(BELL.x + AHEAD.x * behind - AHEAD.z * across, BELL.y - 3 + random() * 6, BELL.z + AHEAD.z * behind + AHEAD.x * across);
  const sparks = Array.from({ length: SPARKS }, () => {
   const y = random() * 2 - 1, angle = random() * Math.PI * 2, flat = Math.sqrt(1 - y * y);
   return new THREE.Vector3(Math.cos(angle) * flat, y, Math.sin(angle) * flat).multiplyScalar(3.4 + random() * 1.4);
  });
  return { at: i * 0.48 + random() * 0.3, from: new THREE.Vector3(burst.x + (random() - 0.5) * 2, BELL.y - 12, burst.z), burst, sparks, color: COLORS[i % COLORS.length] };
 });
}

const travel = (s) => (1 - Math.exp(-DRAG * s)) / DRAG;

export function Fireworks({ show }) {
 const rockets = useMemo(plan, []);
 const geometry = useMemo(() => new THREE.OctahedronGeometry(0.16, 0), []);
 const material = useMemo(() => new MeshBasicNodeMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, fog: false }), []);
 const mesh = useRef(null);
 const heard = useRef({ start: -1, launched: 0, burst: 0 });
 const end = rockets.at(-1).at + RISE + LIFE;

 useEffect(() => {
  const color = new THREE.Color();
  rockets.forEach((rocket, r) => {
   for (let k = 0; k <= SPARKS; k++) mesh.current.setColorAt(r * (SPARKS + 1) + k, color.set(rocket.color).multiplyScalar(BRIGHT));
  });
  mesh.current.instanceColor.needsUpdate = true;
  return () => {
   geometry.dispose();
   material.dispose();
  };
 }, [rockets, geometry, material]);

 useFrame(() => {
  const elapsed = show.start < 0 ? -1 : (performance.now() - show.start) / 1000;
  const group = mesh.current;
  group.visible = elapsed >= 0 && elapsed < end;
  if (!group.visible) return;
  const sound = heard.current;
  if (sound.start !== show.start) Object.assign(sound, { start: show.start, launched: 0, burst: 0 });
  rockets.forEach((rocket, r) => {
   const s = elapsed - rocket.at, base = r * (SPARKS + 1);
   if (s >= 0 && sound.launched <= r) {
    sound.launched = r + 1;
    playSample("cohete-noche", { gain: 0.16, rate: 0.9 + (r % 4) * 0.07, pan: r % 2 ? 0.45 : -0.45 });
   }
   if (s >= RISE && sound.burst <= r) {
    sound.burst = r + 1;
    playSample(`fuego-${1 + (r % 3)}`, { gain: 0.5, rate: 0.92 + (r % 5) * 0.04, pan: r % 2 ? 0.45 : -0.45 });
   }
   const rising = s >= 0 && s < RISE;
   helper.position.lerpVectors(rocket.from, rocket.burst, rising ? 1 - (1 - s / RISE) ** 2 : 0);
   helper.scale.setScalar(rising ? 0.7 : 0);
   helper.updateMatrix();
   group.setMatrixAt(base, helper.matrix);
   const age = s - RISE, alive = age >= 0 && age < LIFE;
   const size = alive ? Math.sqrt(1 - age / LIFE) * (age > LIFE * 0.6 && (r + Math.floor(age * 18)) % 2 ? 0.4 : 1) : 0;
   rocket.sparks.forEach((velocity, k) => {
    helper.position.copy(rocket.burst).addScaledVector(velocity, alive ? travel(age) : 0);
    helper.position.y -= alive ? 0.5 * GRAVITY * age * age : 0;
    helper.scale.setScalar(size);
    helper.updateMatrix();
    group.setMatrixAt(base + 1 + k, helper.matrix);
   });
  });
  group.instanceMatrix.needsUpdate = true;
 });

 return <instancedMesh ref={mesh} name="fuegos artificiales" args={[geometry, material, ROCKETS * (SPARKS + 1)]} frustumCulled={false} visible={false} />;
}

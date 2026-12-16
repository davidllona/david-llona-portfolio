import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import { useGLTF } from "@react-three/drei";
import { MeshBasicNodeMaterial } from "three/webgpu";
import { addWarmSource } from "../../../experience/lightSources";
import { lambert } from "../../../experience/materials";
import { emit } from "../../../experience/state";
import { merge, piece } from "../../living/kit/geometry";
import { createBentLamp, createHouse } from "../../twisted/models";
import { createTower } from "../../twisted/tower";
import { AWAY } from "../layout";

const HOOP_URL = "/models/living/court/canasta.glb";
const RIM = { radius: 0.37, y: 3, z: -5.6 };
const BALL = { r: 0.2, from: [-0.2, 3.1, -5.6], speed: [0.3, 4.8, 4.0], at: 0.9, gravity: 9.8 };
// El respaldo del sofá en su sitio; contra él rebota el balón
const BACKREST = { x: 1.15, y: [0, 0.88], z: [-0.475, -0.235] };
const box = (w, h, d) => new THREE.BoxGeometry(w, h, d).translate(0, h / 2, 0);

// Un cielo de fondo en degradado para que el rincón no flote en el vacío
function createBackdrop(top, bottom) {
 const sphere = new THREE.SphereGeometry(40, 24, 12);
 const colors = [], high = new THREE.Color(top), low = new THREE.Color(bottom), color = new THREE.Color();
 for (let i = 0; i < sphere.attributes.position.count; i++) color.lerpColors(low, high, Math.max(0, sphere.attributes.position.getY(i) / 40)).toArray(colors, i * 3);
 sphere.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
 return { geometry: sphere, material: new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, fog: false }) };
}

function createCourt() {
 const line = (w, d, x, z) => piece(box(w, 0.012, d), { color: "#fff6e8", position: [x, 0.06, z] });
 return merge([
  piece(new THREE.CylinderGeometry(16, 16, 0.1, 28).translate(0, -0.05, 0), { color: "#6fae4e", vary: 0.05 }),
  piece(box(12, 0.06, 9), { color: "#4c9a8c", position: [0, 0, -2.5] }),
  piece(box(3.7, 0.008, 4.4), { color: "#c8643c", position: [0, 0.058, -4.8] }),
  line(12, 0.1, 0, 1.95), line(12, 0.1, 0, -6.95), line(0.1, 9, -5.95, -2.5), line(0.1, 9, 5.95, -2.5), line(3.7, 0.1, 0, -2.6),
  ...[-1, 1].map((side) => piece(box(0.14, 0.16, 9.4), { color: "#c6c1b7", position: [side * 6.15, 0, -2.5] })),
 ]);
}

function useBall() {
 return useMemo(() => {
  const ball = { p: new THREE.Vector3(), v: new THREE.Vector3(), live: false };
  return {
   ball,
   throw: () => {
    ball.live = true;
    ball.p.set(...BALL.from);
    ball.v.set(...BALL.speed);
   },
   step: (dt) => {
    if (!ball.live) return;
    ball.v.y -= BALL.gravity * dt;
    ball.p.addScaledVector(ball.v, dt);
    const { p, v } = ball;
    const onTop = Math.abs(p.x) < BACKREST.x && p.z > BACKREST.z[0] && p.z < BACKREST.z[1] && p.y - BALL.r < BACKREST.y[1] && v.y < 0;
    if (onTop) {
     p.y = BACKREST.y[1] + BALL.r;
     v.set(v.x + 1.8, -v.y * 0.6, v.z * 0.5);
     emit("sound", { id: "ball-board" });
    }
    if (p.y < BALL.r + 0.06 && v.y < 0) {
     p.y = BALL.r + 0.06;
     v.set(v.x * 0.8, -v.y * 0.55, v.z * 0.8);
     if (Math.abs(v.y) > 0.6) emit("sound", { id: "ball-floor" });
    }
   },
  };
 }, []);
}

function Court({ start }) {
 const { scene } = useGLTF(HOOP_URL);
 const parts = useMemo(() => {
  const found = {};
  scene.traverse((node) => node.isMesh && (found[node.name] = node.geometry));
  return { ...found, floor: createCourt(), sky: createBackdrop("#3f9ef0", "#d8f0ff"), ball: new THREE.SphereGeometry(BALL.r, 16, 10) };
 }, [scene]);
 const material = useMemo(() => ({ ground: lambert(), hoop: lambert(), ball: lambert({ vertexColors: false, color: "#e8662a" }) }), []);
 const ball = useRef(null);
 const sim = useBall();
 useEffect(() => {
  const sun = addWarmSource({ ...AWAY.court, y: AWAY.court.y + 5, color: "#fff2dc", power: 2.4, reach: 18, flicker: 0 });
  return () => {
   sun();
   [parts.floor, parts.sky.geometry, parts.sky.material, parts.ball, ...Object.values(material)].forEach((one) => one.dispose());
  };
 }, [parts, material]);
 useFrame((_, delta) => {
  const t = (performance.now() - start) / 1000;
  if (start && t > BALL.at && !sim.ball.live) sim.throw();
  sim.step(Math.min(delta, 0.05));
  ball.current.visible = sim.ball.live;
  ball.current.position.copy(sim.ball.p);
  ball.current.rotation.x += delta * 6;
 });
 return (
  <>
   <mesh geometry={parts.sky.geometry} material={parts.sky.material} />
   <mesh name="pista del mundo 1" geometry={parts.floor} material={material.ground} receiveShadow />
   <group name="canasta" position={[0, RIM.y, RIM.z]} rotation-y={-Math.PI / 2} scale={RIM.radius}>
    <mesh geometry={parts.aro} material={material.hoop} castShadow />
    <mesh geometry={parts.red} material={material.hoop} />
   </group>
   <mesh ref={ball} name="balón" geometry={parts.ball} material={material.ball} visible={false} castShadow />
  </>
 );
}

const HOUSE = { x: -4.6, z: -6.5, turn: 0.55, scale: 0.62 };
const TOWER = { x: 2.6, z: -15, turn: -0.35, scale: 0.75 };
const LAMP = { x: -2.1, z: -0.6 };

function House() {
 const parts = useMemo(() => {
  const house = createHouse(), tower = createTower(), lamp = createBentLamp();
  return { house, tower, lamp, sky: createBackdrop("#0c0820", "#3e2a5e"), ground: merge([piece(new THREE.CylinderGeometry(18, 18, 0.1, 28).translate(0, -0.05, 0), { color: "#2a2440", vary: 0.08 })]) };
 }, []);
 const material = useMemo(() => ({ solid: new MeshBasicNodeMaterial({ vertexColors: true }), violet: new THREE.MeshBasicMaterial({ color: "#c283ff", toneMapped: false }), warm: new THREE.MeshBasicMaterial({ color: "#ffa64a", toneMapped: false }), dial: new THREE.MeshBasicMaterial({ color: "#ffd08a", toneMapped: false }), moon: new THREE.MeshBasicMaterial({ color: "#f4ecd8", fog: false }) }), []);
 useEffect(() => {
  const lights = [addWarmSource({ x: AWAY.house.x + LAMP.x, y: AWAY.house.y + 2.4, z: AWAY.house.z + LAMP.z, color: "#ffa552", power: 1.6, reach: 8, flicker: 0.07 }), addWarmSource({ x: AWAY.house.x - 2, y: AWAY.house.y + 2, z: AWAY.house.z - 3, color: "#b070ff", power: 1.2, reach: 9, flicker: 0.03 })];
  return () => {
   lights.forEach((off) => off());
   const { house, tower } = parts;
   [house.body, house.warm, house.acid, house.lantern, tower.body, tower.roof, tower.warm, tower.dial, tower.glow.warm, tower.glow.dial, parts.lamp, parts.ground, parts.sky.geometry, parts.sky.material, ...Object.values(material)].forEach((one) => one?.dispose?.());
  };
 }, [parts, material]);
 const { house, tower } = parts;
 return (
  <>
   <mesh geometry={parts.sky.geometry} material={parts.sky.material} />
   <mesh position={[-9, 14, -30]} material={material.moon}>
    <circleGeometry args={[2.2, 24]} />
   </mesh>
   <mesh geometry={parts.ground} material={material.solid} />
   <group name="casa torcida" position={[HOUSE.x, 0, HOUSE.z]} rotation-y={HOUSE.turn} scale={HOUSE.scale}>
    <mesh geometry={house.body} material={material.solid} />
    <mesh geometry={house.warm} material={material.violet} />
    <mesh geometry={house.lantern} material={material.warm} />
   </group>
   <group name="torre del reloj" position={[TOWER.x, 0, TOWER.z]} rotation-y={TOWER.turn} scale={TOWER.scale}>
    <mesh geometry={tower.body} material={material.solid} />
    <mesh geometry={tower.roof} material={material.solid} />
    <mesh geometry={tower.warm} material={material.warm} />
    <mesh geometry={tower.dial} material={material.dial} />
   </group>
   <mesh name="farola torcida" geometry={parts.lamp} material={material.solid} position={[LAMP.x, 0, LAMP.z]} rotation-y={-0.6} />
  </>
 );
}

// Los rincones de otros mundos a los que se va el sofá: la pista del mundo 1 y la casa torcida del mundo 2
export default function Elsewhere({ place, start }) {
 const at = AWAY[place];
 return <group position={[at.x, at.y, at.z]}>{place === "court" ? <Court start={start} /> : <House />}</group>;
}

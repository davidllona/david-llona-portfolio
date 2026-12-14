import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { uniform } from "three/tsl";
import { useFrame } from "@react-three/fiber";
import { useGLTF } from "@react-three/drei";
import { VISITOR as TEXT } from "../../content/cosmic";
import { useInteractable } from "../../experience/interact";
import { dust, ring } from "../../experience/effects/pools";
import { emit, player } from "../../experience/state";
import { beam, solid } from "./materials";
import { VISITOR, ground } from "./layout";
import { MODEL_URL } from "./useLabModel";

const SIZE = 0.72;
const HOVER = 0.3;
const PAINT = { "Light green": "#86d95b", Purple: "#5a3fd9", "Dark purple": "#1a0b33", Blue: "#43b8ff", "Light yellow": "#ffd35c" };
// Los adornos que flotan alrededor giran aparte del cuerpo
const ORBITING = new Set(["Blue", "Light yellow"]);
const LOOK_RANGE = 9;
const HANDS = 1.25;
const ACT = { greet: 1.1, rise: 2.2, hold: 1.2, height: 3.2 };

function split(scene, materials) {
 const body = new THREE.Group(), decor = new THREE.Group();
 scene.updateMatrixWorld(true);
 scene.traverse((node) => {
  if (!node.isMesh) return;
  const mesh = new THREE.Mesh(node.geometry, materials[node.material.name]);
  node.matrixWorld.decompose(mesh.position, mesh.quaternion, mesh.scale);
  mesh.castShadow = true;
  (ORBITING.has(node.material.name) ? decor : body).add(mesh);
 });
 const feet = new THREE.Box3().setFromObject(body).min.y;
 return { body, decor, feet };
}

export function Visitor() {
 const { scene } = useGLTF(MODEL_URL("alien"));
 const materials = useMemo(() => Object.fromEntries(Object.entries(PAINT).map(([name, color]) => [name, ORBITING.has(name) ? solid({ color, vertexColors: false, emissive: color, emissiveIntensity: 0.6 }) : solid({ color, vertexColors: false, flatShading: false })])), []);
 const parts = useMemo(() => split(scene, materials), [scene, materials]);
 const power = useMemo(() => uniform(0), []);
 const ray = useMemo(() => beam(power, 1.2), [power]);
 const rod = useMemo(() => new THREE.CylinderGeometry(0.05, 0.2, 1, 10, 1, true).translate(0, 0.5, 0), []);
 useEffect(
  () => () => {
   Object.values(materials).forEach((one) => one.dispose());
   ray.dispose();
   rod.dispose();
  },
  [materials, ray, rod],
 );

 const root = useRef(null);
 const shaft = useRef(null);
 const act = useRef({ phase: "idle", t: 0, said: 0, from: 0 });
 const base = useMemo(() => ground(VISITOR.x, VISITOR.z) + HOVER, []);
 const head = useMemo(() => ({ x: VISITOR.x, y: base + 2.2, z: VISITOR.z }), [base]);

 const release = () => {
  player.frozen = false;
  player.velocity.y = 0;
 };
 useEffect(() => {
  const state = act.current;
  if (import.meta.env.DEV) window.__world.visitor = state;
  return () => {
   if (state.phase === "rise" || state.phase === "hold") release();
  };
 }, []);

 const greet = () => {
  const state = act.current;
  Object.assign(state, { phase: "greet", t: 0 });
  emit("toast", { text: TEXT.greetings[state.said % TEXT.greetings.length], at: head });
  emit("sound", { id: "alien-hello", x: VISITOR.x, z: VISITOR.z });
  state.said += 1;
 };
 const use = useInteractable({
  position: VISITOR,
  radius: 2.6,
  height: 2.6,
  priority: 1,
  hint: TEXT.hint,
  enabled: () => act.current.phase === "idle" && !player.hidden,
  action: greet,
 });

 const to = useMemo(() => new THREE.Vector3(), []);
 const from = useMemo(() => new THREE.Vector3(), []);
 useFrame(({ clock }, rawDelta) => {
  const dt = Math.min(rawDelta, 0.05);
  const time = clock.elapsedTime;
  const state = act.current;
  state.t += dt;
  const { position } = player;

  if (state.phase === "greet" && state.t > ACT.greet) {
   Object.assign(state, { phase: "rise", t: 0, from: position.y });
   player.frozen = true;
   player.grounded = false;
   emit("sound", { id: "alien-beam", x: VISITOR.x, z: VISITOR.z });
   ring(position.x, position.y + 0.1, position.z, { size: 1.4, duration: 1.4 });
  } else if (state.phase === "rise" || state.phase === "hold") {
   const k = state.phase === "rise" ? THREE.MathUtils.smootherstep(state.t / ACT.rise, 0, 1) : 1;
   position.y = state.from + ACT.height * k + (state.phase === "hold" ? Math.sin(state.t * 4) * 0.08 : 0);
   player.velocity.y = 1;
   player.facing += dt * (state.phase === "rise" ? 2.4 : 3.6);
   if (Math.random() < dt * 6) dust(position.x + (Math.random() - 0.5) * 0.8, position.y + Math.random() * 1.4, position.z + (Math.random() - 0.5) * 0.8, { count: 1, speed: 0.4, size: 0.18, duration: 0.9 });
   if (state.phase === "rise" && state.t > ACT.rise) Object.assign(state, { phase: "hold", t: 0 });
   else if (state.phase === "hold" && state.t > ACT.hold) {
    Object.assign(state, { phase: "landing", t: 0 });
    release();
   }
  } else if (state.phase === "landing" && player.grounded) {
   Object.assign(state, { phase: "idle", t: 0 });
   emit("toast", { text: TEXT.landed, at: head });
   emit("secret", { id: "encuentro-cercano" });
   emit("woody-react", { clip: "Woody_ReactCurious", sound: "bark" });
  }

  const busy = state.phase !== "idle";
  const lifting = state.phase === "rise" || state.phase === "hold";
  power.value += ((lifting ? 1 : 0) - power.value) * Math.min(1, dt * 6);
  const group = root.current;
  group.position.y = base + Math.sin(time * 1.7) * 0.08 + (busy ? 0.25 : 0);
  const near = Math.hypot(position.x - VISITOR.x, position.z - VISITOR.z) < LOOK_RANGE;
  const facing = near || busy ? Math.atan2(position.x - VISITOR.x, position.z - VISITOR.z) : Math.sin(time * 0.3) * 0.6;
  const turn = Math.atan2(Math.sin(facing - group.rotation.y), Math.cos(facing - group.rotation.y));
  group.rotation.y += turn * Math.min(1, dt * 3);
  parts.body.rotation.z = Math.sin(time * 1.3) * (state.phase === "greet" ? 0.16 : 0.05);
  parts.decor.rotation.y += dt * (busy ? 2.2 : 0.5);
  parts.decor.children.forEach((one, i) => one.rotateY(dt * (1 + i * 0.3)));

  const bar = shaft.current;
  bar.visible = power.value > 0.02;
  if (!bar.visible) return;
  from.set(VISITOR.x, group.position.y + HANDS, VISITOR.z);
  to.set(position.x, position.y + 0.9, position.z).sub(from);
  bar.position.copy(from);
  bar.scale.set(1, to.length(), 1);
  bar.quaternion.setFromUnitVectors(THREE.Object3D.DEFAULT_UP, to.normalize());
 });

 return (
  <group name="alien">
   <group ref={root} position={[VISITOR.x, base, VISITOR.z]} {...use}>
    <group scale={SIZE} position-y={-parts.feet * SIZE}>
     <primitive object={parts.body} />
     <primitive object={parts.decor} />
    </group>
   </group>
   <mesh ref={shaft} name="rayo del alien" geometry={rod} material={ray} visible={false} frustumCulled={false} />
  </group>
 );
}

useGLTF.preload(MODEL_URL("alien"));

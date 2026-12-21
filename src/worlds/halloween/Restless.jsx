import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import { player } from "../../experience/state";
import { createBook, createBookMaterial, createBroom, createRockingChair, createWoodMaterial } from "./furniture";
import { haunt } from "./sounds";

const ROCK = { angle: 0.2, pace: 2.5, hush: 1.9 };
const SWEEP = { long: 0.75, pace: 2.3, near: 1.5, wake: 2.4 };
const TOMES = { ring: 1.05, pace: 0.55, high: 1.75 };
const COVERS = ["#8c2f45", "#2f5f7a", "#5a3f8c", "#3f6f4a"];
const away = ({ x, z }) => (player.hidden ? Infinity : Math.hypot(player.position.x - x, player.position.z - z));

export const restlessColliders = ({ chairs = [], brooms = [] }) => [...chairs.map(({ x, z }) => ({ x, z, r: 0.42 })), ...brooms.map(({ x, z }) => ({ x, z, r: 0.14 }))];

// Se mece sola y se para en seco en cuanto te acercas
function RockingChair({ x, y, z, turn, geometry, material }) {
 const body = useRef(null);
 const state = useRef({ t: x, force: 1, side: 0 });
 useFrame((_, rawDelta) => {
  const dt = Math.min(rawDelta, 0.05), one = state.current, near = away({ x, z }) < ROCK.hush;
  one.force += ((near ? 0 : 1) - one.force) * (1 - Math.exp(-dt * (near ? 9 : 0.6)));
  one.t += dt * ROCK.pace;
  const swing = Math.sin(one.t) * ROCK.angle * one.force * (0.75 + 0.25 * Math.sin(one.t * 0.13));
  body.current.rotation.x = swing;
  body.current.position.z = swing * 0.55;
  const side = Math.cos(one.t) > 0 ? 1 : -1;
  if (side !== one.side && one.force > 0.5 && away({ x, z }) < 9) haunt("mecedora", { x, z }, { gain: 0.16, rate: side > 0 ? 1 : 0.86 });
  one.side = side;
 });
 return (
  <group position={[x, y, z]} rotation-y={turn}>
   <mesh ref={body} name="mecedora" geometry={geometry} material={material} castShadow receiveShadow />
  </group>
 );
}

// Barre ella sola; si la pillas, se hace la escoba y se deja caer
function Broom({ x, y, z, turn, geometry, material }) {
 const body = useRef(null);
 const state = useRef({ t: 0, down: 0, speed: 0, rest: 0 });
 useFrame((_, rawDelta) => {
  const dt = Math.min(rawDelta, 0.05), one = state.current;
  if (away({ x, z }) < SWEEP.near) one.rest = SWEEP.wake;
  else one.rest = Math.max(0, one.rest - dt);
  if (one.rest > 0) {
   one.speed += dt * 9 * (0.15 + one.down);
   one.down = Math.min(1, one.down + one.speed * dt);
   if (one.down === 1 && one.speed) {
    if (one.speed > 1) haunt("portazo", { x, z }, { gain: 0.1, rate: 2.1 });
    one.speed = 0;
   }
  } else {
   one.speed = 0;
   one.down = Math.max(0, one.down - dt * 0.9);
   if (!one.down) one.t += dt * SWEEP.pace;
  }
  const stroke = Math.sin(one.t), up = 1 - one.down;
  body.current.position.set(Math.sin(one.t * 0.21) * SWEEP.long, Math.max(0, Math.cos(one.t)) * 0.05 * up + 0.07 * one.down, 0);
  body.current.rotation.set(0.12 * up, stroke * 0.25, stroke * 0.3 * up + one.down * (Math.PI / 2 - 0.06));
 });
 return (
  <group position={[x, y, z]} rotation-y={turn}>
   <mesh ref={body} name="escoba" geometry={geometry} material={material} castShadow />
  </group>
 );
}

function Tomes({ x, y, z }) {
 const mesh = useRef(null);
 const helper = useMemo(() => new THREE.Object3D(), []);
 const model = useMemo(() => {
  const geometry = createBook(), tone = new THREE.Color();
  geometry.setAttribute("beat", new THREE.InstancedBufferAttribute(new Float32Array(COVERS.map((_, i) => i * 1.9)), 1));
  geometry.setAttribute("tint", new THREE.InstancedBufferAttribute(new Float32Array(COVERS.flatMap((color) => tone.set(color).toArray())), 3));
  return { geometry, material: createBookMaterial() };
 }, []);
 useEffect(() => () => [model.geometry, model.material].forEach((one) => one.dispose()), [model]);
 useFrame(({ clock }) => {
  const time = clock.elapsedTime;
  COVERS.forEach((_, i) => {
   const angle = time * TOMES.pace + (i / COVERS.length) * Math.PI * 2, ring = TOMES.ring * (0.8 + 0.25 * Math.sin(time * 0.4 + i * 2));
   helper.position.set(x + Math.cos(angle) * ring, y + TOMES.high + Math.sin(time * 1.1 + i * 1.7) * 0.28, z + Math.sin(angle) * ring);
   helper.rotation.set(0, -angle, 0.22, "YXZ");
   helper.updateMatrix();
   mesh.current.setMatrixAt(i, helper.matrix);
  });
  mesh.current.instanceMatrix.needsUpdate = true;
 });
 return <instancedMesh ref={mesh} name="libros voladores" args={[model.geometry, model.material, COVERS.length]} castShadow frustumCulled={false} />;
}

export function Restless({ chairs = [], brooms = [], tomes = [] }) {
 const model = useMemo(() => ({ chair: createRockingChair(), broom: createBroom(), material: createWoodMaterial() }), []);
 useEffect(() => () => Object.values(model).forEach((one) => one.dispose()), [model]);
 return (
  <>
   {chairs.map((spot, i) => (
    <RockingChair key={i} {...spot} geometry={model.chair} material={model.material} />
   ))}
   {brooms.map((spot, i) => (
    <Broom key={i} {...spot} geometry={model.broom} material={model.material} />
   ))}
   {tomes.map((spot, i) => (
    <Tomes key={i} {...spot} />
   ))}
  </>
 );
}

import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { useGLTF } from "@react-three/drei";
import { useFrame } from "@react-three/fiber";
import { MeshBasicNodeMaterial } from "three/webgpu";
import { abs, length, max, smoothstep, uv, vec3 } from "three/tsl";
import { lambert } from "../../../experience/materials";
import { playSample } from "../../../audio/engine";
import { events } from "../../../experience/state";

const URL = "/models/living/navidad/papa-noel.glb";
// Cruza delante de la cámara mientras el cohete sube, subiendo por la mitad de arriba (más bajo parecía aparcado entre las casas, más alto lo tapa el aviso de logro), y se va antes de que salgan las cartas de los planetas
const FLIGHT = { delay: 2.2, duration: 4.4, distance: 15, size: 3.4, low: -0.08, rise: 0.22, arc: 0.12, face: 0.6, wave: 0.42, beat: 7.5 };
const TRAIL = { count: 120, life: 1.3, every: 0.016, size: 0.42 };
let flown = false;

function partsOf(scene) {
 const parts = {};
 scene.traverse((node) => {
  if (!node.isMesh) return;
  const geometry = new THREE.BufferGeometry();
  const { position, color } = node.geometry.attributes;
  geometry.setAttribute("position", position);
  geometry.setAttribute("color", new THREE.BufferAttribute(Float32Array.from({ length: color.count * 3 }, (_, i) => color.getComponent(Math.floor(i / 3), i % 3)), 3));
  geometry.setIndex(node.geometry.index);
  parts[node.name] = { geometry, pivot: node.position.clone() };
 });
 return parts;
}

function createSparkle() {
 const material = new MeshBasicNodeMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
 material.userData.flat = true;
 const p = uv().sub(0.5);
 const cross = max(smoothstep(0.07, 0, abs(p.x)).mul(smoothstep(0.5, 0, abs(p.y))), smoothstep(0.07, 0, abs(p.y)).mul(smoothstep(0.5, 0, abs(p.x))));
 const glow = smoothstep(0.5, 0, length(p)).pow(2);
 material.colorNode = vec3(1, 0.86, 0.55);
 material.opacityNode = max(cross, glow).mul(0.95);
 return material;
}

export function SantaFlyby() {
 const { scene } = useGLTF(URL);
 const parts = useMemo(() => partsOf(scene), [scene]);
 const material = useMemo(() => {
  const made = lambert();
  made.userData.flat = true;
  return made;
 }, []);
 const sparkle = useMemo(createSparkle, []);
 const quad = useMemo(() => new THREE.PlaneGeometry(1, 1), []);
 useEffect(
  () => () => {
   Object.values(parts).forEach((one) => one.geometry.dispose());
   [material, sparkle, quad].forEach((one) => one.dispose());
  },
  [parts, material, sparkle, quad],
 );

 const group = useRef(null);
 const arm = useRef(null);
 const trail = useRef(null);
 const flight = useRef({ t: 0, active: false, rang: false, spawn: 0, next: 0, sparks: Array.from({ length: TRAIL.count }, () => ({ at: new THREE.Vector3(), age: TRAIL.life, drift: new THREE.Vector3() })) });
 const basis = useMemo(() => ({ right: new THREE.Vector3(), up: new THREE.Vector3(), back: new THREE.Vector3(), face: new THREE.Vector3(), side: new THREE.Vector3(), matrix: new THREE.Matrix4(), spark: new THREE.Matrix4(), scale: new THREE.Vector3() }), []);

 useEffect(() => {
  const onShip = (event) => {
   if (event.detail?.phase !== "launch" || flown) return;
   flown = true;
   Object.assign(flight.current, { t: -FLIGHT.delay, active: true, rang: false });
  };
  events.addEventListener("ship", onShip);
  if (import.meta.env.DEV) window.__world.santa = { flight: flight.current, again: () => (flown = false) };
  return () => events.removeEventListener("ship", onShip);
 }, []);

 useFrame(({ camera, size, clock }, rawDelta) => {
  const dt = Math.min(rawDelta, 0.05);
  const state = flight.current;
  if (state.active) state.t += dt;
  const flying = state.active && state.t >= 0;
  group.current.visible = flying;
  if (flying && !state.rang) {
   state.rang = true;
   playSample("campanas", { gain: 0.42 });
  }
  const k = state.t / FLIGHT.duration;
  if (flying && k >= 1) state.active = false;

  const { right, up, back, face, side, matrix, spark, scale } = basis;
  right.setFromMatrixColumn(camera.matrixWorld, 0);
  up.setFromMatrixColumn(camera.matrixWorld, 1);
  back.setFromMatrixColumn(camera.matrixWorld, 2);
  if (flying && k < 1) {
   const tall = FLIGHT.distance * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
   // En un móvil en vertical el trineo, a su tamaño, ocupaba toda la pantalla
   const sled = FLIGHT.size * Math.min(1, (size.width / size.height) * 1.3);
   const wide = tall * (size.width / size.height) + sled;
   const g = group.current;
   g.position.copy(camera.position).addScaledVector(back, -FLIGHT.distance).addScaledVector(right, -wide + 2 * wide * k).addScaledVector(up, tall * (FLIGHT.low + FLIGHT.rise * k + FLIGHT.arc * Math.sin(k * Math.PI)));
   face.copy(right).addScaledVector(back, FLIGHT.face).normalize();
   side.crossVectors(up, face).normalize();
   matrix.makeBasis(side, up, face);
   g.quaternion.setFromRotationMatrix(matrix);
   g.scale.setScalar(sled);
   arm.current.rotation.z = Math.sin(clock.elapsedTime * FLIGHT.beat) * FLIGHT.wave;
   state.next -= dt;
   while (state.next < 0) {
    state.next += TRAIL.every;
    const one = state.sparks[state.spawn++ % TRAIL.count];
    one.at.copy(g.position).addScaledVector(face, -sled * 0.45).addScaledVector(up, sled * (0.08 + Math.random() * 0.2)).addScaledVector(side, (Math.random() - 0.5) * sled * 0.4);
    one.drift.set((Math.random() - 0.5) * 0.4, -0.35 - Math.random() * 0.4, (Math.random() - 0.5) * 0.4);
    one.age = 0;
   }
  }
  const mesh = trail.current;
  let alive = 0;
  for (const one of state.sparks) {
   if (one.age >= TRAIL.life) continue;
   one.age += dt;
   one.at.addScaledVector(one.drift, dt);
   const fade = Math.max(0, 1 - one.age / TRAIL.life);
   scale.setScalar(TRAIL.size * fade * (0.6 + 0.4 * Math.sin(one.age * 20 + alive)));
   spark.compose(one.at, camera.quaternion, scale);
   mesh.setMatrixAt(alive++, spark);
  }
  mesh.count = alive;
  mesh.instanceMatrix.needsUpdate = true;
 });

 return (
  <>
   <group ref={group} name="Papá Noel" visible={false}>
    <mesh geometry={parts.cuerpo.geometry} material={material} frustumCulled={false} />
    <group ref={arm} position={parts.brazo.pivot}>
     <mesh geometry={parts.brazo.geometry} material={material} frustumCulled={false} />
    </group>
   </group>
   <instancedMesh ref={trail} name="estela de Papá Noel" args={[quad, sparkle, TRAIL.count]} frustumCulled={false} />
  </>
 );
}

useGLTF.preload(URL);

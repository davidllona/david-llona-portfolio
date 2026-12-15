import { Suspense, lazy, useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import { atan, float, mix, positionGeometry, sin, smoothstep, vec3 } from "three/tsl";
import { RIFT_TEXT } from "../../../content/guinos";
import { unlit } from "../../../experience/materials";
import { say } from "../../../experience/speech";
import { emit, player, rig, woody } from "../../../experience/state";
import { uniforms } from "../../../experience/theme";
import { POCKET, RIFT, ground, pocket } from "../layout";
import { night } from "../materials";
import { createSandwich } from "./models";
import { fade, wait } from "./shared";

const Tesseract = lazy(() => import("./Tesseract"));
const base = ground(RIFT.x, RIFT.z);
const CENTRE = new THREE.Vector3(RIFT.x, base + RIFT.lift, RIFT.z);
const HOME = { x: RIFT.x + 0.4, z: RIFT.z + 2.4 };
const DOG = { x: RIFT.x + 1.5, z: RIFT.z + 2.0 };
const INSIDE = { distance: 0.62, music: 0.25 };
const torso = new THREE.Vector3();
const HOLE = { r: 1.05, disc: [1.3, 2.7], halo: [1.02, 1.32] };

// Esfera negra, disco de acreción cálido girando y un anillo de luz que siempre mira a cámara
function createHole() {
 const glow = (inner, outer, { strength = 1, swirl = false } = {}) => {
  const material = unlit({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false, toneMapped: false });
  const r = positionGeometry.xy.length(), k = r.sub(inner).div(outer - inner);
  const turning = sin(atan(positionGeometry.y, positionGeometry.x).mul(7).add(r.mul(5)).sub(uniforms.uTime.mul(1.4))).mul(0.25).add(0.75);
  material.colorNode = mix(vec3(1.6, 1.3, 0.85), vec3(1.0, 0.38, 0.08), k).mul(strength);
  material.opacityNode = smoothstep(1, 0.2, k).mul(smoothstep(0, 0.08, k)).mul(swirl ? turning : float(0.9));
  return material;
 };
 return {
  sphere: new THREE.SphereGeometry(HOLE.r, 24, 16),
  disc: new THREE.RingGeometry(...HOLE.disc, 64, 2),
  halo: new THREE.RingGeometry(...HOLE.halo, 48, 1),
  material: { sphere: new THREE.MeshBasicMaterial({ color: "#000000", fog: false }), disc: glow(...HOLE.disc, { swirl: true }), halo: glow(...HOLE.halo, { strength: 1.2 }) },
 };
}

// De noche flota sobre la colina un agujero negro; quien salta dentro acaba en las estanterías
export function Rift() {
 const hole = useMemo(createHole, []);
 const sandwich = useMemo(createSandwich, []);
 const group = useRef(null);
 const snack = useRef(null);
 const halo = useRef(null);
 const [inside, setInside] = useState(false);
 const busy = useRef(false);
 useEffect(() => () => [hole.sphere, hole.disc, hole.halo, ...Object.values(hole.material), sandwich].forEach((one) => one.dispose()), [hole, sandwich]);

 const enter = async () => {
  busy.current = true;
  player.frozen = true;
  emit("sound", { id: "propulsor" });
  await fade(1, 0.7);
  woody.pin = { x: DOG.x, y: ground(DOG.x, DOG.z), z: DOG.z, facing: Math.atan2(DOG.x - HOME.x, DOG.z - HOME.z), clip: "Woody_SitIdle" };
  snack.current.visible = true;
  pocket.on = true;
  player.position.set(POCKET.x, POCKET.y + 1.2, POCKET.z + 2.5);
  player.velocity.set(0, 0, 0);
  player.facing = 0;
  rig.distance = INSIDE.distance;
  emit("musica", { level: INSIDE.music });
  setInside(true);
  await wait(0.4);
  player.frozen = false;
  await fade(0, 0.9);
  busy.current = false;
 };
 const leave = async () => {
  if (busy.current) return;
  busy.current = true;
  player.frozen = true;
  await fade(1, 0.7);
  pocket.on = false;
  setInside(false);
  player.position.set(HOME.x, ground(HOME.x, HOME.z), HOME.z);
  player.velocity.set(0, 0, 0);
  player.facing = Math.atan2(HOME.x - DOG.x, HOME.z - DOG.z);
  rig.distance = 1;
  emit("musica", { level: 1 });
  player.frozen = false;
  await fade(0, 0.9);
  say(RIFT_TEXT.back, { now: true });
  await wait(5);
  if (woody.pin?.x === DOG.x) woody.pin = null;
  snack.current.visible = false;
  busy.current = false;
 };

 useFrame(({ camera }) => {
  const open = night.value > 0.5;
  group.current.visible = open;
  if (!open || busy.current || inside) return;
  halo.current.quaternion.copy(camera.quaternion);
  torso.set(player.position.x, player.position.y + 1, player.position.z);
  if (torso.distanceTo(CENTRE) < 1.4 && !player.hidden) enter();
 });
 useEffect(
  () => () => {
   if (!pocket.on) return;
   pocket.on = false;
   rig.distance = 1;
  },
  [],
 );

 return (
  <>
   <group ref={group} name="agujero en el cielo" position={CENTRE.toArray()} visible={false}>
    <mesh geometry={hole.sphere} material={hole.material.sphere} />
    <mesh geometry={hole.disc} material={hole.material.disc} rotation={[1.25, 0, 0.2]} renderOrder={5} />
    <mesh ref={halo} geometry={hole.halo} material={hole.material.halo} renderOrder={5} />
   </group>
   <mesh ref={snack} name="bocadillo de Woody" geometry={sandwich} position={[DOG.x - 0.35, ground(DOG.x, DOG.z) + 0.02, DOG.z + 0.25]} visible={false}>
    <meshLambertMaterial vertexColors />
   </mesh>
   {inside && (
    <Suspense fallback={null}>
     <Tesseract onLeave={leave} />
    </Suspense>
   )}
  </>
 );
}

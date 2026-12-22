import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { abs, attribute, cameraPosition, cameraWorldMatrix, float, fract, positionGeometry, sin, smoothstep, vec3, vec4 } from "three/tsl";
import { MeshBasicNodeMaterial } from "three/webgpu";
import { playSample } from "../../../audio/engine";
import { player } from "../../../experience/state";
import { uniforms } from "../../../experience/theme";
import { createBat } from "../bat";
import { MOON_AT, MOON_FAR, MOON_RADIUS } from "../moon";

const FLOCK = { count: 11, away: 190, size: 6.4, every: 24, cross: 9 };
// Se les oye, bajo y de lejos, cuando van llegando al disco de la luna
const SOUND = { at: 2.4, gain: 0.11 };
const REACH = (MOON_RADIUS / MOON_FAR) * FLOCK.away;

// Una bandada que cruza la luna de lado a lado. Va pegada a la cámara, como la luna: se ve desde cualquier sitio
export function MoonBats() {
 const geometry = useMemo(() => {
  const instanced = new THREE.InstancedBufferGeometry();
  instanced.setAttribute("position", createBat().attributes.position);
  const seeds = Array.from({ length: FLOCK.count }, (_, i) => [((i * 0.618) % 1) - 0.5, ((i * 0.383 + 0.2) % 1) - 0.5, (i * 0.271) % 1]);
  instanced.setAttribute("seed", new THREE.InstancedBufferAttribute(new Float32Array(seeds.flat()), 3));
  instanced.instanceCount = FLOCK.count;
  instanced.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e5);
  return instanced;
 }, []);
 const material = useMemo(() => {
  const one = new MeshBasicNodeMaterial({ color: "#0b0816", side: THREE.DoubleSide, fog: false, transparent: true, depthWrite: false });
  one.userData.flat = true;
  const { uTime } = uniforms;
  const seed = attribute("seed", "vec3"), trip = uTime.div(FLOCK.every), k = fract(trip).mul(FLOCK.every / FLOCK.cross);
  // Unas veces cruzan hacia un lado y otras hacia el otro
  const way = fract(trip.floor().mul(0.5)).greaterThan(0.25).select(float(1), float(-1));
  const along = k.sub(0.5).mul(3.6).add(seed.x.mul(0.9)).mul(way);
  const rise = seed.y.mul(0.95).add(sin(uTime.mul(1.3).add(seed.z.mul(9))).mul(0.08)).add(along.mul(0.12));
  const right = cameraWorldMatrix.mul(vec4(1, 0, 0, 0)).xyz, up = vec3(0, 1, 0);
  const centre = cameraPosition.add(vec3(MOON_AT.x, MOON_AT.y, MOON_AT.z).mul(FLOCK.away)).add(right.mul(along.mul(REACH))).add(up.mul(rise.mul(REACH)));
  const wing = positionGeometry, size = seed.z.mul(0.5).add(0.75).mul(FLOCK.size);
  const flap = sin(uTime.mul(11).add(seed.z.mul(30))).mul(0.8).add(0.15).mul(abs(wing.z));
  // De frente a quien mira: las alas a los lados y el cuerpo, corto, en medio
  one.positionNode = centre.add(right.mul(wing.z.add(wing.x.mul(0.25)).mul(size))).add(up.mul(wing.y.add(flap).add(wing.x.mul(0.55)).mul(size)));
  one.opacityNode = smoothstep(1.9, 1.3, abs(along)).mul(k.lessThan(1).select(float(1), float(0)));
  return one;
 }, []);
 const heard = useRef(-1);
 useFrame(() => {
  const trip = uniforms.uTime.value / FLOCK.every, pass = Math.floor(trip);
  if (pass === heard.current || (trip - pass) * FLOCK.every < SOUND.at) return;
  const first = heard.current < 0;
  heard.current = pass;
  // Al entrar a media pasada no suena: ya han cruzado
  if (first || player.hidden || (trip - pass) * FLOCK.every > SOUND.at + 1) return;
  playSample("murcielagos", { gain: SOUND.gain, pan: pass % 2 ? 0.35 : -0.35 });
 });
 useEffect(
  () => () => {
   geometry.dispose();
   material.dispose();
  },
  [geometry, material],
 );
 return <mesh name="murciélagos ante la luna" geometry={geometry} material={material} frustumCulled={false} renderOrder={-7} />;
}

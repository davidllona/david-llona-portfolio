import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import { normalView, positionLocal, sin, uniform, vec3 } from "three/tsl";
import { terminalCard } from "../../content/contact";
import { CONTACT_ICONS } from "../../experience/contactIcons";
import { useInteractable } from "../../experience/interact";
import { unlit } from "../../experience/materials";
import { emit, ui } from "../../experience/state";
import { uniforms } from "../../experience/theme";
import { ANTENNA, TERMINALS, footing } from "./layout";
import { powered } from "./materials";
import { ENERGY, TERMINAL_SCREEN, createTerminal } from "./models";

const RISE = 2.6;
const TERMINAL_FOOT = 0.6;
const BEAM = 70;
const WAVE = 4.5;

// Un haz lima muy fino que se apaga hacia arriba: late entero, como un corazón, y por dentro le suben pulsos
function createBeam(level) {
 const material = unlit({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false, toneMapped: false });
 const pulse = sin(positionLocal.y.mul(0.3).sub(uniforms.uTime.mul(2))).mul(0.5).add(0.5).pow(3);
 const beat = sin(uniforms.uTime.mul(3.4)).mul(0.5).add(0.5).pow(2);
 const fade = positionLocal.y.div(BEAM).oneMinus().pow(1.8);
 material.colorNode = vec3(0.62, 1.05, 0.16);
 material.opacityNode = level.mul(normalView.z.abs().pow(1.5)).mul(fade).mul(pulse.mul(0.6).add(0.2)).mul(beat.mul(0.6).add(0.4));
 return material;
}

function Terminal({ spot, geometry, material }) {
 const y = footing(spot.x, spot.z, TERMINAL_FOOT);
 const texture = useMemo(() => CONTACT_ICONS[spot.id](), [spot.id]);
 useEffect(() => () => texture.dispose(), [texture]);
 useInteractable({
  position: spot.use,
  radius: 1.5,
  height: 2.0,
  // Dos terminales quedan pegados al anillo de una máquina: delante de su pantalla mandan ellos
  priority: 2,
  hint: spot.id === "Email" ? "Escribirme un email" : `Abrir ${spot.id}`,
  enabled: () => !ui.open,
  action: () => {
   emit("sound", { id: "ui-open" });
   emit("open", { ...terminalCard(spot.id), at: { x: spot.x, y: y + TERMINAL_SCREEN.y, z: spot.z, distance: 0.6 } });
  },
 });
 return (
  <group name={`terminal de ${spot.id}`} position={[spot.x, y - 0.04, spot.z]} rotation-y={spot.turn}>
   <mesh geometry={geometry} material={material} castShadow receiveShadow />
   <group position={[0, TERMINAL_SCREEN.y - 0.37, TERMINAL_SCREEN.z - 0.015]} rotation-x={TERMINAL_SCREEN.tilt}>
    <mesh name={`pantalla de ${spot.id}`} position={[0, 0.37, 0.07]}>
     <planeGeometry args={[TERMINAL_SCREEN.width, TERMINAL_SCREEN.height]} />
     <meshBasicMaterial color={spot.color} transparent opacity={0.22} toneMapped={false} />
    </mesh>
    <mesh position={[0, 0.37, 0.075]}>
     <planeGeometry args={[0.46, 0.46]} />
     <meshBasicMaterial map={texture} transparent toneMapped={false} />
    </mesh>
   </group>
  </group>
 );
}

export function Signal({ level, top }) {
 const models = useMemo(() => Object.fromEntries(TERMINALS.map((spot) => [spot.id, createTerminal(spot.color)])), []);
 const material = useMemo(() => powered(uniform(1), { gain: 2 }), []);
 const glow = useMemo(
  () => ({
   rings: [0, 1, 2].map(() => new THREE.MeshBasicMaterial({ color: ENERGY, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false })),
   wave: new THREE.MeshBasicMaterial({ color: "#9ffbe9", transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, side: THREE.DoubleSide }),
  }),
  [],
 );
 const beamLevel = useMemo(() => uniform(0), []);
 const beamMaterial = useMemo(() => createBeam(beamLevel), [beamLevel]);
 const shapes = useMemo(() => ({ ring: new THREE.TorusGeometry(1, 0.05, 6, 32).rotateX(Math.PI / 2), wave: new THREE.RingGeometry(0.93, 1, 72).rotateX(-Math.PI / 2), beam: new THREE.CylinderGeometry(0.04, 0.09, BEAM, 8, 1, true).translate(0, BEAM / 2, 0) }), []);
 const beam = useRef(null);
 useEffect(
  () => () => {
   Object.values(models).forEach((one) => one.dispose());
   material.dispose();
   [...glow.rings, glow.wave, beamMaterial].forEach((one) => one.dispose());
   Object.values(shapes).forEach((one) => one.dispose());
  },
  [models, material, glow, beamMaterial, shapes],
 );
 const rings = useRef([]);
 const wave = useRef(null);
 const memo = useRef({ was: 0, wave: -1 });
 useFrame(({ clock }, rawDelta) => {
  const delta = Math.min(rawDelta, 0.05);
  const on = level();
  const state = memo.current;
  if (on > 0.5 && state.was <= 0.5) state.wave = 0;
  state.was = on;
  if (state.wave >= 0) {
   state.wave += delta / WAVE;
   const k = Math.min(1, state.wave);
   wave.current.visible = k < 1;
   wave.current.scale.setScalar(1 + k * 70);
   glow.wave.opacity = 0.75 * (1 - k);
   if (k >= 1) state.wave = -1;
  } else wave.current.visible = false;
  beam.current.visible = on > 0.02;
  beamLevel.value = on;
  rings.current.forEach((mesh, i) => {
   if (!mesh) return;
   const phase = ((clock.elapsedTime + (i * RISE) / 3) % RISE) / RISE;
   mesh.visible = on > 0.01;
   mesh.position.y = top[1] + phase * 6;
   mesh.scale.setScalar(0.6 + phase * 2.6);
   mesh.material.opacity = on * 0.85 * (1 - phase);
  });
  if (import.meta.env.DEV) window.__world.signal = { level: on, rings: rings.current.filter((one) => one?.visible).length, wave: state.wave };
 });
 return (
  <>
   {TERMINALS.map((spot) => (
    <Terminal key={spot.id} spot={spot} geometry={models[spot.id]} material={material} />
   ))}
   {[0, 1, 2].map((i) => (
    <mesh key={i} ref={(node) => (rings.current[i] = node)} name="anillo de señal" geometry={shapes.ring} material={glow.rings[i]} position={[top[0], top[1], top[2]]} visible={false} renderOrder={6} frustumCulled={false} />
   ))}
   <mesh ref={beam} name="haz de la antena" geometry={shapes.beam} material={beamMaterial} position={top} visible={false} renderOrder={6} frustumCulled={false} />
   <mesh ref={wave} name="onda de luz" geometry={shapes.wave} material={glow.wave} position={[ANTENNA.x, 0.3, ANTENNA.z]} visible={false} renderOrder={6} frustumCulled={false} />
  </>
 );
}

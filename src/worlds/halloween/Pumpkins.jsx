import { useEffect, useLayoutEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import { addWarmSource } from "../../experience/lightSources";
import { createPumpkinMaterial, createShell } from "./pumpkin";

const helper = new THREE.Object3D();
// Solo hay unas pocas luces para todo el mundo: una vela apagada no puede quitarle el sitio a una farola
const LIT = 0.05;
const shine = (item, light) => addWarmSource({ x: item.x + Math.sin(item.turn) * 0.7, y: item.y + 0.35, z: item.z + Math.cos(item.turn) * 0.7, reach: 4, flicker: 0.1, color: "#ff9a45", ...light, power: light.power * item.lit });

// Calabazas talladas con su vela. «onFrame» cambia lo que alumbra cada una (lit) y, si salta, su altura y su giro (lift, spin)
export function Pumpkins({ name, items, level, light, onFrame }) {
 const mesh = useRef(null);
 const { geometry, lit } = useMemo(() => {
  const shell = createShell();
  const values = (pick) => new THREE.InstancedBufferAttribute(new Float32Array(items.map(pick)), 1);
  shell.setAttribute("face", values((item) => item.face));
  shell.setAttribute("spark", values((_, i) => i * 1.37));
  shell.setAttribute("lit", values((item) => item.lit));
  shell.attributes.lit.setUsage(THREE.DynamicDrawUsage);
  return { geometry: shell, lit: shell.attributes.lit };
 }, [items]);
 const material = useMemo(() => createPumpkinMaterial(level), [level]);
 const lights = useRef([]);

 const place = (item, i) => {
  helper.position.set(item.x, item.y + (item.lift ?? 0), item.z);
  helper.rotation.set(0, item.turn + (item.spin ?? 0), 0);
  helper.scale.setScalar(item.scale);
  helper.updateMatrix();
  mesh.current.setMatrixAt(i, helper.matrix);
 };
 useLayoutEffect(() => {
  items.forEach(place);
  mesh.current.instanceMatrix.needsUpdate = true;
  mesh.current.computeBoundingSphere();
 }, [items]);
 useEffect(() => {
  if (!light) return undefined;
  const on = (lights.current = items.map((item) => (item.lit > LIT ? shine(item, light) : null)));
  return () => on.forEach((stop) => stop?.());
 }, [items, light]);
 useEffect(
  () => () => {
   geometry.dispose();
   material.dispose();
  },
  [geometry, material],
 );

 useFrame((_, rawDelta) => {
  if (!onFrame) return;
  const dt = Math.min(rawDelta, 0.05);
  items.forEach((item, i) => {
   const { lift, spin } = item;
   onFrame(item, dt);
   if (lit.array[i] !== item.lit) {
    lit.array[i] = item.lit;
    lit.needsUpdate = true;
    if (light) {
     const stop = lights.current[i];
     if (item.lit > LIT && !stop) lights.current[i] = shine(item, light);
     else if (item.lit <= LIT && stop) lights.current[i] = stop() && null;
     else if (stop) stop.source.power = light.power * item.lit;
    }
   }
   if (lift !== item.lift || spin !== item.spin) {
    place(item, i);
    mesh.current.instanceMatrix.needsUpdate = true;
   }
  });
 });

 return <instancedMesh ref={mesh} name={name} args={[geometry, material.material, items.length]} userData={{ rests: 0 }} castShadow receiveShadow />;
}

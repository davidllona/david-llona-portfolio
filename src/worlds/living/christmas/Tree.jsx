import { useEffect, useMemo } from "react";
import * as THREE from "three";
import { useGLTF } from "@react-three/drei";
import { attribute, float, mix, select, sin, uv } from "three/tsl";
import { lambert } from "../../../experience/materials";
import { addWarmSource } from "../../../experience/lightSources";
import { uniforms } from "../../../experience/theme";
import { groundHeight } from "../layout";
import { TREE } from "./places";

const URL = "/models/living/navidad/arbol.glb";

function partsOf(scene) {
 const parts = {};
 scene.traverse((node) => {
  if (!node.isMesh) return;
  const geometry = new THREE.BufferGeometry();
  const { position, color, uv: phase } = node.geometry.attributes;
  geometry.setAttribute("position", position);
  geometry.setAttribute("color", new THREE.BufferAttribute(Float32Array.from({ length: color.count * 3 }, (_, i) => color.getComponent(Math.floor(i / 3), i % 3)), 3));
  if (phase) geometry.setAttribute("uv", phase);
  geometry.setIndex(node.geometry.index);
  parts[node.name] = geometry;
 });
 return parts;
}

function createLightsMaterial() {
 const material = lambert();
 material.userData.snow = 0;
 const phase = uv().x;
 const twinkle = sin(uniforms.uTime.mul(1.5).add(phase.mul(Math.PI * 2))).mul(0.5).add(0.5);
 // La estrella de la punta (u = 2) no parpadea
 const shine = select(phase.greaterThan(1.5), float(1), mix(0.25, 1, twinkle.mul(twinkle)));
 material.emissiveNode = attribute("color", "vec3").mul(shine).mul(uniforms.uGlow).mul(1.7);
 return material;
}

export function ChristmasTree() {
 const { scene } = useGLTF(URL);
 const parts = useMemo(() => partsOf(scene), [scene]);
 const materials = useMemo(() => ({ body: lambert(), lights: createLightsMaterial() }), []);
 useEffect(() => {
  const stop = addWarmSource({ x: TREE.x, y: 1.8, z: TREE.z, reach: 8, power: 0.85, flicker: 0.04, color: "#ffc98a" });
  return () => {
   stop();
   Object.values(parts).forEach((one) => one.dispose());
   Object.values(materials).forEach((one) => one.dispose());
  };
 }, [parts, materials]);

 return (
  <group name="árbol de Navidad" position={[TREE.x, groundHeight(TREE.x, TREE.z) - 0.02, TREE.z]} rotation-y={TREE.turn} scale={TREE.height}>
   <mesh geometry={parts.arbol} material={materials.body} castShadow receiveShadow />
   <mesh name="luces del árbol" geometry={parts.luces} material={materials.lights} castShadow />
  </group>
 );
}

useGLTF.preload(URL);

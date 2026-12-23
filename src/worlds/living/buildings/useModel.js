import { useEffect, useMemo } from "react";
import * as THREE from "three";
import { useGLTF } from "@react-three/drei";
import { attribute, float, uniform, vec3 } from "three/tsl";
import { withSeeThrough } from "../../../experience/environment/seeThrough";
import { lambert } from "../../../experience/materials";
import { uniforms } from "../../../experience/theme";

const modelUrl = (name) => `/models/living/${name.includes("/") ? name : `buildings/${name}`}.glb`;
export const preloadModel = (name) => useGLTF.preload(modelUrl(name));

// De qué color se encienden las ventanas al anochecer; Halloween lo cambia
export const windowLight = uniform(new THREE.Color().setRGB(1, 0.74, 0.42));
const GLASS = vec3(1.0, 0.82, 0.5);

export function useModel(name) {
 const { scene } = useGLTF(modelUrl(name));
 const geometry = useMemo(() => {
  let source = null;
  scene.traverse((node) => node.isMesh && (source = node.geometry));
  const made = new THREE.BufferGeometry();
  made.setAttribute("position", source.attributes.position);
  made.setIndex(source.index);
  const from = source.attributes.color;
  const colors = new Float32Array(from.count * 3);
  for (let i = 0; i < from.count; i++) colors.set([from.getX(i), from.getY(i), from.getZ(i)], i * 3);
  made.setAttribute("color", new THREE.BufferAttribute(colors, 3));
  made.computeVertexNormals();
  made.computeBoundingBox();
  made.computeBoundingSphere();
  return made;
 }, [scene]);
 useEffect(() => () => geometry.dispose(), [geometry]);
 return geometry;
}

export function createModelMaterial({ seeThrough = true, glow = 1.25 } = {}) {
 const material = lambert({ side: THREE.DoubleSide, userData: { crisp: true } });
 const colour = attribute("color", "vec3");
 const window = float(1).sub(colour.sub(GLASS).length().mul(30).clamp(0, 1));
 material.emissiveNode = windowLight.mul(window).mul(uniforms.uGlow).mul(glow);
 return seeThrough ? withSeeThrough(material, { whole: true, both: true }) : material;
}

import { useMemo } from "react";
import { useGLTF } from "@react-three/drei";

export const buildingUrl = (name) => `/models/living/${name}.glb`;

export function useBuilding(name) {
 const { scene } = useGLTF(buildingUrl(name));
 return useMemo(() => {
  let geometry = null;
  const anchors = {};
  scene.updateMatrixWorld(true);
  scene.traverse((node) => {
   if (node.isMesh) {
    geometry = node.geometry;
    if (!geometry.attributes.normal) geometry.computeVertexNormals();
    geometry.computeBoundingSphere();
   } else if (node !== scene && node.name) {
    anchors[node.name] = { position: node.position.toArray(), rotation: [node.rotation.x, node.rotation.y, node.rotation.z], size: node.scale.toArray() };
   }
  });
  return { geometry, anchors };
 }, [scene]);
}

export const preloadBuilding = (name) => useGLTF.preload(buildingUrl(name));

import { useEffect, useMemo } from "react";
import * as THREE from "three";
import { useGLTF } from "@react-three/drei";
import { solid } from "./materials";
import { MODEL_URL } from "./useLabModel";

const PAINT = { "Light green": "#86d95b", Purple: "#5a3fd9", "Dark purple": "#1a0b33", Blue: "#43b8ff", "Light yellow": "#ffd35c" };
const ORBITING = new Set(["Blue", "Light yellow"]);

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

// El alien en piezas: el cuerpo y, aparte, los adornos que orbitan; cada llamada da una copia propia
export function useAlien(size) {
 const { scene } = useGLTF(MODEL_URL("alien"));
 const materials = useMemo(() => Object.fromEntries(Object.entries(PAINT).map(([name, color]) => [name, ORBITING.has(name) ? solid({ color, vertexColors: false, emissive: color, emissiveIntensity: 0.6 }) : solid({ color, vertexColors: false, flatShading: false })])), []);
 useEffect(() => () => Object.values(materials).forEach((one) => one.dispose()), [materials]);
 return useMemo(() => ({ ...split(scene, materials), size }), [scene, materials, size]);
}

useGLTF.preload(MODEL_URL("alien"));

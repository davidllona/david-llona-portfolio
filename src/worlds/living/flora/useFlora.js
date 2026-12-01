import { useMemo } from "react";
import * as THREE from "three";
import { useGLTF } from "@react-three/drei";
import { MODELS } from "./species";

const url = (name) => `/models/living/flora/${name}.glb`;
const NAMES = Object.keys(MODELS);
NAMES.forEach((name) => useGLTF.preload(url(name)));

const low = new THREE.Color(), high = new THREE.Color(), mixed = new THREE.Color();

function paint(shape, { bark, leaf, vary = 0.14 }) {
 const { position, index, mask } = shape;
 const colors = new Float32Array(position.count * 3);
 for (let i = 0; i < position.count; i++) {
  const t = mask.getX(i);
  if (mask.getY(i) > 0.5) {
   low.set(leaf[0]);
   high.set(leaf[1]);
   mixed.copy(low).lerp(high, t).multiplyScalar(1 - vary / 2 + mask.getZ(i) * vary);
  } else {
   low.set(bark[0]);
   high.set(bark[1]);
   mixed.copy(low).lerp(high, t).multiplyScalar(0.75 + 0.25 * Math.min(1, position.getY(i) / 2.5));
  }
  colors.set([mixed.r, mixed.g, mixed.b], i * 3);
 }
 const geometry = new THREE.BufferGeometry();
 geometry.setAttribute("position", position);
 geometry.setAttribute("color", new THREE.BufferAttribute(colors, 3));
 geometry.setIndex(index);
 geometry.computeVertexNormals();
 geometry.computeBoundingBox();
 geometry.computeBoundingSphere();
 return geometry;
}

export function useFlora(names = NAMES) {
 const files = useGLTF(names.map(url));
 return useMemo(() => {
  const shapes = {};
  const point = new THREE.Vector3();
  files.forEach(({ scene }, n) => {
   scene.updateMatrixWorld(true);
   scene.traverse((node) => {
    if (!node.isMesh) return;
    const source = node.geometry.attributes.position;
    const position = new THREE.BufferAttribute(new Float32Array(source.count * 3), 3);
    for (let i = 0; i < source.count; i++) position.setXYZ(i, ...point.fromBufferAttribute(source, i).applyMatrix4(node.matrixWorld).toArray());
    shapes[names[n]] = { position, index: node.geometry.index, mask: node.geometry.attributes.color };
   });
  });
  return (name, palette) => paint(shapes[name], palette);
 }, [files, names]);
}

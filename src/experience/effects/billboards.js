import { useMemo } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import { uniform } from "three/tsl";
import { ui } from "../state";

export const STILL = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

// Cuántas partículas de temporada tocan: menos en móvil y en calidad baja, y ninguna si se ha pedido menos movimiento
export const amount = (count, quality) => (STILL ? 0 : Math.round(count * (quality === "low" ? 0.25 : ui.touch ? 0.45 : 1)));

export function billboards(count, attributes) {
 const plane = new THREE.PlaneGeometry(1, 1);
 const geometry = new THREE.InstancedBufferGeometry();
 geometry.setAttribute("position", plane.attributes.position);
 geometry.setAttribute("uv", plane.attributes.uv);
 geometry.setIndex(plane.index);
 for (const [name, size, values] of attributes) geometry.setAttribute(name, new THREE.InstancedBufferAttribute(new Float32Array(values), size));
 geometry.instanceCount = count;
 geometry.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e5);
 return geometry;
}

export function useCameraBasis() {
 const basis = useMemo(() => ({ right: uniform(new THREE.Vector3(1, 0, 0)), up: uniform(new THREE.Vector3(0, 1, 0)) }), []);
 useFrame(({ camera }) => {
  basis.right.value.setFromMatrixColumn(camera.matrixWorld, 0);
  basis.up.value.setFromMatrixColumn(camera.matrixWorld, 1);
 });
 return basis;
}

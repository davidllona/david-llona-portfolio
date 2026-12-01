import * as THREE from "three";
import { ConvexGeometry } from "three/examples/jsm/geometries/ConvexGeometry.js";

export const COBBLE_TONES = ["#d3ccbe", "#c2b9a9", "#ddd6c8", "#b7ae9f", "#cabfab", "#bdb6ad"];

export const SLAB_THICKNESS = 0.1;
export function createSlab() {
 const points = [];
 const h = SLAB_THICKNESS / 2, bevel = 0.02;
 for (const sx of [-1, 1]) {
  for (const sz of [-1, 1]) {
   points.push(new THREE.Vector3(sx * 0.5, -h, sz * 0.5), new THREE.Vector3(sx * 0.5, h - bevel, sz * 0.5), new THREE.Vector3(sx * (0.5 - 0.035), h, sz * (0.5 - 0.035)));
  }
 }
 const geometry = new ConvexGeometry(points);
 const normal = geometry.attributes.normal;
 const colors = new Float32Array(normal.count * 3);
 for (let i = 0; i < normal.count; i++) colors.fill(normal.getY(i) > 0.9 ? 1 : 0.72, i * 3, i * 3 + 3);
 geometry.setAttribute("color", new THREE.BufferAttribute(colors, 3));
 return geometry;
}

import * as THREE from "three";

export function createBat() {
 const positions = [
  0.14, 0, 0, -0.12, 0.03, 0, -0.12, -0.03, 0,
  0.06, 0, 0, -0.06, 0, 0, 0.02, 0.02, 0.36,
  -0.06, 0, 0, -0.1, 0.02, 0.3, 0.02, 0.02, 0.36,
  0.06, 0, 0, 0.02, 0.02, -0.36, -0.06, 0, 0,
  -0.06, 0, 0, 0.02, 0.02, -0.36, -0.1, 0.02, -0.3,
 ];
 const geometry = new THREE.BufferGeometry();
 geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
 return geometry;
}

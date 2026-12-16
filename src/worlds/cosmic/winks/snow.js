import * as THREE from "three";
import { attribute, fract, positionLocal, sin, vec3 } from "three/tsl";
import { MeshBasicNodeMaterial } from "three/webgpu";
import { uniforms } from "../../../experience/theme";
import { merge, piece, randomFrom } from "../../living/kit/geometry";

// Una nube pequeña que nieva solo encima del sofá; cada copo baja oscilando y vuelve a salir arriba
const FLAKES = { count: 260, box: [3, 2.6, 1.8], fall: 0.22 };

export function createSnow() {
 const random = randomFrom(0.31), parts = [], spots = [];
 const [width, height, depth] = FLAKES.box;
 for (let i = 0; i < FLAKES.count; i++) {
  const flake = piece(new THREE.OctahedronGeometry(0.018 + random() * 0.014, 0));
  const spot = [(random() - 0.5) * width, (random() - 0.5) * depth, random()];
  parts.push(flake);
  spots.push(...Array.from({ length: flake.attributes.position.count }, () => spot).flat());
 }
 const geometry = merge(parts);
 geometry.setAttribute("spot", new THREE.Float32BufferAttribute(spots, 3));
 const material = new MeshBasicNodeMaterial({ transparent: true, opacity: 0.9, depthWrite: false });
 const spot = attribute("spot", "vec3");
 const drift = sin(uniforms.uTime.mul(1.3).add(spot.z.mul(40))).mul(0.12);
 material.positionNode = positionLocal.add(vec3(spot.x.add(drift), fract(spot.z.sub(uniforms.uTime.mul(FLAKES.fall))).mul(height), spot.y));
 material.colorNode = vec3(0.96, 0.98, 1);
 const mesh = new THREE.Mesh(geometry, material);
 mesh.frustumCulled = false;
 return mesh;
}

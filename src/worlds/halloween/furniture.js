import * as THREE from "three";
import { attribute, float, positionGeometry, sin, vec3 } from "three/tsl";
import { withSeeThrough } from "../../experience/environment/seeThrough";
import { lambert } from "../../experience/materials";
import { uniforms } from "../../experience/theme";
import { merge, piece, tube } from "../../kit/geometry";

const TIMBER = { dark: "#4a3140", mid: "#6d4a4c", light: "#94695a" };
const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const wood = (seed) => ({ bottom: TIMBER.dark, top: TIMBER.light, vary: 0.12, seed });

// Apoya en el suelo por el centro de los balancines: ahí es donde gira
export function createRockingChair() {
 const parts = [piece(box(0.62, 0.06, 0.6), { ...wood(2), position: [0, 0.5, 0] }), piece(box(0.6, 0.05, 0.52), { bottom: "#7a2f45", top: "#a8445a", position: [0, 0.55, 0.01] })];
 for (const x of [-0.27, 0.27]) {
  const runner = Array.from({ length: 9 }, (_, i) => {
   const a = (i / 8 - 0.5) * 1.05;
   return [x, 1.1 - Math.cos(a) * 1.07, Math.sin(a) * 1.07];
  });
  parts.push(
   piece(tube(runner, () => 0.035, { sides: 5, segments: 10 }), { color: TIMBER.mid }),
   piece(box(0.055, 0.48, 0.055), { ...wood(4), position: [x, 0.27, 0.25] }),
   piece(box(0.055, 0.48, 0.055), { ...wood(5), position: [x, 0.27, -0.25] }),
   piece(box(0.05, 0.27, 0.05), { ...wood(6), position: [x * 1.1, 0.66, 0.25] }),
   piece(box(0.09, 0.045, 0.6), { ...wood(7), position: [x * 1.1, 0.81, 0.02] }),
   piece(box(0.06, 0.86, 0.06), { ...wood(8), position: [x, 0.92, -0.35], rotation: [-0.18, 0, 0] }),
  );
 }
 for (let i = 0; i < 4; i++) parts.push(piece(box(0.06, 0.66, 0.03), { ...wood(10 + i), position: [-0.165 + i * 0.11, 0.9, -0.345], rotation: [-0.18, 0, 0] }));
 parts.push(piece(box(0.66, 0.15, 0.06), { ...wood(20), position: [0, 1.3, -0.42], rotation: [-0.18, 0, 0] }));
 return merge(parts);
}

// De pie, con las cerdas en el suelo
export function createBroom() {
 const parts = [piece(tube([[0, 0.38, 0], [0.012, 0.9, 0.01], [-0.012, 1.32, 0], [0, 1.68, 0]], () => 0.026, { sides: 6, segments: 6 }), { bottom: TIMBER.dark, top: TIMBER.light })];
 for (let i = 0; i < 26; i++) {
  const angle = i * 2.4, r = Math.sqrt((i + 0.5) / 26), x = Math.cos(angle) * r, z = Math.sin(angle) * r;
  parts.push(piece(tube([[x * 0.05, 0.5, z * 0.04], [x * 0.12, 0.26, z * 0.08], [x * 0.19, 0.01 + (i % 3) * 0.015, z * 0.12]], (t) => 0.021 - t * 0.008, { sides: 4, segments: 3 }), { bottom: "#a8843e", top: "#d8b463", vary: 0.16, seed: i + 1 }));
 }
 for (const y of [0.3, 0.42]) parts.push(piece(new THREE.CylinderGeometry(0.075, 0.1, 0.035, 8), { color: "#8c3a4a", position: [0, y, 0], scale: [1.2, 1, 0.9] }));
 return merge(parts);
}

// Abierto por el lomo: cada mitad del libro hace de ala
export function createBook() {
 const parts = [];
 for (const side of [-1, 1]) {
  parts.push(piece(box(0.24, 0.018, 0.34).translate(side * 0.12, 0, 0), { color: "#ffffff" }), piece(box(0.21, 0.035, 0.3).translate(side * 0.11, 0.026, 0), { bottom: "#d8c39a", top: "#fff3d2" }));
 }
 const book = merge(parts), colors = book.attributes.color, cover = new Float32Array(colors.count);
 for (let i = 0; i < colors.count; i++) cover[i] = colors.getX(i) > 0.99 && colors.getZ(i) > 0.99 ? 1 : 0;
 book.setAttribute("cover", new THREE.BufferAttribute(cover, 1));
 return book;
}

export function createBookMaterial() {
 const material = lambert({ side: THREE.DoubleSide });
 const at = positionGeometry, beat = attribute("beat", "float");
 const flap = sin(uniforms.uTime.mul(7).add(beat)).mul(0.62).add(0.22);
 material.positionNode = vec3(at.x.mul(flap.cos()).sub(at.y.mul(flap.sin()).mul(at.x.sign())), at.x.abs().mul(flap.sin()).add(at.y.mul(flap.cos())), at.z);
 const skin = attribute("color", "vec3"), cover = attribute("cover", "float");
 material.colorNode = cover.greaterThan(float(0.5)).select(attribute("tint", "vec3"), skin);
 material.emissiveNode = material.colorNode.mul(vec3(0.2, 0.24, 0.34));
 return material;
}

export const createWoodMaterial = () => {
 const material = withSeeThrough(lambert());
 material.emissiveNode = attribute("color", "vec3").mul(vec3(0.1, 0.12, 0.2));
 return material;
};

// Lo que choca de las mecedoras y las escobas
export const restlessColliders = ({ chairs = [], brooms = [] }) => [...chairs.map(({ x, z }) => ({ x, z, r: 0.42 })), ...brooms.map(({ x, z }) => ({ x, z, r: 0.14 }))];

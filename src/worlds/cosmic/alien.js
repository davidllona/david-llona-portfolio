import { useEffect, useMemo } from "react";
import * as THREE from "three";
import { useGLTF } from "@react-three/drei";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { solid } from "./materials";
import { MODEL_URL } from "./useLabModel";

// Los eventos lo visten: cambian su pintura y le ponen algo encima antes de que se construya
export const wardrobe = { Wears: null };
export const PAINT = { "Light green": "#86d95b", Purple: "#5a3fd9", "Dark purple": "#1a0b33", Blue: "#43b8ff", "Light yellow": "#ffd35c" };
const ORBITING = new Set(["Blue", "Light yellow"]);

// Los dos brazos son una sola pieza que cruza el cuerpo: se parte por el centro y el de la derecha cuelga de su hombro para poder saludar
const ARMS = "Vert003";
const SHOULDER = 0.18;
const pending = new THREE.Vector3();

function sideOf(geometry, keep) {
 const position = geometry.attributes.position, index = geometry.index.array, kept = [];
 for (let i = 0; i < index.length; i += 3) {
  const x = (position.getX(index[i]) + position.getX(index[i + 1]) + position.getX(index[i + 2])) / 3;
  if (keep(x)) kept.push(index[i], index[i + 1], index[i + 2]);
 }
 const part = geometry.clone();
 part.setIndex(kept);
 return part;
}

function splitArms(node, material, body) {
 const left = new THREE.Mesh(sideOf(node.geometry, (x) => x < SHOULDER), material);
 node.matrixWorld.decompose(left.position, left.quaternion, left.scale);
 const arm = new THREE.Group();
 arm.position.copy(pending.set(SHOULDER, 0, 0).applyMatrix4(node.matrixWorld));
 const right = new THREE.Mesh(sideOf(node.geometry, (x) => x >= SHOULDER), material);
 new THREE.Matrix4().makeTranslation(-arm.position.x, -arm.position.y, -arm.position.z).multiply(node.matrixWorld).decompose(right.position, right.quaternion, right.scale);
 arm.add(right);
 body.add(left, arm);
 [left, right].forEach((one) => (one.castShadow = true));
 return arm;
}

function split(scene, materials) {
 const body = new THREE.Group(), decor = new THREE.Group();
 let arm = null;
 scene.updateMatrixWorld(true);
 scene.traverse((node) => {
  if (!node.isMesh) return;
  const material = materials[node.material.name];
  if (node.name.replaceAll(".", "") === ARMS && node.geometry.index) {
   arm = splitArms(node, material, body);
   return;
  }
  const mesh = new THREE.Mesh(node.geometry, material);
  node.matrixWorld.decompose(mesh.position, mesh.quaternion, mesh.scale);
  mesh.castShadow = true;
  (ORBITING.has(node.material.name) ? decor : body).add(mesh);
 });
 const feet = new THREE.Box3().setFromObject(body).min.y;
 return { body, decor, feet, arm: arm ?? new THREE.Group() };
}

// El alien en piezas: el cuerpo con su brazo derecho, que gira desde el hombro, y aparte los adornos que orbitan; cada llamada da una copia propia
export function useAlien(size) {
 const { scene } = useGLTF(MODEL_URL("alien"));
 const materials = useMemo(() => Object.fromEntries(Object.entries(PAINT).map(([name, color]) => [name, ORBITING.has(name) ? solid({ color, vertexColors: false, emissive: color, emissiveIntensity: 0.6 }) : solid({ color, vertexColors: false, flatShading: false })])), []);
 useEffect(() => () => Object.values(materials).forEach((one) => one.dispose()), [materials]);
 return useMemo(() => ({ ...split(scene, materials), size }), [scene, materials, size]);
}

// El mismo alien en una sola malla, con la pintura en los vértices y sin los adornos que orbitan: así caben varios en una sola llamada.
// Mide uno de alto y tiene la base en su origen
function whole(scene) {
 const parts = [], at = new THREE.Vector3(), turn = new THREE.Matrix3(), color = new THREE.Color();
 scene.updateMatrixWorld(true);
 scene.traverse((node) => {
  if (!node.isMesh || ORBITING.has(node.material.name)) return;
  const { position, normal } = node.geometry.attributes, count = position.count;
  const made = { position: new Float32Array(count * 3), normal: new Float32Array(count * 3), color: new Float32Array(count * 3) };
  turn.getNormalMatrix(node.matrixWorld);
  color.set(PAINT[node.material.name]);
  for (let i = 0; i < count; i++) {
   at.fromBufferAttribute(position, i).applyMatrix4(node.matrixWorld).toArray(made.position, i * 3);
   at.fromBufferAttribute(normal, i).applyMatrix3(turn).normalize().toArray(made.normal, i * 3);
   color.toArray(made.color, i * 3);
  }
  const part = new THREE.BufferGeometry().setIndex(Array.from(node.geometry.index.array));
  for (const [name, values] of Object.entries(made)) part.setAttribute(name, new THREE.BufferAttribute(values, 3));
  parts.push(part);
 });
 const geometry = mergeGeometries(parts);
 parts.forEach((one) => one.dispose());
 geometry.computeBoundingBox();
 const { min, max } = geometry.boundingBox, size = 1 / (max.y - min.y);
 return geometry.translate(0, -min.y, 0).scale(size, size, size);
}

export function useAlienGeometry() {
 const { scene } = useGLTF(MODEL_URL("alien"));
 const geometry = useMemo(() => whole(scene), [scene]);
 useEffect(() => () => geometry.dispose(), [geometry]);
 return geometry;
}

useGLTF.preload(MODEL_URL("alien"));

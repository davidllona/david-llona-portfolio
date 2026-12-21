import * as THREE from "three";
import { merge, piece } from "../../living/kit/geometry";

const WHITE = "#f1f2f6", GREY = "#a9adbd", ORANGE = "#ff8a2a";
const HELMET = { y: 1.32, z: 0.06, radius: 0.98, open: 1.05, tilt: 0.12 };
const turned = (geometry) => geometry.rotateX(Math.PI / 2 - HELMET.tilt).translate(0, HELMET.y, HELMET.z);
const rim = (radius, thick) => turned(new THREE.TorusGeometry(Math.sin(HELMET.open) * radius, thick, 8, 40).rotateX(Math.PI / 2).translate(0, Math.cos(HELMET.open) * radius, 0));

// Un casco que le vale por dos: la cáscara blanca abierta por delante, su aro con luz por dentro y la burbuja que asoma
export function createSpaceSuit() {
 const { radius, open, y } = HELMET;
 const shell = [1, 0.95].map((k) => turned(new THREE.SphereGeometry(radius * k, 28, 14, 0, Math.PI * 2, open, Math.PI - open)));
 shell[1].index.array.reverse();
 return {
  suit: merge([
   ...shell.map((one) => piece(one, { color: WHITE })),
   piece(rim(radius, 0.06), { color: ORANGE }),
   ...[-1, 1].map((side) => piece(new THREE.CylinderGeometry(0.2, 0.23, 0.16, 14).rotateZ(Math.PI / 2), { color: GREY, position: [side * (radius + 0.02), y - 0.05, -0.1] })),
   piece(new THREE.CylinderGeometry(0.02, 0.02, 0.4, 6), { color: GREY, position: [radius + 0.07, y + 0.3, -0.1] }),
   piece(new THREE.SphereGeometry(0.07, 10, 8), { color: ORANGE, position: [radius + 0.07, y + 0.52, -0.1] }),
   piece(new THREE.BoxGeometry(0.78, 0.8, 0.36), { bottom: GREY, top: WHITE, position: [0, -0.05, -0.62] }),
   ...[-1, 1].map((side) => piece(new THREE.CylinderGeometry(0.11, 0.11, 0.62, 10), { color: ORANGE, position: [side * 0.2, -0.05, -0.82] })),
  ]),
  strip: rim(radius * 0.9, 0.03),
  bubble: turned(new THREE.SphereGeometry(radius * 0.99, 28, 10, 0, Math.PI * 2, 0, open)),
 };
}

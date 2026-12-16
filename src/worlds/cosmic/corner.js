import * as THREE from "three";
import { merge, piece } from "../living/kit/geometry";
import { withLit } from "./models";

const box = (w, h, d) => new THREE.BoxGeometry(w, h, d).translate(0, h / 2, 0);
const drum = (top, bottom, tall, sides = 14) => new THREE.CylinderGeometry(top, bottom, tall, sides, 1).translate(0, tall / 2, 0);
const WOOD = { dark: "#3a2418", mid: "#5e3a24" };
// Para el material que lee «lit»: piezas sin ninguna parte encendida
function plain(parts) {
 const geometry = merge(parts);
 geometry.setAttribute("lit", new THREE.BufferAttribute(new Float32Array(geometry.attributes.position.count), 1));
 return geometry;
}

export const CRT = { stand: 0.42, screen: { width: 0.46, height: 0.35, y: 0.71, z: 0.29 } };
export const CASE = { width: 0.07, tall: 0.33, deep: 0.24, gap: 0.035, y: 0.48 };

// La tele de tubo encima de un mueble bajo: caja gorda con el culo en pirámide y dos botones
export function createCrt() {
 const { stand } = CRT;
 return withLit(
  [
   piece(box(0.9, stand - 0.06, 0.45), { bottom: WOOD.dark, top: WOOD.mid, position: [0, 0.06, 0] }),
   ...[-1, 1].flatMap((side) => [-1, 1].map((end) => piece(drum(0.025, 0.02, 0.06, 5), { color: "#1e140e", position: [side * 0.4, 0, end * 0.18] }))),
   piece(box(0.62, 0.5, 0.5), { bottom: "#3c3a40", top: "#5a5860", position: [0, stand, 0.02] }),
   piece(new THREE.CylinderGeometry(0.2, 0.33, 0.32, 4, 1).rotateX(-Math.PI / 2).rotateZ(Math.PI / 4).translate(0, stand + 0.25, -0.38), { color: "#46444c" }),
   piece(box(0.54, 0.41, 0.04), { color: "#141318", position: [0, stand + 0.04, 0.26] }),
   ...[0, 1].map((i) => piece(drum(0.018, 0.018, 0.02, 8).rotateX(Math.PI / 2), { color: "#22222a", position: [0.24, stand + 0.1 + i * 0.07, 0.275] })),
  ],
  [piece(box(0.03, 0.012, 0.012), { color: "#ff5a3a", position: [0.24, stand + 0.03, 0.275] })],
 );
}

// La consola enchufada: una caja plana con su luz verde y el cable que va hasta la tele
export function createConsole(to) {
 const cable = new THREE.TubeGeometry(new THREE.CatmullRomCurve3([new THREE.Vector3(0, 0.03, -0.12), new THREE.Vector3(-0.1, 0.012, -0.3), new THREE.Vector3(to.x * 0.6, 0.012, to.z * 0.6), new THREE.Vector3(to.x, 0.1, to.z)]), 16, 0.008, 4);
 return withLit(
  [
   piece(box(0.36, 0.08, 0.26), { bottom: "#1c1c22", top: "#33333c" }),
   piece(box(0.3, 0.01, 0.2), { color: "#26262e", position: [0, 0.08, 0] }),
   piece(box(0.12, 0.035, 0.08), { color: "#2a2a32", position: [0.32, 0, 0.12], rotation: [0, 0.4, 0] }),
   piece(cable, { color: "#141416" }),
  ],
  [piece(box(0.025, 0.012, 0.01), { color: "#5cff7a", position: [-0.13, 0.04, 0.131] })],
 );
}

export function createPouf() {
 return plain([piece(drum(0.3, 0.32, 0.32, 16), { bottom: "#c0582c", top: "#e47a3c" }), piece(new THREE.SphereGeometry(0.3, 16, 6, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.22, 1).translate(0, 0.32, 0), { color: "#ee8a48" })]);
}

export function createCornerRug() {
 const ring = (r, color, y) => piece(new THREE.CylinderGeometry(r, r, 0.012, 28, 1).scale(1.25, 1, 1).translate(0, y, 0), { color });
 return plain([ring(1.5, "#3a2a5a", 0.006), ring(1.22, "#7a4a8a", 0.008), ring(0.9, "#3a2a5a", 0.01)]);
}

// Una estantería baja; en la balda del medio van las tres cajas de pie, de lomo
export function createCornerShelf() {
 const side = (x) => piece(box(0.04, 0.86, 0.3), { bottom: WOOD.dark, top: WOOD.mid, position: [x, 0, 0] });
 const board = (y) => piece(box(0.56, 0.03, 0.3), { color: WOOD.mid, position: [0, y, 0] });
 return plain([side(-0.28), side(0.28), board(0.04), board(0.45), board(0.83), piece(box(0.56, 0.86, 0.02), { color: WOOD.dark, position: [0, 0, -0.14] })]);
}

export function createCase() {
 return new THREE.BoxGeometry(CASE.width, CASE.tall, CASE.deep).translate(0, CASE.tall / 2, 0);
}

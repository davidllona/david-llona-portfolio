import * as THREE from "three";
import { merge, piece } from "../../../kit/geometry";

const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const rod = (radius, length, sides = 8) => new THREE.CylinderGeometry(radius, radius, length, sides);
const CREAM = "#fbf3e2";
const INK = "#3a2416";
const GOLD = "#f2c14e";
const CARDBOARD = "#c99a5e";

// Un objeto que cuenta de qué va cada proyecto, para distinguir las casetas de lejos
const EMBLEMS = {
 nenelandia: (color) => [
  piece(box(0.56, 0.32, 0.36), { bottom: color, top: new THREE.Color(color).offsetHSL(0, 0, 0.12), position: [0, 0.02, 0] }),
  piece(box(0.62, 0.05, 0.42), { color: CREAM, position: [0, 0.19, 0] }),
  piece(rod(0.025, 0.36, 5), { color: INK, position: [-0.38, 0.26, 0], rotation: [0, 0, 0.6] }),
  piece(rod(0.025, 0.2, 5), { color: INK, position: [-0.48, 0.42, 0], rotation: [Math.PI / 2, 0, 0] }),
  ...[[-0.2, -0.14], [0.2, -0.14], [-0.2, 0.14], [0.2, 0.14]].map(([x, z]) => piece(rod(0.065, 0.05, 10), { color: INK, position: [x, -0.2, z], rotation: [Math.PI / 2, 0, 0] })),
 ],
 staging: (color) => [
  piece(rod(0.045, 0.7, 6), { color: CREAM, position: [-0.16, 0, 0] }),
  piece(rod(0.045, 0.42, 6), { color: CREAM, position: [0.02, 0.04, 0], rotation: [0, 0, -0.75] }),
  ...[[-0.16, -0.35], [-0.16, 0.35], [0.18, 0.2]].map(([x, y], i) => piece(new THREE.IcosahedronGeometry(0.12, 1), { color: i === 2 ? color : CREAM, position: [x, y, 0] })),
 ],
 banca: (color) => [
  piece(box(0.72, 0.48, 0.07), { color: CREAM }),
  piece(new THREE.CylinderGeometry(0.42, 0.42, 0.03, 3), { color, position: [0, 0.08, 0.045], rotation: [Math.PI / 2, 0, 0], scale: [1, 1, 0.68] }),
  piece(new THREE.IcosahedronGeometry(0.07, 1), { color: GOLD, position: [0, -0.04, 0.07] }),
 ],
 temyplast: (color) => [
  piece(rod(0.15, 0.74, 10), { color, position: [0, 0.08, -0.22], rotation: [0, 0, Math.PI / 2] }),
  piece(box(0.74, 0.03, 0.46), { color, position: [0, -0.06, 0.08] }),
  ...[-0.06, 0.1, 0.26].map((z, i) => piece(box(0.74, 0.035, 0.05), { color: i === 1 ? GOLD : CREAM, position: [0, -0.05, z] })),
 ],
 alborada: (color) => [
  ...[[-0.21, -0.17], [0.21, -0.17], [0, 0.21]].flatMap(([x, y]) => [
   piece(box(0.38, 0.36, 0.38), { color: CARDBOARD, vary: 0.08, position: [x, y, 0] }),
   piece(box(0.39, 0.37, 0.07), { color, position: [x, y, 0] }),
  ]),
 ],
 diplomas: (color) => [
  piece(rod(0.1, 0.72, 10), { color: CREAM, position: [0, 0.18, 0], rotation: [0, 0, Math.PI / 2] }),
  piece(rod(0.105, 0.12, 10), { color, position: [0, 0.18, 0], rotation: [0, 0, Math.PI / 2] }),
  piece(rod(0.17, 0.04, 14), { color: GOLD, position: [0, -0.14, 0.05], rotation: [Math.PI / 2, 0, 0] }),
  piece(rod(0.12, 0.05, 14), { color, position: [0, -0.14, 0.06], rotation: [Math.PI / 2, 0, 0] }),
  ...[-1, 1].map((side) => piece(box(0.07, 0.24, 0.02), { color, position: [side * 0.07, -0.36, 0.04], rotation: [0, 0, side * 0.25] })),
 ],
};

export const createEmblem = (project) => merge(EMBLEMS[project.id](project.color));

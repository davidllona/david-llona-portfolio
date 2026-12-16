import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { merge, piece, randomFrom } from "../../living/kit/geometry";
import { withLit } from "../models";

const ball = (r, detail = 1) => new THREE.IcosahedronGeometry(r, detail);
const drum = (top, bottom, tall, sides = 10) => new THREE.CylinderGeometry(top, bottom, tall, sides, 1).translate(0, tall / 2, 0);
const box = (w, h, d) => new THREE.BoxGeometry(w, h, d).translate(0, h / 2, 0);
// Para los materiales que leen «lit»: piezas sin ninguna parte encendida
function unlitParts(pieces) {
 const geometry = merge(pieces);
 geometry.setAttribute("lit", new THREE.BufferAttribute(new Float32Array(geometry.attributes.position.count), 1));
 return geometry;
}

export const OFFICE_ROOM = { height: 2.5, door: 1.4, desk: 0.8, at: -0.35, bowl: 0.55, window: { at: -0.4, bottom: 0.85, width: 1.4, height: 0.95 } };
const WOOD = { dark: "#1c110c", mid: "#3a2216", light: "#5a3420", door: "#7a4a2a" };

// Las paredes van en blanco: el ladrillo lo pinta el material
export function createOfficeWalls({ width, depth }) {
 const { height: H, door } = OFFICE_ROOM, wall = 0.14;
 const panel = (w, h, d, position) => piece(box(w, h, d), { color: "#ffffff", position });
 return unlitParts([
  panel(width, H, wall, [0, 0, -depth / 2]),
  panel(wall, H, depth, [-width / 2, 0, 0]),
  panel(wall, H, depth, [width / 2, 0, 0]),
  ...[-1, 1].map((side) => panel((width - door) / 2, H, wall, [side * (door / 2 + (width - door) / 4), 0, depth / 2])),
  panel(door, 0.5, wall, [0, H - 0.5, depth / 2]),
 ]);
}

// Tejado, puerta de madera abierta hacia dentro y una ventana a cada lado con la persiana a media altura y la luz de la lámpara detrás
export function createOfficeTrim({ width, depth }) {
 const { height: H, door, window: glass } = OFFICE_ROOM;
 const front = depth / 2 + 0.08;
 const roof = [piece(box(width + 0.4, 0.14, depth + 0.4), { color: "#3a2a36", position: [0, H, 0] }), piece(box(width + 0.5, 0.06, depth + 0.5), { color: "#5a4252", position: [0, H + 0.14, 0] })];
 const frame = [
  ...[-1, 1].map((side) => piece(box(0.12, H - 0.5, 0.1), { color: WOOD.light, position: [side * (door / 2 + 0.06), 0, front] })),
  piece(box(door + 0.24, 0.12, 0.1), { color: WOOD.light, position: [0, H - 0.5, front] }),
 ];
 const leaf = [
  piece(box(door - 0.1, H - 0.58, 0.06).translate((door - 0.1) / 2, 0, 0), { bottom: WOOD.mid, top: WOOD.door, position: [-door / 2 + 0.05, 0.02, depth / 2 - 0.05], rotation: [0, 1.75, 0] }),
 ];
 const windows = [-1, 1].flatMap((side) => {
  const x = side * (width / 2 + 0.08), at = (w, h, y, z = glass.at, d = 0.05) => ({ geometry: box(d, h, w), position: [x, y, z] });
  const part = ({ geometry, position }, color) => piece(geometry, { color, position });
  const slats = Array.from({ length: 6 }, (_, i) => part(at(glass.width - 0.08, 0.065, glass.bottom + glass.height - 0.08 - i * 0.08, glass.at, 0.07), "#d8c6a0"));
  return {
   solid: [part(at(glass.width + 0.16, 0.08, glass.bottom - 0.08, glass.at, 0.16), WOOD.light), part(at(glass.width + 0.12, 0.07, glass.bottom + glass.height), WOOD.mid), ...[-1, 1].map((end) => part(at(0.07, glass.height, glass.bottom, glass.at + (end * (glass.width + 0.05)) / 2), WOOD.mid)), ...slats],
   lit: [part(at(glass.width, glass.height, glass.bottom, glass.at, 0.03), "#ffb15a")],
  };
 });
 return withLit([...roof, ...frame, ...leaf, ...windows.flatMap((one) => one.solid)], windows.flatMap((one) => one.lit), 0.8);
}

export function createOfficeFurniture({ width, depth }) {
 const { desk: top, height: H, at: z, bowl: side } = OFFICE_ROOM;
 const desk = [
  piece(box(1.8, 0.08, 0.85), { color: WOOD.light, position: [0, top - 0.08, z] }),
  piece(box(1.8, top - 0.08, 0.06), { bottom: WOOD.dark, top: WOOD.mid, position: [0, 0, z + 0.38] }),
  ...[-1, 1].map((end) => piece(box(0.06, top - 0.08, 0.8), { color: WOOD.dark, position: [end * 0.87, 0, z] })),
  piece(box(0.5, 0.02, 0.35), { color: "#2a3a2a", position: [-0.45, top, z + 0.05] }),
 ];
 const chair = [
  piece(box(0.5, 0.08, 0.48), { color: "#3a1e14", position: [0, 0.46, -1.2] }),
  piece(box(0.48, 0.5, 0.06), { bottom: "#2a140e", top: "#4a2618", position: [0, 0.56, -1.42], rotation: [-0.1, 0, 0] }),
  piece(drum(0.03, 0.03, 0.42), { color: "#1a1a1a", position: [0, 0.04, -1.2] }),
  ...[0, 1, 2, 3, 4].map((i) => piece(box(0.04, 0.03, 0.26).translate(0, 0, 0.13), { color: "#1a1a1a", position: [0, 0.02, -1.2], rotation: [0, (i / 5) * Math.PI * 2, 0] })),
 ];
 const floor = [piece(box(width - 0.2, 0.03, depth - 0.2), { color: "#2a1810", position: [0, 0.005, 0] }), piece(box(2.4, 0.015, 1.8), { color: "#4a1414", position: [0, 0.03, 0.2] })];
 const cabinet = [piece(box(0.8, 0.62, 0.5), { bottom: WOOD.dark, top: WOOD.mid, position: [1.75, 0, -1.45] })];
 const cat = [
  piece(ball(0.2, 1), { color: "#7a6c64", position: [1.75, 0.74, -1.45], scale: [1.25, 0.55, 1] }),
  piece(ball(0.1, 1), { color: "#857770", position: [1.53, 0.76, -1.36] }),
  ...[-1, 1].map((ear) => piece(new THREE.ConeGeometry(0.035, 0.07, 3), { color: "#5e524c", position: [1.52, 0.86, -1.36 + ear * 0.05] })),
  piece(new THREE.TorusGeometry(0.17, 0.03, 4, 10, 2.4).rotateX(Math.PI / 2), { color: "#5e524c", position: [1.77, 0.68, -1.42], rotation: [0, 1.9, 0] }),
 ];
 const bowl = [piece(new THREE.SphereGeometry(0.2, 10, 4, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2).scale(1, 0.55, 1).translate(0, 0.11, 0), { color: "#c9c2b0", position: [side, top, z] })];
 const lamp = [piece(drum(0.008, 0.008, H - 2.0), { color: "#111111", position: [0, 2.0, z] }), piece(new THREE.ConeGeometry(0.3, 0.26, 10, 1, true).translate(0, -0.13, 0), { color: "#1e3a24", position: [0, 2.13, z] })];
 return withLit([...desk, ...chair, ...floor, ...cabinet, ...cat, ...bowl, ...lamp], [piece(ball(0.07, 1), { color: "#ffd08a", position: [0, 1.94, z] })]);
}

export const createOrange = () => piece(ball(0.065, 1), { color: "#ff8a1a", vary: 0.06, seed: 3 });

// El hueso que lleva Woody dentro de la escafandra
export function createBone() {
 const knob = (x, z) => piece(ball(0.03, 0), { color: "#fff4d8", position: [x, 0, z] });
 return unlitParts([piece(new THREE.CylinderGeometry(0.018, 0.018, 0.16, 5).rotateZ(Math.PI / 2), { color: "#fff4d8" }), knob(-0.085, 0.02), knob(-0.085, -0.02), knob(0.085, 0.02), knob(0.085, -0.02)]);
}

export const SOFA_SHAPE = { seat: 0.34, sunk: 0.28, depth: 0.95, cushions: [-0.72, 0, 0.72] };
// Un sofá de tres plazas ya viejo: el cojín del medio hundido de tanto usarlo
export function createSofa(width) {
 const { seat, sunk, depth, cushions } = SOFA_SHAPE;
 const cloth = { bottom: "#6a4a5a", top: "#a8748a", vary: 0.05 };
 return unlitParts([
  piece(box(width, seat - 0.1, depth), { ...cloth, position: [0, 0.08, 0] }),
  piece(box(width, 0.62, 0.24), { ...cloth, position: [0, seat - 0.08, -depth / 2 + 0.12] }),
  ...[-1, 1].map((side) => piece(box(0.22, 0.32, depth), { ...cloth, position: [side * (width / 2 - 0.11), seat - 0.08, 0] })),
  ...cushions.map((x, i) => piece(box(0.68, 0.12, depth - 0.3), { color: "#c48aa0", vary: 0.05, seed: i, position: [x, (x === 0 ? sunk : seat) - 0.02, 0.1], rotation: [x === 0 ? -0.06 : 0, 0, 0] })),
  ...cushions.map((x, i) => piece(box(0.64, 0.42, 0.16), { color: "#b47e94", vary: 0.05, seed: i + 5, position: [x, seat + 0.06, -depth / 2 + 0.3], rotation: [-0.18, 0, 0] })),
  ...[-1, 1].flatMap((side) => [-1, 1].map((end) => piece(drum(0.03, 0.025, 0.08, 5), { color: "#2a1a12", position: [side * (width / 2 - 0.1), 0, end * (depth / 2 - 0.1)] }))),
 ]);
}

export const TV_SHAPE = { stand: 0.45, screen: { width: 0.56, height: 0.42, y: 0.72, z: 0.275 } };
export function createTvSet() {
 const { stand } = TV_SHAPE;
 return unlitParts([
  piece(box(1.1, stand - 0.1, 0.5), { bottom: "#3a2618", top: "#5a3a24", position: [0, 0.1, 0] }),
  ...[-1, 1].flatMap((side) => [-1, 1].map((end) => piece(drum(0.025, 0.02, 0.1, 5), { color: "#1e140e", position: [side * 0.48, 0, end * 0.2] }))),
  piece(box(0.78, 0.6, 0.5), { bottom: "#4a3a2a", top: "#6a5640", position: [0, stand, 0] }),
  piece(box(0.68, 0.5, 0.06), { color: "#1a1612", position: [0, stand + 0.05, 0.24] }),
  piece(box(0.5, 0.34, 0.3), { color: "#3a2e22", position: [0, stand + 0.12, -0.36] }),
  piece(drum(0.04, 0.05, 0.04, 6), { color: "#222222", position: [0, stand + 0.6, -0.05] }),
  ...[-1, 1].map((side) => piece(drum(0.006, 0.006, 0.55, 3), { color: "#bbbbbb", position: [side * 0.02, stand + 0.62, -0.05], rotation: [0, 0, side * -0.5] })),
 ]);
}

export function createRug() {
 return unlitParts([piece(new THREE.CylinderGeometry(1.6, 1.6, 0.015, 24, 1).scale(1, 1, 0.72).translate(0, 0.008, 0), { color: "#3a5a8a", vary: 0.05 }), piece(new THREE.CylinderGeometry(1.3, 1.3, 0.017, 24, 1).scale(1, 1, 0.7).translate(0, 0.009, 0), { color: "#c8b06a", vary: 0.04 })]);
}

export function createThrusters(width) {
 return withLit(
  [-1, 1].map((side) => piece(drum(0.09, 0.13, 0.22, 8), { color: "#5a5a6a", position: [side * (width / 2 - 0.35), -0.14, -0.1] })),
  [-1, 1].map((side) => piece(new THREE.ConeGeometry(0.11, 0.55, 8).rotateX(Math.PI).translate(0, -0.42, 0), { color: "#ffb04a", position: [side * (width / 2 - 0.35), 0, -0.1] })),
 );
}

// Una luna donut: masa abajo, glaseado rosa arriba con el borde ondulado y virutas de colores
export function createDonut() {
 const torus = new THREE.TorusGeometry(1, 0.42, 14, 32).rotateX(-Math.PI / 2).toNonIndexed();
 const points = torus.attributes.position, colors = new Float32Array(points.count * 3), color = new THREE.Color();
 for (let i = 0; i < points.count; i++) {
  const x = points.getX(i), y = points.getY(i), z = points.getZ(i);
  const wave = Math.sin(Math.atan2(z, x) * 9) * 0.06;
  color.set(y > -0.05 + wave ? "#ff7fb6" : "#d99a5a");
  color.toArray(colors, i * 3);
 }
 torus.setAttribute("color", new THREE.BufferAttribute(colors, 3));
 const random = randomFrom(0.42), tints = ["#ffffff", "#ffd84a", "#4ad8ff", "#7aff6a", "#ff5a5a", "#b07aff"];
 const sprinkles = Array.from({ length: 90 }, () => {
  const around = random() * Math.PI * 2, tilt = 0.35 + random() * 2.4;
  const r = 1 + Math.cos(tilt) * 0.44, y = Math.sin(tilt) * 0.44;
  return piece(new THREE.BoxGeometry(0.14, 0.035, 0.035), { color: tints[Math.floor(random() * tints.length)], position: [Math.cos(around) * r, y, Math.sin(around) * r], rotation: [0, random() * 3, tilt] });
 });
 const sprinkled = merge(sprinkles), loose = sprinkled.index ? sprinkled.toNonIndexed() : sprinkled;
 for (const part of [torus, loose]) for (const name of Object.keys(part.attributes)) if (!["position", "normal", "color"].includes(name)) part.deleteAttribute(name);
 const whole = mergeGeometries([torus, loose]);
 [torus, sprinkled, loose].forEach((one) => one.dispose());
 whole.computeVertexNormals();
 return whole;
}

// Un cubo de palomitas a rayas, colmado
export function createPopcorn() {
 const random = randomFrom(0.58);
 const stripes = Array.from({ length: 8 }, (_, i) => piece(new THREE.CylinderGeometry(0.105, 0.08, 0.22, 3, 1, true, (i / 8) * Math.PI * 2, Math.PI / 4).translate(0, 0.11, 0), { color: i % 2 ? "#f4eee0" : "#d8322a" }));
 const kernels = Array.from({ length: 26 }, () => {
  const around = random() * Math.PI * 2, out = random() * 0.085;
  return piece(ball(0.026 + random() * 0.012, 0), { color: random() < 0.25 ? "#ffe9a8" : "#fff8e8", position: [Math.cos(around) * out, 0.22 + (0.09 - out) * 0.5 + random() * 0.03, Math.sin(around) * out] });
 });
 return unlitParts([...stripes, piece(new THREE.CircleGeometry(0.08, 8).rotateX(Math.PI / 2), { color: "#d8322a" }), ...kernels]);
}

export function createRemote() {
 return unlitParts([piece(box(0.05, 0.025, 0.16), { color: "#202024" }), piece(box(0.018, 0.006, 0.018), { color: "#e83a3a", position: [0, 0.025, 0.05] }), ...[-1, 1].map((side) => piece(box(0.012, 0.006, 0.012), { color: "#8a8a90", position: [side * 0.012, 0.025, -0.01] }))]);
}

// La manta de cuadros sobre las rodillas y el gorro de lana: solo con la nieve de Navidad
export function createBlanket() {
 const squares = [];
 for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) squares.push(piece(box(0.2, 0.04, 0.17), { color: (i + j) % 2 ? "#c83a32" : "#2f6a3a", position: [-0.3 + i * 0.2, 0, -0.17 + j * 0.17], rotation: [0, 0, 0] }));
 return unlitParts([...squares, piece(box(0.8, 0.22, 0.03).translate(0, -0.2, 0), { color: "#c83a32", position: [0, 0.03, 0.27] })]);
}

export function createHat() {
 return unlitParts([
  piece(new THREE.SphereGeometry(0.15, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2), { bottom: "#c8302a", top: "#e04a3a" }),
  piece(new THREE.TorusGeometry(0.15, 0.035, 6, 16).rotateX(Math.PI / 2), { color: "#f4f0e8" }),
  piece(ball(0.05, 1), { color: "#f4f0e8", position: [0, 0.16, 0] }),
 ]);
}

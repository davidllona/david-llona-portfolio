import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { FLORA } from "./flora";
import { blade, merge, piece, randomFrom, tube } from "../living/kit/geometry";

export const SHELL = { dark: "#b3a6c9", mid: "#e4dcf0", light: "#fffaf2" };
export const METAL = { dark: "#33285a", mid: "#55468a", light: "#7a69b8" };
export const MAGENTA = "#ff4fb0";
export const ENERGY = "#d8ff5c";
export const LIQUID = "#62f6e6";
const PALE = { low: "#9c96ac", high: "#f1eef6" };

export function withLit(solid, lit, amount = 1) {
 const a = merge(solid), b = merge(lit);
 a.setAttribute("lit", new THREE.BufferAttribute(new Float32Array(a.attributes.position.count), 1));
 b.setAttribute("lit", new THREE.BufferAttribute(new Float32Array(b.attributes.position.count).fill(amount), 1));
 const whole = mergeGeometries([a, b]);
 a.dispose();
 b.dispose();
 whole.computeBoundingSphere();
 return whole;
}
const ball = (r, detail = 1) => new THREE.IcosahedronGeometry(r, detail);
const drum = (top, bottom, tall, sides = 12) => new THREE.CylinderGeometry(top, bottom, tall, sides, 1).translate(0, tall / 2, 0);
const ring = (r, thick, sides = 14) => new THREE.TorusGeometry(r, thick, 5, sides).rotateX(Math.PI / 2);
const box = (w, h, d) => new THREE.BoxGeometry(w, h, d).translate(0, h / 2, 0);
const half = (r, up = true, around = 12, rows = 5) => new THREE.SphereGeometry(r, around, rows, 0, Math.PI * 2, up ? 0 : Math.PI / 2, Math.PI / 2);

// La mesita alta de las palomitas: un pie fino y un tablero a la altura de la cintura
export const createSnackTable = () => merge([piece(drum(0.26, 0.3, 0.04, 14), { color: METAL.dark }), piece(drum(0.05, 0.05, 0.78, 8), { color: METAL.mid }), piece(drum(0.38, 0.38, 0.04, 16), { color: METAL.light, position: [0, 0.78, 0] })]);

export const createMachinePlinth = () =>
 withLit(
  [piece(drum(2.1, 2.3, 0.2, 16), { bottom: SHELL.dark, top: SHELL.mid, jitter: 0.03, vary: 0.06, seed: 61 })],
  [piece(drum(2.32, 2.32, 0.07, 16), { color: LIQUID, position: [0, 0.07, 0] })],
 );
export const createMachineSign = () => withLit([piece(box(2.4, 0.66, 0.14), { color: "#140f26" })], [piece(box(2.4, 0.04, 0.15), { color: LIQUID, position: [0, -0.33, 0] })]);

// Dosia: un dispensador de botica; los frascos se llenan de luz uno tras otro (atributos «rise» y «order»)
export function createDispenser() {
 const body = withLit(
  [
   piece(box(1.9, 1.0, 1.2), { bottom: "#5a3a2a", top: "#8a5a3c", vary: 0.04, seed: 3, position: [0, 0.2, 0] }),
   ...[-0.45, 0.45].map((x) => piece(box(0.8, 0.34, 0.04), { color: "#a8744c", position: [x, 0.5, 0.6] })),
   piece(drum(1.05, 1.1, 0.12, 16), { color: METAL.mid, position: [0, 1.2, 0] }),
   piece(drum(1.12, 1.05, 0.14, 16), { color: METAL.mid, position: [0, 3.05, 0] }),
   piece(half(0.5, true, 10, 3), { color: METAL.light, position: [0, 3.18, 0], scale: [1, 0.6, 1] }),
  ],
  [...[-0.45, 0.45].map((x) => piece(ball(0.05, 0), { color: ENERGY, position: [x, 0.5, 0.64] }))],
 );
 const glass = merge([piece(new THREE.CylinderGeometry(1.0, 1.0, 1.85, 18, 1, true).translate(0, 2.17, 0), { color: "#ffffff" })]);
 const flasks = [], tops = [];
 [[-0.5, 0.1, 0.55], [0, 0.25, 0.7], [0.5, 0.1, 0.55], [-0.28, -0.35, 0.62], [0.3, -0.35, 0.5]].forEach(([x, z, tall], order) => {
  const liquid = piece(drum(0.17, 0.2, tall, 8), { color: "#ffffff", position: [x, 1.32, z] });
  const points = liquid.attributes.position, rise = new Float32Array(points.count), turn = new Float32Array(points.count).fill(order / 5);
  for (let i = 0; i < points.count; i++) rise[i] = (points.getY(i) - 1.32) / tall;
  liquid.setAttribute("rise", new THREE.BufferAttribute(rise, 1));
  liquid.setAttribute("order", new THREE.BufferAttribute(turn, 1));
  flasks.push(liquid);
  tops.push(piece(drum(0.07, 0.09, 0.18, 6), { color: "#d9c6a0", position: [x, 1.32 + tall, z] }), piece(ball(0.08, 0), { color: "#c2955c", position: [x, 1.52 + tall, z] }));
 });
 const liquid = mergeGeometries(flasks);
 flasks.forEach((one) => one.dispose());
 liquid.computeVertexNormals();
 return { body, glass, liquid, corks: merge(tops) };
}

// Epidos: la barra de pesas que flota encima del yunque
export function createBarbell() {
 const plates = [-1, 1].flatMap((side) => [
  piece(new THREE.CylinderGeometry(0.42, 0.42, 0.14, 14).rotateZ(Math.PI / 2), { color: "#2a2340", position: [side * 0.8, 0, 0] }),
  piece(new THREE.CylinderGeometry(0.32, 0.32, 0.12, 14).rotateZ(Math.PI / 2), { color: "#3a3058", position: [side * 0.96, 0, 0] }),
 ]);
 const glow = [
  piece(new THREE.CylinderGeometry(0.05, 0.05, 2.4, 8).rotateZ(Math.PI / 2), { color: "#ffffff" }),
  ...[-1, 1].map((side) => piece(new THREE.TorusGeometry(0.42, 0.03, 5, 18).rotateY(Math.PI / 2), { color: "#ffffff", position: [side * 0.8, 0, 0] })),
 ];
 return withLit(plates, glow);
}

// Chuchómetro: el radar del tejado de la caseta
export function createRadar() {
 return withLit(
  [piece(drum(0.05, 0.07, 0.6, 6), { color: METAL.mid }), piece(half(0.42, false, 12, 4).rotateX(-1.1), { bottom: SHELL.mid, top: SHELL.light, position: [0, 0.68, 0] })],
  [piece(ball(0.07, 1), { color: "#ffffff", position: [0, 0.82, 0.25] })],
 );
}

// Nokei: una vitrina con tres dioramas pequeños, uno por balda
export function createShowcase() {
 const W = 1.7, D = 0.9, H = 3.0;
 const frame = [
  piece(box(W + 0.16, 0.22, D + 0.16), { color: "#3b2a4e" }),
  piece(box(W + 0.16, 0.14, D + 0.16), { color: "#3b2a4e", position: [0, H, 0] }),
  ...[[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([sx, sz]) => piece(box(0.08, H, 0.08), { color: "#4c3866", position: [(sx * W) / 2, 0.1, (sz * D) / 2] })),
  ...[0.95, 1.8].map((y) => piece(box(W, 0.05, D), { color: "#5a4678", position: [0, y, 0] })),
  piece(box(W, H - 0.2, 0.04), { color: "#2a1f3a", position: [0, 0.2, -D / 2 + 0.02] }),
 ];
 const scenes = [
  piece(new THREE.ConeGeometry(0.34, 0.5, 6).translate(0, 0.25, 0), { bottom: "#4a5a7a", top: "#8a9ab8", position: [-0.2, 0.24, 0] }),
  piece(new THREE.ConeGeometry(0.24, 0.36, 6).translate(0, 0.18, 0), { bottom: "#4a5a7a", top: "#8a9ab8", position: [0.3, 0.24, -0.1] }),
  piece(new THREE.ConeGeometry(0.13, 0.16, 6), { color: "#ffffff", position: [-0.2, 0.66, 0] }),
  piece(box(0.3, 0.42, 0.3), { bottom: "#8a3a3a", top: "#c25a4a", position: [-0.1, 1.0, 0] }),
  piece(new THREE.ConeGeometry(0.26, 0.2, 4).rotateY(Math.PI / 4), { color: "#3a2a4a", position: [-0.1, 1.52, 0] }),
  piece(box(0.18, 0.26, 0.18), { bottom: "#7a6a5a", top: "#b8a890", position: [0.32, 1.0, 0.05] }),
  piece(drum(0.36, 0.42, 0.08, 10), { color: "#e0c890", position: [0, 1.85, 0] }),
  piece(tube([[0.05, 1.9, 0], [0.1, 2.15, 0], [0.18, 2.36, 0]], () => 0.03, { sides: 4, segments: 4 }), { color: "#6a4a3a" }),
  ...[0, 2.1, 4.2].map((a) => piece(blade([[0.18, 2.36, 0], [0.18 + Math.cos(a) * 0.22, 2.38, Math.sin(a) * 0.22]], 0.12, { facing: a + Math.PI / 2 }), { color: "#2f8a5a" })),
 ];
 const lights = [
  piece(drum(0.43, 0.43, 0.02, 10), { color: LIQUID, position: [0, 1.85, 0] }),
  ...[[-0.1, 1.15, 0.16], [0.32, 1.12, 0.1]].map((at) => piece(box(0.06, 0.06, 0.02), { color: "#ffd27a", position: at })),
  ...[0.3, 1.2, 2.05].map((y) => piece(box(W - 0.2, 0.03, 0.03), { color: "#ffffff", position: [0, y + 0.6, D / 2 - 0.1] })),
 ];
 return { frame: withLit([...frame, ...scenes], lights), glass: merge([piece(box(W, H - 0.22, 0.02), { color: "#ffffff", position: [0, 0.22, D / 2] }), piece(box(0.02, H - 0.22, D), { color: "#ffffff", position: [-W / 2, 0.22, 0] }), piece(box(0.02, H - 0.22, D), { color: "#ffffff", position: [W / 2, 0.22, 0] })]) };
}

export const createStatusPost = () => merge([piece(drum(0.05, 0.09, 0.9, 6), { color: METAL.mid }), piece(ring(0.13, 0.035, 8), { color: SHELL.mid, position: [0, 0.9, 0] })]);

export function createCore({ r, ball: lift }) {
 const solid = [
  piece(drum(r, r + 0.22, 0.3, 20), { bottom: SHELL.dark, top: SHELL.mid, jitter: 0.03, vary: 0.05, seed: 21 }),
  piece(drum(2.25, 2.4, 0.14, 16), { color: METAL.mid, position: [0, 0.3, 0] }),
  piece(drum(0.5, 0.95, 1.5, 10), { bottom: METAL.dark, top: METAL.light, position: [0, 0.4, 0] }),
  piece(half(0.72, false, 10, 4), { color: SHELL.mid, position: [0, 2.2, 0] }),
 ];
 for (let i = 0; i < 4; i++) {
  const a = (i / 4) * Math.PI * 2 + Math.PI / 4, c = Math.cos(a), s = Math.sin(a);
  solid.push(piece(tube([[c * 2.0, 0.35, s * 2.0], [c * 2.7, 1.7, s * 2.7], [c * 2.5, 3.2, s * 2.5], [c * 1.75, 4.2, s * 1.75], [c * 1.3, 4.3, s * 1.3]], (t) => 0.3 * (1 - t) + 0.09, { sides: 6, segments: 9 }), { bottom: SHELL.dark, top: SHELL.light, vary: 0.05, seed: 23 + i }));
 }
 const lit = [piece(drum(r + 0.24, r + 0.24, 0.06, 20), { color: ENERGY, position: [0, 0.1, 0] })];
 return {
  frame: withLit(solid, lit),
  ball: merge([piece(ball(1.3, 1), { color: "#ffffff", jitter: 0.05, vary: 0.16, seed: 31, position: [0, lift, 0] })]),
  ring: merge([piece(new THREE.TorusGeometry(1.85, 0.07, 5, 28), { color: SHELL.light })]),
 };
}
export function createCoreLamp() {
 return withLit([piece(drum(0.09, 0.14, 0.5, 6), { color: METAL.mid }), piece(ring(0.17, 0.04, 8), { color: SHELL.mid, position: [0, 0.5, 0] })], [piece(ball(0.2), { color: ENERGY, position: [0, 0.68, 0] })]);
}

export function createPipe(points, heightAt, radius = 0.17) {
 const dense = [];
 const curve = new THREE.CatmullRomCurve3(points.map(([x, z]) => new THREE.Vector3(x, 0, z)));
 const steps = Math.ceil(curve.getLength() / 0.7);
 for (let i = 0; i <= steps; i++) {
  const p = curve.getPointAt(i / steps);
  dense.push([p.x, heightAt(p.x, p.z) + radius * 0.75, p.z]);
 }
 const geometry = tube(dense, () => radius, { sides: 6, segments: steps });
 const position = geometry.attributes.position, along = new Float32Array(position.count);
 for (let i = 0; i < position.count; i++) {
  let best = Infinity;
  for (let k = 0; k < dense.length; k++) {
   const d = Math.hypot(position.getX(i) - dense[k][0], position.getZ(i) - dense[k][2]);
   if (d < best) (best = d), (along[i] = k * 0.7);
  }
 }
 geometry.setAttribute("along", new THREE.BufferAttribute(along, 1));
 geometry.computeVertexNormals();
 geometry.computeBoundingSphere();
 return geometry;
}

// Planta tubular: tallos oscuros y una punta que brilla; el color lo pone cada copia según la zona
export function createTubePlant(stems = 5, tall = 1.5, seed = 0.43, open = FLORA.open) {
 const random = randomFrom(seed);
 const solid = [], lit = [];
 for (let i = 0; i < stems; i++) {
  const a = (i / stems) * Math.PI * 2 + random() * 0.8, out = 0.12 + random() * 0.26, high = tall * (0.55 + random() * 0.55), c = Math.cos(a), s = Math.sin(a);
  const r = 0.07 + random() * 0.05;
  const top = [c * out, high, s * out];
  solid.push(piece(tube([[c * 0.04, 0, s * 0.04], [c * out * 0.6, high * 0.5, s * out * 0.6], top], (t) => r * (1 - t * 0.35), { sides: 6, segments: 5 }), { bottom: "#1d1530", top: "#4b3a72", vary: 0.06, seed: 11 + i }));
  lit.push(piece(drum(r * 0.72, r * 0.72, 0.1, 6), { color: "#ffffff", position: [top[0], top[1] - 0.04, top[2]] }));
  lit.push(piece(ball(r * 0.9, 1), { color: "#ffffff", position: [top[0], top[1] + 0.06, top[2]], scale: [1, 0.7, 1] }));
  // En verano cada tubo se abre en una corola
  if (open) {
   for (let k = 0; k < 6; k++) {
    const b = (k / 6) * Math.PI * 2 + i, reach = r * 3.1;
    lit.push(piece(blade([[0, 0, 0], [Math.cos(b) * reach * 0.6, r * 1.3, Math.sin(b) * reach * 0.6], [Math.cos(b) * reach, r * 0.5, Math.sin(b) * reach]], r * 1.5, { facing: b + Math.PI / 2, tipWidth: 0.01 }), { color: "#ffffff", position: [top[0], top[1] + 0.03, top[2]] }));
   }
  }
 }
 return withLit(solid, lit);
}

export function createPalm() {
 const random = randomFrom(0.61);
 const trunk = [[0, 0, 0], [0.25, 1.6, 0.05], [0.7, 3.2, 0.1], [1.25, 4.5, 0.08]];
 const solid = [piece(tube(trunk, (t) => 0.26 * (1 - t) + 0.13, { sides: 7, segments: 10 }), { bottom: "#241a3a", top: "#5a3f86", vary: 0.08, seed: 5 })];
 for (let i = 1; i < 7; i++) {
  const t = i / 7, k = Math.floor(t * 3);
  const p = [trunk[k][0] + (trunk[k + 1][0] - trunk[k][0]) * (t * 3 - k), trunk[k][1] + (trunk[k + 1][1] - trunk[k][1]) * (t * 3 - k), 0.08];
  solid.push(piece(ring(0.27 * (1 - t) + 0.15, 0.045, 8), { color: "#2b2048", position: p, rotation: [0, 0, -0.2 * t] }));
 }
 const crown = trunk[3], lit = [];
 for (let i = 0; i < 8; i++) {
  const a = (i / 8) * Math.PI * 2 + random() * 0.3, long = 2.0 + random() * 0.7;
  const droop = 0.7 + random() * 0.5;
  // Cada hoja son dos mitades en V, para que no se vea de canto desde abajo
  for (const side of [-1, 1]) {
   const leaf = blade([[0, 0, 0], [long * 0.45, 0.45, 0], [long, -droop, 0]], 0.42, { facing: Math.PI / 2, tipWidth: 0.04 }).translate(0, 0, side * 0.2).rotateX(side * 0.5).rotateY(-a).translate(...crown);
   solid.push(piece(leaf, { bottom: "#2a7f8c", top: "#a04abc", vary: 0.1, seed: 21 + i }));
  }
  // Un nervio de neón por hoja: de noche la palmera se lee por su silueta encendida
  lit.push(piece(blade([[0, 0.03, 0], [long * 0.45, 0.48, 0], [long * 0.97, -droop + 0.03, 0]], 0.05, { facing: Math.PI / 2, tipWidth: 0.01 }).rotateY(-a).translate(...crown), { color: "#ff6ad5" }));
 }
 for (let i = 0; i < 3; i++) lit.push(piece(ball(0.13, 1), { color: "#ffffff", position: [crown[0] + Math.cos(i * 2.1) * 0.22, crown[1] - 0.18, crown[2] + Math.sin(i * 2.1) * 0.22] }));
 return withLit(solid, lit, 0.9);
}

// Baliza del borde del camino: un poste bajo con la cabeza encendida
export const createStud = () => withLit([piece(drum(0.06, 0.08, 0.1, 6), { bottom: "#1b1430", top: "#3b2e5e" })], [piece(ball(0.05, 1), { color: "#ffffff", position: [0, 0.12, 0], scale: [1, 0.7, 1] })]);

export function createFloater() {
 return withLit(
  [
   piece(ball(1, 1), { bottom: "#3a2668", top: "#7a56b8", jitter: 0.08, vary: 0.14, seed: 3, scale: [1.15, 0.7, 1] }),
   piece(new THREE.ConeGeometry(0.78, 1.5, 7), { bottom: "#2c1c54", top: "#4a3382", jitter: 0.05, vary: 0.12, seed: 5, position: [0.05, -0.95, 0], rotation: [Math.PI, 0, 0] }),
   piece(ball(0.8, 1), { bottom: "#d0408f", top: "#ff7cc6", jitter: 0.05, vary: 0.1, seed: 7, position: [0, 0.42, 0], scale: [1.2, 0.3, 1.05] }),
   piece(ball(0.36, 1), { bottom: "#3a2668", top: "#7a56b8", jitter: 0.04, seed: 9, position: [1.25, -0.2, 0.3], scale: [1, 0.75, 1] }),
  ],
  [
   piece(new THREE.ConeGeometry(0.13, 0.7, 5), { color: LIQUID, position: [0.3, 0.9, 0.1], rotation: [0.1, 0, -0.2] }),
   piece(new THREE.ConeGeometry(0.09, 0.45, 5), { color: ENERGY, position: [-0.35, 0.78, -0.2], rotation: [-0.2, 0, 0.25] }),
  ],
  0.6,
 );
}
export function createDome() {
 return {
  base: withLit([piece(drum(2.0, 2.2, 0.5, 12), { bottom: SHELL.dark, top: SHELL.mid, vary: 0.06, seed: 3 }), piece(drum(0.3, 0.4, 1.2, 6), { color: METAL.mid, position: [0, 0.5, 0] }), piece(ball(0.36, 1), { color: SHELL.light, position: [0, 1.9, 0] })], [piece(drum(1.7, 1.7, 0.06, 12), { color: ENERGY, position: [0, 0.5, 0] })], 0.8),
  glass: merge([piece(half(1.9, true, 12, 5), { color: "#ffffff", position: [0, 0.5, 0] })]),
 };
}

export function createHelmet() {
 return {
  collar: withLit([piece(ring(0.25, 0.045, 10), { color: SHELL.light }), piece(drum(0.012, 0.016, 0.22, 4), { color: METAL.mid, position: [0.2, 0.28, 0] })], [piece(ball(0.035, 0), { color: MAGENTA, position: [0.2, 0.52, 0] })]),
  bubble: new THREE.IcosahedronGeometry(0.34, 2),
 };
}

export function createRingedPlanet() {
 const random = randomFrom(0.271);
 const body = new THREE.IcosahedronGeometry(1, 4);
 const points = body.attributes.position, colors = new Float32Array(points.count * 3), color = new THREE.Color();
 const bands = ["#ffd9a8", "#ff9fce", "#c98ae6", "#ffe9c4", "#8fe6d8", "#ffb3d6"].map((c) => new THREE.Color(c));
 for (let i = 0; i < points.count; i += 3) {
  const y = (points.getY(i) + points.getY(i + 1) + points.getY(i + 2)) / 3;
  color.copy(bands[Math.floor(((y + 1) / 2) * 5.99 + Math.sin(points.getX(i) * 3) * 0.25 + 0.25) % bands.length]).multiplyScalar(0.92 + random() * 0.16);
  for (let k = 0; k < 3; k++) color.toArray(colors, (i + k) * 3);
 }
 body.setAttribute("color", new THREE.BufferAttribute(colors, 3));
 body.deleteAttribute("uv");
 const rings = new THREE.RingGeometry(1.35, 2.25, 48, 3).rotateX(-Math.PI / 2).toNonIndexed();
 const at = rings.attributes.position, tones = new Float32Array(at.count * 3);
 for (let i = 0; i < at.count; i += 3) {
  const r = Math.hypot((at.getX(i) + at.getX(i + 1) + at.getX(i + 2)) / 3, (at.getZ(i) + at.getZ(i + 1) + at.getZ(i + 2)) / 3);
  color.set(r < 1.65 ? "#fff0cf" : r < 1.95 ? "#ffa8d6" : "#bfa0f0");
  for (let k = 0; k < 3; k++) color.toArray(tones, (i + k) * 3);
 }
 rings.setAttribute("color", new THREE.BufferAttribute(tones, 3));
 rings.deleteAttribute("uv");
 rings.computeVertexNormals();
 return { body, rings };
}

export const TERMINAL_SCREEN = { y: 1.5, z: 0.12, width: 0.86, height: 0.6, tilt: -0.28 };
// Los terminales de la antena: una consola con pantalla, teclado y su luz de color
export function createTerminal(color) {
 const { y, z, tilt } = TERMINAL_SCREEN;
 const solid = [
  piece(drum(0.46, 0.56, 0.12, 12), { bottom: SHELL.dark, top: SHELL.mid, vary: 0.05, seed: 81 }),
  piece(box(0.5, 0.9, 0.42), { bottom: METAL.dark, top: METAL.mid, position: [0, 0.12, -0.05] }),
  piece(box(0.9, 0.08, 0.5), { color: METAL.light, position: [0, 1.0, 0.12], rotation: [0.22, 0, 0] }),
  piece(box(1.04, 0.74, 0.12), { bottom: METAL.dark, top: METAL.mid, position: [0, y - 0.37, z - 0.08], rotation: [tilt, 0, 0] }),
  piece(drum(0.02, 0.03, 0.42, 6), { color: METAL.mid, position: [0.42, y + 0.36, z - 0.16] }),
 ];
 const lit = [
  piece(box(0.72, 0.03, 0.3), { color, position: [0, 1.07, 0.16], rotation: [0.22, 0, 0] }),
  piece(ball(0.06, 1), { color, position: [0.42, y + 0.82, z - 0.16] }),
  piece(drum(0.58, 0.58, 0.03, 12), { color, position: [0, 0.12, 0] }),
 ];
 return withLit(solid, lit);
}

// Coche del autocine: un descapotable de los 50 a lo alienígena, con aletas, cromados, ruedas gordas con tapacubos y la cúpula solo sobre los asientos
export const CAR = { seat: 0.55, width: 1.6, long: 2.8 };
const PAINT = { low: "#3a1a66", high: "#8a4ad8", cream: "#f1e6ff", chrome: "#dfe3ee", tyre: "#16121f", seat: "#d0c4e8" };
const rounded = (w, h, d, r) => new RoundedBoxGeometry(w, h, d, 2, r);

function createFin(side) {
 const shape = new THREE.Shape();
 shape.moveTo(0, 0.6);
 shape.lineTo(0, 0.74);
 shape.lineTo(0.95, 1.06);
 shape.lineTo(1.08, 1.04);
 shape.lineTo(1.05, 0.58);
 const fin = new THREE.ExtrudeGeometry(shape, { depth: 0.07, bevelEnabled: false }).rotateY(Math.PI / 2);
 return piece(fin, { bottom: PAINT.high, top: PAINT.cream, position: [side * 0.62 - 0.035, 0, -0.35] });
}

function createWheel(x, z) {
 const disc = (r, width, color) => piece(new THREE.CylinderGeometry(r, r, width, 14).rotateZ(Math.PI / 2), { color, position: [x, 0.3, z] });
 return [disc(0.3, 0.28, PAINT.tyre), disc(0.24, 0.29, "#f4f0ff"), disc(0.18, 0.3, PAINT.tyre), disc(0.15, 0.31, PAINT.chrome)];
}

export function createBubbleCar() {
 const corners = [-1, 1].flatMap((x) => [-1, 1].map((z) => [x, z]));
 const body = withLit(
  [
   piece(rounded(1.36, 0.22, 2.8, 0.1), { bottom: PAINT.low, top: PAINT.high, position: [0, 0.39, 0] }),
   piece(rounded(1.36, 0.3, 1.05, 0.12), { bottom: PAINT.high, top: PAINT.cream, position: [0, 0.6, 0.88] }),
   piece(rounded(1.36, 0.3, 0.85, 0.12), { bottom: PAINT.high, top: PAINT.cream, position: [0, 0.6, -0.98] }),
   ...[-1, 1].map((x) => piece(rounded(0.1, 0.32, 1.2, 0.04), { bottom: PAINT.low, top: PAINT.high, position: [x * 0.63, 0.6, -0.1] })),
   ...corners.map(([x, z]) => piece(new THREE.CapsuleGeometry(0.33, 0.5, 3, 10).rotateX(Math.PI / 2), { bottom: PAINT.low, top: PAINT.high, position: [x * 0.6, 0.5, z * 0.86], scale: [0.62, 0.95, 1] })),
   ...corners.flatMap(([x, z]) => createWheel(x * 0.68, z * 0.86)),
   ...[-1, 1].map(createFin),
   ...[-1, 1].map((z) => piece(new THREE.CapsuleGeometry(0.07, 1.3, 3, 8).rotateZ(Math.PI / 2), { color: PAINT.chrome, position: [0, 0.34, z * 1.45] })),
   piece(rounded(0.7, 0.16, 0.06, 0.03), { color: "#1c1630", position: [0, 0.55, 1.41] }),
   ...[-0.21, -0.07, 0.07, 0.21].map((x) => piece(box(0.025, 0.14, 0.03), { color: PAINT.chrome, position: [x, 0.48, 1.44] })),
   ...[-0.33, 0.33].flatMap((x) => [piece(box(0.48, 0.12, 0.46), { color: PAINT.seat, position: [x, 0.43, -0.2] }), piece(box(0.48, 0.5, 0.1), { color: PAINT.seat, position: [x, 0.5, -0.47], rotation: [-0.15, 0, 0] })]),
   piece(rounded(1.2, 0.1, 0.16, 0.04), { color: "#2a1a48", position: [0, 0.78, 0.35] }),
   piece(new THREE.TorusGeometry(0.13, 0.02, 4, 12), { color: PAINT.chrome, position: [-0.33, 0.86, 0.28], rotation: [-0.5, 0, 0] }),
   ...[-1, 1].map((x) => piece(new THREE.TorusGeometry(0.1, 0.025, 4, 12), { color: PAINT.chrome, position: [x * 0.6, 0.6, 1.3] })),
   piece(drum(0.012, 0.012, 0.5, 4), { color: PAINT.chrome, position: [0.5, 0.78, -0.9] }),
  ],
  [
   ...[-1, 1].map((x) => piece(ball(0.09, 1), { color: "#fff4c8", position: [x * 0.6, 0.6, 1.31], scale: [1, 1, 0.5] })),
   ...[-1, 1].map((x) => piece(ball(0.06, 1), { color: "#ff3a6a", position: [x * 0.62, 1.0, -1.42] })),
   ...[-1, 1].map((x) => piece(box(0.04, 0.03, 2.2), { color: LIQUID, position: [x * 0.66, 0.26, 0] })),
   piece(ball(0.05, 1), { color: ENERGY, position: [0.5, 1.28, -0.9] }),
  ],
  1,
 );
 const glass = merge([piece(half(0.62, true, 16, 6), { color: "#ffffff", position: [0, 0.74, -0.15], scale: [1.0, 0.95, 0.9] })]);
 return { body, glass };
}

export function createSpeaker() {
 return withLit(
  [piece(drum(0.05, 0.07, 1.05, 6), { color: METAL.mid }), piece(box(0.34, 0.26, 0.18), { bottom: METAL.dark, top: METAL.mid, position: [0, 1.0, 0] }), piece(box(0.06, 0.06, 0.3), { color: METAL.light, position: [0, 1.1, 0.2] })],
  [piece(new THREE.CircleGeometry(0.09, 10), { color: "#ffffff", position: [0, 1.13, 0.092] })],
  0.6,
 );
}

export function createScreenFrame({ width, height, lift }) {
 const legs = [-0.42, 0.42].flatMap((k) => [piece(drum(0.16, 0.22, lift + height * 0.55, 8), { bottom: "#1c1430", top: "#3a2c5c", position: [k * width, 0, -0.35] }), piece(box(0.12, lift + 0.4, 1.5), { color: "#2a2046", position: [k * width, 0, -0.9], rotation: [0.35, 0, 0] })]);
 const frame = [piece(box(width + 0.5, height + 0.5, 0.25), { bottom: "#1a1228", top: "#2e2248", position: [0, lift - 0.25, -0.2] })];
 const lights = Array.from({ length: 14 }, (_, i) => piece(ball(0.09, 0), { color: "#ffffff", position: [-(width + 0.3) / 2 + ((width + 0.3) * i) / 13, lift + height + 0.1, -0.05] }));
 return withLit([...legs, ...frame], lights);
}

// La ventana del proyector en la trasera de la taquilla: hueco oscuro con marco de neón lima
export function createProjectorWindow({ width, height }) {
 const bar = (w, h, x, y) => piece(box(w, h, 0.08), { color: ENERGY, position: [x, y, 0.04] });
 return withLit(
  [piece(box(width, height, 0.04), { color: "#0c0718", position: [0, 0, 0.01] })],
  [bar(width + 0.12, 0.06, 0, -0.06), bar(width + 0.12, 0.06, 0, height), ...[-1, 1].map((side) => bar(0.06, height, (side * (width + 0.06)) / 2, 0))],
 );
}

export const DOOR_HEIGHT = 2.6;
// La puerta en arco: los postes llegan a «spring» y encima va medio aro del ancho de la puerta
export const ARCH = { spring: 1.15 };
// La cúpula de los recreativos: cristal tintado con nervios, un anillo de neón en la base (abierto delante y detrás, por donde se pasa) y la puerta en arco encendida
export function createArcadeDome({ r, door, back }) {
 const top = Math.acos(DOOR_HEIGHT / r), quarter = Math.PI / 2;
 const doorGap = (2 * door) / r, backGap = (2 * back) / r;
 const glass = merge([
  piece(new THREE.SphereGeometry(r, 40, 8, 0, Math.PI * 2, 0, top), { color: "#ffffff" }),
  piece(new THREE.SphereGeometry(r, 16, 4, quarter + doorGap / 2, Math.PI - (doorGap + backGap) / 2, top, quarter - top), { color: "#ffffff" }),
  piece(new THREE.SphereGeometry(r, 16, 4, quarter + Math.PI + backGap / 2, Math.PI - (doorGap + backGap) / 2, top, quarter - top), { color: "#ffffff" }),
 ]);
 const ribs = Array.from({ length: 8 }, (_, i) => {
  const a = Math.PI / 8 + (i * Math.PI) / 4;
  const arc = Array.from({ length: 7 }, (_, k) => {
   const t = (k / 6) * quarter;
   return [Math.sin(a) * Math.cos(t) * r, Math.sin(t) * r, Math.cos(a) * Math.cos(t) * r];
  });
  return piece(tube(arc, () => 0.07, { sides: 5, segments: 12 }), { bottom: "#2a1a48", top: "#4a2f7a" });
 });
 const half = (radius, thick, color, z) => piece(new THREE.TorusGeometry(radius, thick, 6, 24, Math.PI), { color, position: [0, ARCH.spring, z] });
 const arch = [...[-1, 1].map((side) => piece(box(0.26, ARCH.spring, 0.3), { color: "#2a1a48", position: [side * (door + 0.1), 0, r] })), half(door + 0.1, 0.15, "#2a1a48", r)];
 const lit = [
  ...[
   [doorGap * 0.55, Math.PI - backGap * 0.55],
   [Math.PI + backGap * 0.55, Math.PI * 2 - doorGap * 0.55],
  ].map(([from, to]) => piece(tube(Array.from({ length: 25 }, (_, k) => [Math.sin(from + ((to - from) * k) / 24) * (r + 0.05), 0.25, Math.cos(from + ((to - from) * k) / 24) * (r + 0.05)]), () => 0.14, { sides: 6, segments: 48 }), { color: "#ff4fc8" })),
  piece(new THREE.TorusGeometry(Math.sqrt(r * r - 3.4 * 3.4), 0.06, 6, 64).rotateX(Math.PI / 2), { color: "#ff4fc8", position: [0, 3.4, 0] }),
  half(door + 0.3, 0.08, "#ffe27a", r + 0.08),
  half(door - 0.08, 0.05, "#3ff2dc", r + 0.16),
  ...[-1, 1].map((side) => piece(box(0.12, ARCH.spring, 0.12), { color: "#ffe27a", position: [side * (door + 0.3), 0, r + 0.08] })),
  ...[-1, 1].map((side) => piece(box(0.08, ARCH.spring, 0.08), { color: "#3ff2dc", position: [side * (door - 0.08), 0, r + 0.16] })),
 ];
 return { glass, frame: withLit([...ribs, ...arch], lit) };
}

// Las marquesinas y pantallas de las cuatro máquinas van en una sola geometría que lee celdas de un mismo lienzo
export function createArcadeSigns(cabinets, cells) {
 const planes = cabinets.flatMap((cabinet, i) =>
  cells.map((cell) => {
   const plane = new THREE.PlaneGeometry(cell.width * cabinet.size, cell.height * cabinet.size);
   const uv = plane.attributes.uv;
   for (let k = 0; k < uv.count; k++) uv.setXY(k, (cell.column + uv.getX(k)) / 2, 1 - (i + 1 - uv.getY(k)) / cabinets.length);
   plane.rotateX(cell.tilt ?? 0).translate(0, cell.y * cabinet.size, cell.z * cabinet.size).rotateY(cabinet.turn).translate(cabinet.x, cabinet.base, cabinet.z);
   return plane;
  }),
 );
 return mergeGeometries(planes);
}

// La pajarita de la noche de estreno: dos lazos y un nudo, negra con un brillo
export const createBowTie = () =>
 withLit(
  [...[-1, 1].map((side) => piece(new THREE.ConeGeometry(0.07, 0.13, 4).rotateZ((side * Math.PI) / 2), { color: "#15121c", position: [side * 0.065, 0, 0] }))],
  [piece(new THREE.IcosahedronGeometry(0.03, 0), { color: "#ff4fb0" })],
  0.4,
 );

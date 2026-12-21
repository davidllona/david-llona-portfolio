import * as THREE from "three";
import { merge, piece, tube } from "../../living/kit/geometry";
import { withLit } from "../models";

const GOLD = { low: "#a8741c", high: "#ffd76a" };
const RED = { low: "#7a0c1c", high: "#c81e34" };
const box = (w, h, d) => new THREE.BoxGeometry(w, h, d).translate(0, h / 2, 0);
const drum = (top, bottom, tall, sides = 10) => new THREE.CylinderGeometry(top, bottom, tall, sides, 1).translate(0, tall / 2, 0);

// Una cinta sobre el suelo que sigue los tramos de la alfombra, pegada al terreno en cada punto
export function createCarpet(points, width, ground) {
 const parts = points.slice(1).map(([x, z], i) => {
  const [px, pz] = points[i], length = Math.hypot(x - px, z - pz), steps = Math.max(2, Math.round(length / 0.8));
  const plane = new THREE.PlaneGeometry(width, length + width * 0.5, 1, steps).rotateX(-Math.PI / 2).rotateY(Math.atan2(x - px, z - pz)).translate((x + px) / 2, 0, (z + pz) / 2);
  const at = plane.attributes.position;
  for (let k = 0; k < at.count; k++) at.setY(k, ground(at.getX(k), at.getZ(k)) + 0.035 + i * 0.002);
  return piece(plane, { bottom: RED.low, top: RED.high, vary: 0.05, seed: 3 + i });
 });
 return merge(parts);
}

export function createArchSign(span) {
 const height = 3.1;
 const frame = withLit(
  [...[-1, 1].map((side) => piece(drum(0.12, 0.16, height + 0.5, 8), { bottom: "#2a1a48", top: GOLD.low, position: [(side * span) / 2, 0, 0] })), piece(box(span + 0.3, 1.0, 0.22), { bottom: "#3a1a10", top: "#5a2a14", position: [0, height - 0.5, 0] })],
  [piece(box(span + 0.36, 0.08, 0.26), { color: GOLD.high, position: [0, height + 0.52, 0] }), piece(box(span + 0.36, 0.08, 0.26), { color: GOLD.high, position: [0, height - 0.58, 0] })],
 );
 const bulbs = merge(
  Array.from({ length: 14 }, (_, i) => {
   const t = i / 13, x = -span / 2 + t * span;
   return [-1, 1].map((face) => piece(new THREE.IcosahedronGeometry(0.06, 0), { color: "#ffffff", position: [x, height + 0.36, face * 0.13] }));
  }).flat(),
 );
 const canvas = Object.assign(document.createElement("canvas"), { width: 1024, height: 200 });
 const ctx = canvas.getContext("2d");
 ctx.fillStyle = "#2a0c10";
 ctx.fillRect(0, 0, 1024, 200);
 ctx.fillStyle = "#ffe9a8";
 ctx.shadowColor = "#ff9a3c";
 ctx.shadowBlur = 24;
 ctx.font = '800 104px "Bricolage Grotesque", system-ui, sans-serif';
 ctx.textAlign = "center";
 ctx.textBaseline = "middle";
 ctx.fillText("Estreno esta noche", 512, 104, 980);
 const texture = new THREE.CanvasTexture(canvas);
 texture.colorSpace = THREE.SRGBColorSpace;
 return { frame, bulbs, texture, height: height - 0.02 };
}

// El pie de los focos: una base con ruedas, el poste y la horquilla que sujeta la lámpara por los lados, a la altura de su eje
export const STAND = { pivot: 1.35, fork: 0.56 };
export function createSpotStand() {
 const { pivot, fork } = STAND, low = pivot - 0.62;
 return merge([
  piece(drum(0.42, 0.5, 0.1, 10), { color: "#15101f" }),
  piece(drum(0.07, 0.09, low, 8), { bottom: "#241c36", top: "#3c3156", position: [0, 0.08, 0] }),
  piece(box(fork * 2 + 0.08, 0.08, 0.12), { color: "#241c36", position: [0, low, 0] }),
  ...[-1, 1].map((side) => piece(box(0.06, pivot - low + 0.06, 0.12), { color: "#241c36", position: [side * fork, low, 0] })),
  ...[-1, 1].map((side) => piece(drum(0.09, 0.09, 0.08, 8).rotateZ(Math.PI / 2), { color: GOLD.low, position: [side * fork + 0.04, pivot, 0] })),
 ]);
}

// Del modelo del foco solo queda la lámpara, centrada en su eje y mirando a +z: el asa con la que colgaba del techo sobra,
// y la lente se enciende
export function createLampHead(source, scale) {
 const { position, color, lit } = source.attributes, index = source.index.array, kept = [];
 const handle = (i) => position.getZ(i) < -0.35 && color.getX(i) < 0.1;
 for (let i = 0; i < index.length; i += 3) if (![0, 1, 2].every((k) => handle(index[i + k]))) kept.push(index[i], index[i + 1], index[i + 2]);
 const glow = new Float32Array(lit.count), paint = Float32Array.from(color.array);
 for (let i = 0; i < glow.length; i++) {
  if (color.getX(i) < 0.4 || position.getZ(i) < 0.1) continue;
  glow[i] = 1;
  paint.set([1, 0.88, 0.62], i * 3);
 }
 const head = source.clone();
 head.setIndex(kept);
 head.setAttribute("color", new THREE.BufferAttribute(paint, 3));
 head.setAttribute("lit", new THREE.BufferAttribute(glow, 1));
 return head.translate(0, -0.395, 0.1).scale(scale, scale, scale);
}

export const createPedestal = () =>
 withLit(
  [piece(drum(0.85, 0.95, 0.9, 8), { bottom: "#1d1530", top: "#3a2c58" }), piece(drum(0.95, 1.0, 0.15, 8), { color: "#2a1e44" })],
  [piece(drum(0.88, 0.88, 0.06, 8), { color: GOLD.high, position: [0, 0.9, 0] }), piece(box(0.9, 0.16, 0.04), { color: GOLD.high, position: [0, 0.42, 0.88] })],
  0.8,
 );

export const createMic = () =>
 withLit(
  [piece(drum(0.025, 0.025, 1.35, 6), { color: "#2a2a34" }), piece(drum(0.22, 0.24, 0.04, 10), { color: "#1a1a22" }), piece(tube([[0, 1.35, 0], [0, 1.45, 0.08], [0, 1.5, 0.2]], () => 0.018, { sides: 5, segments: 4 }), { color: "#2a2a34" })],
  [piece(new THREE.IcosahedronGeometry(0.06, 1), { color: "#d8d8e8", position: [0, 1.52, 0.24], scale: [1, 1, 1.4] })],
  0.3,
 );

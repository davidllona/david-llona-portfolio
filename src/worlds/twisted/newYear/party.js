import * as THREE from "three";
import { merge, piece, randomFrom, tube } from "../../living/kit/geometry";

const drum = (top, bottom, height, sides = 16) => new THREE.CylinderGeometry(top, bottom, height, sides, 1).translate(0, height / 2, 0);
const TOP = 0.8;
const GOLD = "#e8b94a", GLASS = "#d9e8f2", WINE = "#f4d27a", WOOD = { bottom: "#3a2a20", top: "#6b4a34" };
const CONFETTI = ["#ff5a5a", "#ffd45a", "#6dff9a", "#6ab8ff", "#ff8fd8"];
export const POSTS = { side: 1.35, back: -0.85, height: 2.55 };
export const SIGN = { width: 1.9, height: 0.5, y: 2.02 };

// El mantel cae en pliegues: el borde de abajo entra y sale
function cloth() {
 const sides = 48, fall = new THREE.CylinderGeometry(0.62, 0.7, TOP - 0.06, sides, 4, true).translate(0, TOP / 2 + 0.03, 0), at = fall.attributes.position;
 for (let i = 0; i < at.count; i++) {
  const down = 1 - (at.getY(i) - 0.06) / (TOP - 0.06), k = 1 + Math.sin(Math.atan2(at.getZ(i), at.getX(i)) * 12) * 0.07 * down;
  at.setX(i, at.getX(i) * k);
  at.setZ(i, at.getZ(i) * k);
 }
 return [piece(fall, { bottom: "#4c1424", top: "#8e2a3c" }), piece(drum(0.63, 0.63, 0.03, 32), { color: "#96303f", position: [0, TOP - 0.02, 0] }), piece(drum(0.64, 0.66, 0.05, 32), { color: GOLD, position: [0, TOP - 0.075, 0] })];
}

const coupe = (x, z) => [
 piece(drum(0.045, 0.05, 0.01, 12), { color: GLASS, position: [x, TOP, z] }),
 piece(drum(0.008, 0.008, 0.11, 6), { color: GLASS, position: [x, TOP, z] }),
 piece(drum(0.065, 0.02, 0.07, 12), { bottom: GLASS, top: WINE, position: [x, TOP + 0.11, z] }),
];

function bucket(x, z) {
 const lean = [0.18, 0, -0.22];
 return [
  piece(drum(0.13, 0.1, 0.2, 16), { bottom: "#8d95a8", top: "#dfe5f0", position: [x, TOP, z] }),
  piece(drum(0.135, 0.135, 0.02, 16), { color: GOLD, position: [x, TOP + 0.19, z] }),
  piece(drum(0.05, 0.05, 0.22, 10), { color: "#24452c", position: [x, TOP + 0.08, z], rotation: lean }),
  piece(drum(0.02, 0.05, 0.1, 10).translate(0, 0.22, 0), { color: "#24452c", position: [x, TOP + 0.08, z], rotation: lean }),
  piece(drum(0.024, 0.02, 0.1, 8).translate(0, 0.31, 0), { color: GOLD, position: [x, TOP + 0.08, z], rotation: lean }),
 ];
}

function confetti() {
 const random = randomFrom(0.44);
 return Array.from({ length: 70 }, (_, i) => {
  const angle = random() * Math.PI * 2, far = 0.8 + random() * 1.5;
  return piece(new THREE.PlaneGeometry(0.06, 0.035).rotateX(-Math.PI / 2), { color: CONFETTI[i % CONFETTI.length], position: [Math.cos(angle) * far, 0.05, Math.sin(angle) * far], rotation: [(random() - 0.5) * 0.5, random() * 3, 0] });
 });
}

export function createParty() {
 const { side, back, height } = POSTS;
 return merge([
  ...cloth(),
  piece(drum(0.2, 0.15, 0.025, 24), { color: "#e4dccb", position: [0, TOP, 0.12] }),
  ...coupe(-0.34, 0.2),
  ...coupe(-0.42, 0.02),
  ...bucket(0.36, -0.12),
  ...[-1, 1].flatMap((k) => [
   piece(drum(0.045, 0.06, height, 8), { ...WOOD, position: [k * side, 0, back] }),
   piece(drum(0.15, 0.2, 0.08, 10), { color: "#2a2030", position: [k * side, 0, back] }),
   piece(new THREE.IcosahedronGeometry(0.08, 1), { color: GOLD, position: [k * side, height + 0.04, back] }),
  ]),
  piece(new THREE.BoxGeometry(SIGN.width + 0.1, SIGN.height + 0.1, 0.05), { color: "#3a2a20", position: [0, SIGN.y, back - 0.03] }),
  ...[-1, 1].map((k) => piece(drum(0.012, 0.012, height - SIGN.y - SIGN.height / 2 - 0.18, 5), { color: "#2a2030", position: [k * 0.75, SIGN.y + SIGN.height / 2 + 0.04, back] })),
  piece(tube(wire(), () => 0.012, { sides: 5, segments: 16 }), { color: "#241c2a" }),
  ...confetti(),
 ]);
}

const hang = (t) => [THREE.MathUtils.lerp(-POSTS.side, POSTS.side, t), POSTS.height - 0.02 - 0.2 * 4 * t * (1 - t) * 0.8, POSTS.back];
const wire = () => Array.from({ length: 9 }, (_, i) => hang(i / 8));

// Las bombillas de la guirnalda, aparte porque van encendidas
export const createBulbs = () => merge(Array.from({ length: 13 }, (_, i) => hang((i + 0.5) / 13)).map(([x, y, z]) => piece(new THREE.IcosahedronGeometry(0.045, 1), { color: "#ffffff", position: [x, y - 0.06, z] })));

export const GRAPE = { radius: 0.042, ring: 0.115, top: TOP + 0.06, z: 0.12 };

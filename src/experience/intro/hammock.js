import * as THREE from "three";
import { merge, piece, tube } from "../../worlds/living/kit/geometry";
import { CREAM, WOOD } from "../../worlds/living/kit/palette";

export const HAMMOCK = {
 tree: [-0.52, 1.35, -0.92],
 lamp: [2.334, 1.35, 2.0],
 bedHalf: 1.0,
 width: 0.86,
 drop: 0.46,
 sag: 0.27,
 swing: 0.035,
 period: 5.2,
 hop: 0.42,
};
const [ax, ay, az] = HAMMOCK.tree, [bx, , bz] = HAMMOCK.lamp;
export const HAMMOCK_MID = [(ax + bx) / 2, ay, (az + bz) / 2];
export const HAMMOCK_TURN = Math.atan2(bx - ax, bz - az);
const span = Math.hypot(bx - ax, bz - az) / 2;

export function bedHeight(x, z) {
 const u = z / HAMMOCK.bedHalf, v = x / (HAMMOCK.width / 2);
 return -HAMMOCK.drop - HAMMOCK.sag * (1 - u * u) + 0.3 * v * v * (1 - 0.45 * u * u);
}

function bed() {
 const stripes = ["#e8743b", CREAM, "#e8743b", "#3f8a8a", CREAM, "#3f8a8a", "#e8743b", CREAM, "#e8743b"];
 const across = 5, along = 3;
 const parts = stripes.map((color, s) => {
  const z0 = -HAMMOCK.bedHalf + (2 * HAMMOCK.bedHalf * s) / stripes.length, z1 = -HAMMOCK.bedHalf + (2 * HAMMOCK.bedHalf * (s + 1)) / stripes.length;
  const positions = [];
  const vertex = (i, j) => {
   const x = -HAMMOCK.width / 2 + (HAMMOCK.width * i) / across, z = z0 + ((z1 - z0) * j) / along;
   return [x, bedHeight(x, z), z];
  };
  for (let i = 0; i < across; i++)
   for (let j = 0; j < along; j++) {
    const a = vertex(i, j), b = vertex(i + 1, j), c = vertex(i + 1, j + 1), d = vertex(i, j + 1);
    positions.push(...a, ...b, ...c, ...a, ...c, ...d);
   }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  return piece(geometry, { color, vary: 0.06, seed: s + 3 });
 });
 return parts;
}

export function createHammock() {
 const end = HAMMOCK.bedHalf, endY = bedHeight(0, end);
 const rope = (from, to) => piece(tube([from, [(from[0] + to[0]) / 2, (from[1] + to[1]) / 2 - 0.025, (from[2] + to[2]) / 2], to], () => 0.011, { sides: 4, segments: 3 }), { color: "#d9c39a", vary: 0.05 });
 const ropes = [];
 for (const side of [-1, 1]) {
  const tip = [0, 0, side * span];
  for (const x of [-0.36, -0.12, 0.12, 0.36]) ropes.push(rope(tip, [x, bedHeight(x, side * end) + 0.02, side * end]));
 }
 return merge([
  ...bed(),
  ...[-1, 1].map((side) => piece(new THREE.BoxGeometry(HAMMOCK.width + 0.08, 0.035, 0.05), { color: WOOD.mid, vary: 0.06, position: [0, endY + 0.02, side * end] })),
  ...ropes,
 ]);
}

export function createKnots() {
 const ring = (radius, at) => piece(new THREE.TorusGeometry(radius, 0.016, 4, 9), { color: "#cdb48a", vary: 0.06, position: at, rotation: [Math.PI / 2, 0, 0] });
 return merge([ring(0.215, HAMMOCK.tree), ring(0.215, [HAMMOCK.tree[0], HAMMOCK.tree[1] - 0.05, HAMMOCK.tree[2]]), ring(0.085, HAMMOCK.lamp), ring(0.085, [HAMMOCK.lamp[0], HAMMOCK.lamp[1] - 0.05, HAMMOCK.lamp[2]])]);
}

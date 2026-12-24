import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { soften } from "../../experience/intro/skyModels";
import { randomFrom, tube } from "../../kit/geometry";
import { smoothstep as smooth } from "../../kit/math.js";

const wobble = (p, scale, seed = 0) => {
 const x = p.x * scale + seed, y = p.y * scale + seed * 1.7, z = p.z * scale - seed;
 return (Math.sin(x * 1.3 + y * 0.7) + Math.sin(y * 1.9 - z * 1.1 + 1.3) + Math.sin(z * 1.6 + x * 0.9 + 2.1) + Math.sin((x + y + z) * 0.8)) / 4;
};

export function createAlienWorld() {
 const random = randomFrom(0.83);
 const geometry = new THREE.IcosahedronGeometry(1, 16);
 const points = geometry.attributes.position;
 const point = new THREE.Vector3();
 const lumps = (p) => wobble(p, 2.1, 9) * 0.11 + wobble(p, 5.3, 3) * 0.035;
 for (let i = 0; i < points.count; i++) {
  point.fromBufferAttribute(points, i).normalize();
  point.multiplyScalar(1 + lumps(point));
  points.setXYZ(i, point.x, point.y, point.z);
 }
 const teal = new THREE.Color("#12a89a"), magenta = new THREE.Color("#c13fd0"), acid = new THREE.Color("#b9f24a"), ink = new THREE.Color("#2b1d5e");
 const unit = new THREE.Vector3();
 const body = soften(geometry, (centre, colour) => {
  unit.copy(centre).normalize();
  const band = wobble(unit, 2.6, 6), vein = Math.abs(wobble(unit, 6.5, 1));
  colour.copy(teal).lerp(magenta, smooth(-0.05, 0.4, band)).lerp(acid, smooth(0.3, 0.62, -band));
  colour.lerp(ink, 0.75 * (1 - smooth(0.03, 0.1, vein)));
 });
 const parts = [body];
 const PODS = 9;
 for (let i = 0; i < PODS; i++) {
  const y = 1 - ((i + 0.5) / PODS) * 2, angle = i * 2.39996, ring = Math.sqrt(1 - y * y);
  const size = 0.1 + random() * 0.09;
  const pod = new THREE.IcosahedronGeometry(size, 1);
  pod.translate(Math.cos(angle) * ring * 1.02, y * 1.02, Math.sin(angle) * ring * 1.02);
  parts.push(soften(pod, (_, colour) => colour.set(i % 3 ? "#ffb347" : "#fff27a")));
 }
 [[0.6, 0.5], [3.4, -0.9], [5.0, 2.3]].forEach(([turn, tilt], i) => {
  const arm = tube([[0, 0.95, 0], [0.1, 1.2, 0.05], [0.3, 1.36, 0.02], [0.44, 1.3, -0.1], [0.42, 1.18, -0.2], [0.33, 1.16, -0.12]], (t) => 0.09 * (1 - t) + 0.012, { sides: 5, segments: 12 });
  arm.scale(1 - i * 0.15, 1 - i * 0.15, 1 - i * 0.15).rotateZ(tilt).rotateY(turn);
  parts.push(soften(arm, (_, colour) => colour.copy(magenta).lerp(ink, 0.45)));
 });
 const whole = mergeGeometries(parts);
 whole.computeBoundingSphere();
 return whole;
}

// Dónde se ven los otros mundos y la luna desde cada órbita
export const SPOTS = {
 moon: { right: -22, up: 10.5, far: 1500, radius: 58 },
 upperRight: { right: 23.5, up: 8.5, far: 1750, radius: 66, tall: { right: 4.5, up: 14, far: 1750, radius: 66 } },
 lowerLeft: { right: -21, up: -11.5, far: 1650, radius: 60, tall: { right: -5.5, up: -7.5, far: 1650, radius: 60 }, low: { right: -25, up: -4.5, far: 1650, radius: 60 } },
};

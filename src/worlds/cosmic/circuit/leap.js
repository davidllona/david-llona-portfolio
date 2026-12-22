import * as THREE from "three";
import { atan, cos, exp, mix, positionLocal, sin, smoothstep, texture, uniform, varying, vec2, vec3 } from "three/tsl";
import { unlit } from "../../../experience/materials";
import { noiseTexture } from "../../../experience/environment/noise";
import { uniforms } from "../../../experience/theme";
import { piece } from "../../../kit/geometry";
import { withLit } from "../models";
import { HALF, LEAP, LIFT, across, riseAt, roadHeight, sampleAt } from "./track";

// El aro abraza la bajada, con su parte de abajo enterrada, a una distancia a la que solo se llega volando si se sale deprisa del borde
// o se levanta el morro
export const HOOP = { s: LEAP.lip + 18, radius: 6, thick: 0.24, y: 1.9, reach: 1.7 };
const MARKS = [10, 20, 30];
const COLORS = { hoop: "#ff7a2e", ramp: "#ff4fb0", marks: "#62f6e6" };

const slopeAt = (s) => Math.atan(riseAt(s + 0.5) - riseAt(s - 0.5));
// Una tira de luz pegada al asfalto, a «ahead» metros del punto «s» y a «side» del centro, con la cuesta que haya ahí
function strip(s, side, wide, long, color, turn = 0) {
 const from = Math.floor(s), k = s - from, a = sampleAt(from), b = sampleAt(from + 1), p = across(a, side), q = across(b, side);
 const y = roadHeight(a, 0) * (1 - k) + roadHeight(b, 0) * k + LIFT + 0.02;
 const geometry = new THREE.BoxGeometry(wide, 0.02, long).rotateY(turn).rotateX(-slopeAt(s));
 return piece(geometry, { color, position: [p.x + (q.x - p.x) * k, y, p.z + (q.z - p.z) * k], rotation: [0, a.heading, 0] });
}

// Las cifras de los metros, de siete barras: arriba, los cuatro lados de arriba abajo, el medio y la base
const BARS = [[0, 1, 1], [-0.5, 0.5, 0], [0.5, 0.5, 0], [0, 0, 1], [-0.5, -0.5, 0], [0.5, -0.5, 0], [0, -1, 1]];
const DIGITS = { 0: [0, 1, 2, 4, 5, 6], 1: [2, 5], 2: [0, 2, 3, 4, 6], 3: [0, 2, 3, 5, 6], 4: [1, 2, 3, 5] };
function digit(value, s, side) {
 // Se lee desde el aire, viniendo de la rampa: a la derecha de quien llega el lado es negativo
 return DIGITS[value].map((bar) => {
  const [x, z, flat] = BARS[bar];
  return strip(s + z * 0.75, side - x * 0.9, flat ? 1.05 : 0.17, flat ? 0.17 : 0.8, COLORS.marks);
 });
}

export function createLeap() {
 const one = sampleAt(HOOP.s), solid = [], lit = [];
 const hoop = (radius, thick) => new THREE.TorusGeometry(radius, thick, 8, 64);
 const at = { position: [one.x, HOOP.y, one.z], rotation: [0, one.heading, 0] };
 solid.push(piece(hoop(HOOP.radius, HOOP.thick), { color: "#2a2244", ...at }));
 lit.push(piece(hoop(HOOP.radius - HOOP.thick, 0.06), { color: COLORS.hoop, ...at }));
 for (let s = LEAP.from + 3; s < LEAP.lip - 2; s += 3.5) {
  for (const side of [-1, 1]) lit.push(strip(s, side * 0.95, 0.24, 2.3, COLORS.ramp, side * -0.95));
 }
 lit.push(strip(LEAP.lip - 0.35, 0, HALF * 2 - 0.8, 0.3, COLORS.ramp));
 for (const metres of MARKS) {
  const s = LEAP.lip + metres;
  lit.push(strip(s, 0, HALF * 2 - 0.8, 0.16, COLORS.marks));
  if (s + 3 < LEAP.to + 6) [...String(metres)].forEach((value, i) => lit.push(...digit(Number(value), s + 1.5, HALF - 1.4 - i * 1.5)));
 }
 return withLit(solid, lit, 1.5);
}

// Las llamas del aro: lenguas que salen hacia fuera, más largas por arriba, y que se avivan («blaze») cuando pasa el coche volando
export function createFlames() {
 const blaze = uniform(0), one = sampleAt(HOOP.s);
 const inner = HOOP.radius - 0.15, geometry = new THREE.RingGeometry(inner, HOOP.radius + HOOP.reach * 1.6, 96, 8);
 const material = unlit({ transparent: true, depthWrite: false, side: THREE.DoubleSide });
 const at = varying(positionLocal.xy), r = at.length(), angle = atan(at.y, at.x);
 const up = sin(angle).mul(0.5).add(0.5), long = up.mul(0.75).add(0.5).mul(blaze.mul(0.45).add(0.75)).mul(HOOP.reach);
 const k = r.sub(inner).div(long), time = uniforms.uTime;
 const way = vec2(cos(angle), sin(angle));
 const wide = texture(noiseTexture, way.mul(r.mul(0.09).sub(time.mul(0.16)).add(0.7))).r;
 const fine = texture(noiseTexture, way.mul(r.mul(0.2).sub(time.mul(0.42)).add(1.3)).add(vec2(0.37, 0.11))).g;
 const heat = wide.mul(0.95).add(fine.mul(0.75)).sub(0.35).sub(k.mul(0.95));
 material.colorNode = mix(vec3(1.2, 0.09, 0.16), mix(vec3(2, 0.4, 0.03), vec3(2.8, 1.5, 0.25), smoothstep(0.42, 0.8, heat)), smoothstep(0.06, 0.34, heat)).mul(blaze.mul(0.5).add(1));
 material.opacityNode = smoothstep(0.02, 0.12, heat).mul(smoothstep(0, 0.06, k)).mul(exp(k.mul(-0.35)));
 const mesh = new THREE.Mesh(geometry, material);
 mesh.name = "llamas del aro";
 mesh.position.set(one.x, HOOP.y, one.z);
 mesh.rotation.y = one.heading;
 mesh.renderOrder = 3;
 return { mesh, blaze, dispose: () => (geometry.dispose(), material.dispose()) };
}

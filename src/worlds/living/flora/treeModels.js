import * as THREE from "three";
import { blade, blob, limb, merge, piece, randomFrom } from "../../../kit/geometry";
import { BARK, LEAF } from "../../../kit/palette";
import { FOLIAGE, MODELS } from "./species";

const lean = (angle, tilt) => [Math.sin(angle) * tilt, 0, -Math.cos(angle) * tilt];

function canopy(masses, [bottom, top], random, { jitter = 0.17, detail = 1 } = {}) {
 return masses.map(([x, y, z, size, squash = 0.85]) =>
  piece(blob(detail), { bottom, top, jitter, vary: 0.07, seed: random() * 99, position: [x, y, z], rotation: [random() * 3, random() * 3, 0], scale: [size, size * squash, size] }),
 );
}

function roots(count, radius, length, [dark], random, lift = 0.12) {
 return Array.from({ length: count }, (_, i) => {
  const angle = (i / count) * Math.PI * 2 + random() * 0.6;
  return piece(limb(radius, radius * 0.25, length, 4), { color: dark, jitter: 0.02, seed: i, position: [Math.cos(angle) * radius * 0.6, lift, Math.sin(angle) * radius * 0.6], rotation: lean(angle, 1.22) });
 });
}

const FROSTED = "#c3ccd4";
const stem = new THREE.Vector3(), axis = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0);
const aim = new THREE.Quaternion(), pose = new THREE.Euler();

function branch(pieces, from, towards, length, thick, [bottom, top], sides = 4) {
 axis.copy(towards).normalize();
 pose.setFromQuaternion(aim.setFromUnitVectors(UP, axis));
 pieces.push(piece(limb(thick, thick * 0.55, length, sides), { bottom, top, jitter: thick * 0.12, vary: 0.05, seed: pieces.length, position: from.toArray(), rotation: [pose.x, pose.y, pose.z] }));
 return from.clone().addScaledVector(axis, length * 0.96);
}

// Ramas que se abren en tres pasos, con las puntas escarchadas
function boughs(pieces, from, { reach, rise, thick, count }, bark, random) {
 for (let i = 0; i < count; i++) {
  const angle = (i / count) * Math.PI * 2 + random() * 0.7;
  stem.set(Math.cos(angle), 0.75 + random() * 0.7, Math.sin(angle)).normalize();
  const main = stem.clone(), long = Math.hypot(reach, rise) * (0.45 + random() * 0.12);
  const fork = branch(pieces, from.clone().add(new THREE.Vector3(0, -random() * rise * 0.16, 0)), main, long, thick, bark, 5);
  for (let k = 0; k < 3; k++) {
   const side = angle + (k - 1) * (0.75 + random() * 0.3);
   const next = new THREE.Vector3(Math.cos(side) * 0.8, 0.55 + random() * 0.8, Math.sin(side) * 0.8);
   const tip = branch(pieces, fork, next, long * (0.6 + random() * 0.2), thick * 0.52, [bark[0], bark[1]]);
   for (const lean of [-0.5, 0.45]) branch(pieces, tip, new THREE.Vector3(Math.cos(side + lean), 0.5 + random() * 0.9, Math.sin(side + lean)), long * (0.34 + random() * 0.16), thick * 0.26, [bark[1], FROSTED], 3);
  }
 }
}

export function bareTree(name, bark, seed) {
 const { height, trunk, crown, spread } = MODELS[name];
 const random = randomFrom(seed), pieces = [];
 const foot = new THREE.Vector3(0, -0.1, 0), top = crown * 1.12;
 const neck = branch(pieces, foot, new THREE.Vector3(0.05, 1, 0.03), top, trunk, bark, 6);
 boughs(pieces, neck, { reach: spread, rise: height - top, thick: trunk * 0.5, count: 5 }, bark, random);
 branch(pieces, neck, new THREE.Vector3(-0.04, 1, 0.02), (height - top) * 0.62, trunk * 0.5, [bark[1], FROSTED]);
 return merge(pieces, { ground: 0.25, groundHeight: 2 });
}

export function ancient(seed) {
 const random = randomFrom(seed);
 const bark = BARK.old;
 const pieces = [];
 const at = new THREE.Vector3();
 const up = new THREE.Vector3();
 let radius = 1.25;
 for (let i = 0; i < 5; i++) {
  const angle = 0.6 + i * 1.5;
  const tilt = 0.1 + random() * 0.14;
  const next = radius * 0.82;
  const rotation = lean(angle, tilt);
  pieces.push(piece(limb(radius, next, 1.45, 8), { bottom: bark[0], top: bark[1], jitter: 0.07, vary: 0.06, seed: seed + i, position: at.toArray(), rotation }));
  up.set(0, 1.38, 0).applyEuler(new THREE.Euler(...rotation));
  at.add(up);
  radius = next;
 }
 pieces.push(...roots(7, 0.5, 2.5, bark, random, 0.3));
 pieces.push(piece(blob(0), { color: "#1d1411", position: [0.1, 1.15, 1.02], scale: [0.42, 0.7, 0.22] }));
 const top = at.clone();
 const masses = [[top.x, top.y + 2.6, top.z, 3.1, 0.8]];
 [0.5, 2.5, 4.4].forEach((offset, i) => {
  const reach = 2.6 + random() * 0.6;
  pieces.push(piece(limb(0.46, 0.2, 3.1, 6), { bottom: bark[0], top: bark[1], jitter: 0.04, seed: i, position: [top.x, top.y - 0.4, top.z], rotation: lean(offset, 0.95) }));
  masses.push([top.x + Math.cos(offset) * reach, top.y + 1.5 + random() * 0.6, top.z + Math.sin(offset) * reach, 2.2 + random() * 0.5, 0.8]);
 });
 for (let i = 0; i < 5; i++) {
  const angle = i * 1.26 + 0.9;
  const reach = 2.4 + random() * 1.2;
  masses.push([top.x + Math.cos(angle) * reach, top.y + 1.9 + random() * 1.5, top.z + Math.sin(angle) * reach, 1.6 + random() * 0.7, 0.82]);
 }
 if (FOLIAGE.bare) {
  boughs(pieces, top, { reach: 4.4, rise: 3.6, thick: 0.4, count: 7 }, bark, random);
  return merge(pieces, { ground: 0.3, groundHeight: 3 });
 }
 pieces.push(...canopy(masses, LEAF.oak[2], random, { jitter: 0.19 }));
 for (let i = 0; i < 11; i++) {
  const angle = i * 2.4;
  const radius2 = 1.8 + (i % 3) * 1.0;
  const x = top.x + Math.cos(angle) * radius2, z = top.z + Math.sin(angle) * radius2;
  const length = 1.8 + random() * 2.6;
  pieces.push(piece(blade([[x, top.y + 1.2, z], [x + 0.1, top.y + 1.2 - length * 0.5, z], [x, top.y + 1.2 - length, z + 0.1]], 0.12, { facing: angle, tipWidth: 0.03 }), { bottom: "#8fce63", top: "#3f8f4a" }));
 }
 return merge(pieces, { ground: 0.3, groundHeight: 3 });
}


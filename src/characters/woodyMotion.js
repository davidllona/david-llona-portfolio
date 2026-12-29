import * as THREE from "three";

// Lo que los clips no saben: hacia dónde va. El lomo se curva en los giros, la cola y las orejas llegan tarde y, parado, respira
const BEND = { per: 0.075, most: 0.22, settle: 9, spine: 0.45, chest: 0.55 };
const LEAN = { per: 0.016, most: 0.1 };
const TAIL = { per: 0.16, most: 0.55, stiff: 95, calm: 7, share: { tail1: 0.2, tail2: 0.25, tail3: 0.3, tail4: 0.25 } };
const EARS = { per: 0.1, surge: 0.05, most: 0.4, stiff: 160, calm: 9 };
const BREATH = { calm: 0.32, tired: 1.5, neck: 0.014 };
const UP = new THREE.Vector3(0, 1, 0);
const axis = new THREE.Vector3(), above = new THREE.Quaternion(), turn = new THREE.Quaternion();
const limit = (value, most) => Math.max(-most, Math.min(most, value));

const NAMES = ["spine", "chest", "neck", "head", "tail1", "tail2", "tail3", "tail4", "ear1L", "ear1R", "ear2L", "ear2R"];

export function createMotion(scene) {
 const bones = Object.fromEntries(NAMES.map((name) => [name, scene.getObjectByName(name)]));
 return { bones, clean: new Map(NAMES.map((name) => [bones[name], new THREE.Quaternion()])), dirty: false, bend: 0, lean: 0, breath: 0, pace: 0, tail: { value: 0, speed: 0 }, roll: { value: 0, speed: 0 }, pitch: { value: 0, speed: 0 } };
}

// three solo reescribe un hueso si el clip cambia su valor: sin devolverlo antes a su sitio, lo añadido se suma fotograma a fotograma
export function restore(motion) {
 if (motion.dirty) motion.clean.forEach((pose, bone) => bone.quaternion.copy(pose));
 motion.dirty = false;
}

export function keep(motion) {
 motion.clean.forEach((pose, bone) => pose.copy(bone.quaternion));
 motion.dirty = true;
}

export function twist(bone, about, angle) {
 bone.parent.getWorldQuaternion(above);
 bone.quaternion.premultiply(turn.setFromAxisAngle(axis.copy(about).applyQuaternion(above.invert()), angle));
}

function swing(spring, target, { stiff, calm, most }, dt) {
 const steps = Math.ceil(dt / 0.012), h = dt / steps;
 for (let i = 0; i < steps; i++) {
  spring.speed += ((target - spring.value) * stiff - spring.speed * calm) * h;
  spring.value = limit(spring.value + spring.speed * h, most);
 }
 return spring.value;
}

const ahead = new THREE.Vector3(), aside = new THREE.Vector3();

export function updateMotion(motion, dt, { yaw, yawRate, speed, standing, tired }) {
 const { bones } = motion;
 const surge = dt > 0 ? (speed - motion.pace) / dt : 0;
 motion.pace = speed;
 const soft = 1 - Math.exp(-BEND.settle * dt);
 motion.bend += ((standing ? limit(yawRate * BEND.per, BEND.most) : 0) - motion.bend) * soft;
 motion.lean += ((standing ? limit(yawRate * speed * LEAN.per, LEAN.most) : 0) - motion.lean) * soft;
 ahead.set(-Math.sin(yaw), 0, -Math.cos(yaw));
 aside.set(-ahead.z, 0, ahead.x);

 twist(bones.spine, UP, motion.bend * BEND.spine);
 twist(bones.chest, UP, motion.bend * BEND.chest);
 const tail = swing(motion.tail, limit(-yawRate * TAIL.per, TAIL.most), TAIL, dt);
 for (const [name, share] of Object.entries(TAIL.share)) twist(bones[name], UP, tail * share);
 const roll = swing(motion.roll, limit(-yawRate * EARS.per, EARS.most), EARS, dt), pitch = swing(motion.pitch, limit(-surge * EARS.surge, EARS.most), EARS, dt);
 for (const name of ["ear1L", "ear1R", "ear2L", "ear2R"]) {
  const share = name.startsWith("ear1") ? 0.6 : 0.4;
  twist(bones[name], ahead, roll * share);
  twist(bones[name], aside, pitch * share);
 }
 motion.breath += dt * Math.PI * 2 * (tired ? BREATH.tired : BREATH.calm);
 twist(bones.neck, aside, Math.sin(motion.breath) * BREATH.neck);
}

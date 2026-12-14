import * as THREE from "three";

const a = new THREE.Vector3(), b = new THREE.Vector3(), d = new THREE.Vector3();
const delta = new THREE.Quaternion(), world = new THREE.Quaternion(), parent = new THREE.Quaternion(), none = new THREE.Quaternion();

export function aim(bone, child, dir, weight = 1) {
 bone.getWorldPosition(a);
 child.getWorldPosition(b);
 b.sub(a).normalize();
 delta.setFromUnitVectors(b, d.copy(dir).normalize());
 // Hacia la identidad lo que falte de peso: slerpQuaternions(none, delta) pisaría delta antes de leerlo
 if (weight < 1) delta.slerp(none, 1 - weight);
 bone.getWorldQuaternion(world);
 bone.parent.getWorldQuaternion(parent);
 bone.quaternion.copy(parent.invert().multiply(delta.multiply(world)));
 bone.updateMatrixWorld(true);
}

export function keepAbove(chain, floor) {
 for (let i = 0; i < chain.length - 1; i++) {
  chain[i + 1].getWorldPosition(b);
  if (b.y >= floor) continue;
  chain[i].getWorldPosition(a);
  d.copy(b).sub(a);
  d.y = Math.max(d.y, floor - a.y + 0.04 * d.length());
  aim(chain[i], chain[i + 1], d);
 }
}

const s = new THREE.Vector3(), e = new THREE.Vector3(), w = new THREE.Vector3(), t = new THREE.Vector3(), axis = new THREE.Vector3(), pole = new THREE.Vector3(), elbow = new THREE.Vector3();
export function reach(upper, lower, end, target) {
 upper.getWorldPosition(s);
 lower.getWorldPosition(e);
 end.getWorldPosition(w);
 const la = s.distanceTo(e), lb = e.distanceTo(w);
 t.copy(target);
 const far = t.distanceTo(s);
 const span = Math.min(Math.max(far, Math.abs(la - lb) + 1e-3), la + lb - 1e-3);
 axis.copy(t).sub(s).normalize();
 pole.copy(e).sub(s);
 pole.addScaledVector(axis, -pole.dot(axis));
 if (pole.lengthSq() < 1e-8) pole.set(0, -1, 0).addScaledVector(axis, -axis.y);
 pole.normalize();
 const along = (la * la - lb * lb + span * span) / (2 * span);
 const out = Math.sqrt(Math.max(0, la * la - along * along));
 elbow.copy(s).addScaledVector(axis, along).addScaledVector(pole, out);
 aim(upper, lower, elbow.sub(s));
 lower.getWorldPosition(e);
 aim(lower, end, t.sub(e));
 return Math.max(0, far - (la + lb));
}

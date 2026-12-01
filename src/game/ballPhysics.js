import * as THREE from "three";

const INERTIA = 2 / 3;
const AIR_DRAG = 0.011;
const MAGNUS = 0.0062;
const SPIN_DECAY = 0.55;
const ROLL_RESISTANCE = 1.25;

const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
const normal = new THREE.Vector3(), slip = new THREE.Vector3(), arm = new THREE.Vector3(), surface = new THREE.Vector3();

export function createBall(radius = 0.22) {
 return { position: new THREE.Vector3(), velocity: new THREE.Vector3(), spin: new THREE.Vector3(), radius, resting: false };
}

export function capsule(tag, from, to, radius, { restitution = 0.55, friction = 0.35 } = {}) {
 return { tag, from: new THREE.Vector3(...from), to: new THREE.Vector3(...to), radius, restitution, friction, velocity: new THREE.Vector3(), active: true };
}

function resolve(ball, n, restitution, friction, speed, minBounce = 0.5) {
 const v = ball.velocity;
 a.copy(v).sub(speed);
 const along = a.dot(n);
 if (along >= 0) return 0;
 const bounce = -along > minBounce ? restitution : 0;
 const push = -(1 + bounce) * along;
 v.addScaledVector(n, push);
 arm.copy(n).multiplyScalar(-ball.radius);
 slip.copy(v).sub(speed).add(b.copy(ball.spin).cross(arm));
 slip.addScaledVector(n, -slip.dot(n));
 const sliding = slip.length();
 if (sliding > 1e-4) {
  const needed = sliding / (1 + 1 / INERTIA);
  const impulse = Math.min(needed, friction * push);
  c.copy(slip).multiplyScalar(-impulse / sliding);
  v.add(c);
  ball.spin.add(b.copy(arm).cross(c).multiplyScalar(1 / (INERTIA * ball.radius * ball.radius)));
 }
 return -along;
}

export function stepBall(ball, dt, { gravity = 14, ground, colliders = [], report }) {
 const { position: p, velocity: v, spin: w, radius } = ball;
 const speed = v.length();
 v.addScaledVector(v, -AIR_DRAG * speed * dt);
 v.addScaledVector(a.copy(w).cross(v), MAGNUS * dt);
 v.y -= gravity * dt;
 w.multiplyScalar(Math.exp(-SPIN_DECAY * dt));
 p.addScaledVector(v, dt);

 const floor = ground(p.x, p.z) + radius;
 if (p.y < floor) {
  p.y = floor;
  normal.set(0, 1, 0);
  const impact = resolve(ball, normal, 0.56, 0.5, surface.set(0, 0, 0), 0.9);
  if (impact > 0.9) report?.("grass", impact, null);
  arm.set(0, -radius, 0);
  slip.copy(v).add(b.copy(w).cross(arm));
  slip.y = 0;
  const sliding = slip.length();
  if (sliding > 1e-4) {
   const impulse = Math.min(sliding / (1 + 1 / INERTIA), 0.5 * gravity * dt);
   c.copy(slip).multiplyScalar(-impulse / sliding);
   v.add(c);
   w.add(b.copy(arm).cross(c).multiplyScalar(1 / (INERTIA * radius * radius)));
  }
  const keep = Math.exp(-ROLL_RESISTANCE * dt);
  v.x *= keep;
  v.z *= keep;
  w.multiplyScalar(keep);
 }

 for (const one of colliders) {
  if (!one.active) continue;
  a.copy(one.to).sub(one.from);
  const length2 = a.lengthSq();
  const t = length2 > 1e-8 ? THREE.MathUtils.clamp(b.copy(p).sub(one.from).dot(a) / length2, 0, 1) : 0;
  b.copy(one.from).addScaledVector(a, t);
  normal.copy(p).sub(b);
  const distance = normal.length();
  const reach = radius + one.radius;
  if (distance >= reach || distance < 1e-6) continue;
  normal.multiplyScalar(1 / distance);
  p.copy(b).addScaledVector(normal, reach);
  const impact = resolve(ball, normal, one.restitution, one.friction, one.velocity);
  if (impact > 0.4) report?.(one.tag, impact, one);
 }
}

const turn = new THREE.Quaternion();
export function spinMesh(quaternion, spin, dt) {
 const rate = spin.length();
 if (rate < 1e-4) return;
 turn.setFromAxisAngle(a.copy(spin).multiplyScalar(1 / rate), rate * dt);
 quaternion.premultiply(turn);
}

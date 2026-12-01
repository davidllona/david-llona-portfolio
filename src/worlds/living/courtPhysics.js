import * as THREE from "three";
import { emit, player } from "../../experience/state";
import { BASKET, COURT, COURT_FENCE, WATER_LEVEL, height as terrainHeight } from "./layout";

export const play = { holding: false, contest: false, launch: null, ball: null, grab: null, toStand: null, release: null };

export const { hoop, ballStand, center } = BASKET;
export const court = COURT;
export const fence = COURT_FENCE;

export const BALL_RADIUS = 0.2;
export const BALL_GRAVITY = 11;
export const MONEY_COLOR = "#2f8fe0";
export const GRAB_DISTANCE = 2.3;
export const MAX_DISTANCE = 15;
export const IDLE_BEFORE_RETURN = 7;
export const RIM_RADIUS = 0.37;
export const RIM = { x: hoop.x - 0.25 - RIM_RADIUS, y: hoop.rimHeight, z: hoop.z };
export const BOARD = { x: RIM.x + 0.69, y: RIM.y + 0.35, z: hoop.z, half: [0.045, 0.6, 0.85] };
export const STAND_TOP = 0.95;
export const HOME = [ballStand.x, STAND_TOP + BALL_RADIUS, ballStand.z];
export const PILLARS = [
 { x: ballStand.x, z: ballStand.z, r: 0.2, h: STAND_TOP - 0.06 },
 { x: RIM.x + 1.0, z: hoop.z, r: 0.13, h: RIM.y + 0.3 },
];
export const DIP_TIME = 0.16;
export const PERFECT = 0.2;
export const SHOOT_RANGE = 12.5;

export const DEFENDER = { radius: 0.34, low: 0.3, high: 2.38 };
export const GUARD_X = RIM.x - 1.55;
export const MARK_HOME = { x: RIM.x - 4.4, z: RIM.z + 2.6 };
export const MARK_GAP = 1.45;
export const MARK_LAG = 0.3;
export const MARK_SPEED = 3.0;
export const MARK_BLOCK = 2.1;
export const GUARD_ASIDE = { x: court.x1 - 0.7, z: court.z0 + 0.8 };
export const MARK_ASIDE = { x: court.x1 - 0.7, z: court.z0 + 1.9 };
export const guard = { x: GUARD_X, z: RIM.z, y: 0, vy: 0, wait: -1, power: 0, active: true };
export const marker = { x: MARK_HOME.x, z: MARK_HOME.z, aimX: MARK_HOME.x, aimZ: MARK_HOME.z, y: 0, vy: 0, wait: -1, power: 0, active: true };
export const defenders = [guard, marker];
export const rim = { angle: 0, speed: 0 };
export const onCourt = () => {
 const feet = player.position;
 return !player.hidden && feet.x > fence.x0 && feet.x < fence.x1 && feet.z > fence.z0 && feet.z < fence.z1;
};
export function markerReacts() {
 if (play.contest || marker.y > 0 || Math.hypot(marker.x - player.position.x, marker.z - player.position.z) > MARK_BLOCK) return;
 marker.wait = 0.2 + Math.random() * 0.14;
 marker.power = 4.4 + Math.random() * 0.8;
}

export function bounce(velocity, nx, ny, nz, restitution) {
 const along = velocity.x * nx + velocity.y * ny + velocity.z * nz;
 if (along >= 0) return 0;
 velocity.x -= (1 + restitution) * along * nx;
 velocity.y -= (1 + restitution) * along * ny;
 velocity.z -= (1 + restitution) * along * nz;
 return -along;
}

export function hit(id, at, strength) {
 if (strength > 0.06) emit("sound", { id, x: at.x, z: at.z, strength: Math.min(1, strength) });
}

export function stepBall(p, v, dt, what) {
 const previousY = p.y;
 v.y -= BALL_GRAVITY * dt;
 p.addScaledVector(v, dt);

 const floor = Math.max(terrainHeight(p.x, p.z), WATER_LEVEL) + BALL_RADIUS;
 if (p.y < floor) {
  p.y = floor;
  if (v.y < -0.9) {
   hit("ball-floor", p, -v.y / 7);
   what.floor = true;
  }
  v.y = v.y < -0.9 ? -v.y * 0.72 : 0;
  const grip = Math.exp(-1.3 * dt);
  v.x *= grip;
  v.z *= grip;
 }

 if (p.x < fence.x0 + BALL_RADIUS) (p.x = fence.x0 + BALL_RADIUS), hit("ball-fence", p, bounce(v, 1, 0, 0, 0.55) / 6);
 if (p.x > fence.x1 - BALL_RADIUS) (p.x = fence.x1 - BALL_RADIUS), hit("ball-fence", p, bounce(v, -1, 0, 0, 0.55) / 6);
 if (p.z < fence.z0 + BALL_RADIUS) (p.z = fence.z0 + BALL_RADIUS), hit("ball-fence", p, bounce(v, 0, 0, 1, 0.55) / 6);
 if (p.z > fence.z1 - BALL_RADIUS) (p.z = fence.z1 - BALL_RADIUS), hit("ball-fence", p, bounce(v, 0, 0, -1, 0.55) / 6);

 const cx = Math.max(BOARD.x - BOARD.half[0], Math.min(p.x, BOARD.x + BOARD.half[0]));
 const cy = Math.max(BOARD.y - BOARD.half[1], Math.min(p.y, BOARD.y + BOARD.half[1]));
 const cz = Math.max(BOARD.z - BOARD.half[2], Math.min(p.z, BOARD.z + BOARD.half[2]));
 let ox = p.x - cx, oy = p.y - cy, oz = p.z - cz;
 let d = Math.hypot(ox, oy, oz);
 if (d < BALL_RADIUS && d > 1e-5) {
  p.set(cx + (ox / d) * BALL_RADIUS, cy + (oy / d) * BALL_RADIUS, cz + (oz / d) * BALL_RADIUS);
  hit("ball-board", p, bounce(v, ox / d, oy / d, oz / d, 0.6) / 6);
 }

 const rx = p.x - RIM.x;
 const rz = p.z - RIM.z;
 const flat = Math.hypot(rx, rz) || 1e-5;
 const qx = RIM.x + (rx / flat) * RIM_RADIUS;
 const qz = RIM.z + (rz / flat) * RIM_RADIUS;
 ox = p.x - qx;
 oy = p.y - RIM.y;
 oz = p.z - qz;
 d = Math.hypot(ox, oy, oz);
 const reach = BALL_RADIUS + 0.02;
 if (d < reach && d > 1e-5) {
  p.set(qx + (ox / d) * reach, RIM.y + (oy / d) * reach, qz + (oz / d) * reach);
  const force = bounce(v, ox / d, oy / d, oz / d, 0.5) / 5;
  hit("ball-rim", p, force);
  if (force > 0.06) what.rim = force;
 }
 if (previousY > RIM.y && p.y <= RIM.y && v.y < 0 && flat < RIM_RADIUS - 0.03) what.scored = true;

 for (const pillar of PILLARS) {
  if (p.y - BALL_RADIUS > pillar.h) continue;
  const px = p.x - pillar.x;
  const pz = p.z - pillar.z;
  const distance = Math.hypot(px, pz);
  const limit = pillar.r + BALL_RADIUS;
  if (distance >= limit || distance < 1e-5) continue;
  p.x = pillar.x + (px / distance) * limit;
  p.z = pillar.z + (pz / distance) * limit;
  hit("ball-post", p, bounce(v, px / distance, 0, pz / distance, 0.55) / 5);
 }

 for (const one of defenders) {
  if (!one.active) continue;
  const by = Math.max(one.y + DEFENDER.low, Math.min(p.y, one.y + DEFENDER.high));
  ox = p.x - one.x;
  oy = p.y - by;
  oz = p.z - one.z;
  d = Math.hypot(ox, oy, oz);
  const limit = DEFENDER.radius + BALL_RADIUS;
  if (d < limit && d > 1e-5) {
   p.set(one.x + (ox / d) * limit, by + (oy / d) * limit, one.z + (oz / d) * limit);
   const force = bounce(v, ox / d, oy / d, oz / d, 0.45) / 5;
   hit("ball-block", p, force);
   if (force > 0.1) what.blocked = true;
  }
 }
}


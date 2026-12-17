export const PLAYER_RADIUS = 0.42;

const normal = { x: 0, z: 0 };
function separation(c, px, pz) {
 if (c.poly) {
  const reach = c.reach ?? bound(c);
  const fx = px - c.cx, fz = pz - c.cz;
  if (fx * fx + fz * fz > (reach + 2) * (reach + 2)) return Infinity;
  const points = c.poly;
  let best = Infinity, bx = 0, bz = 0, inside = true;
  for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
   const ax = points[j][0], az = points[j][1];
   const ex = points[i][0] - ax, ez = points[i][1] - az;
   const t = Math.max(0, Math.min(1, ((px - ax) * ex + (pz - az) * ez) / (ex * ex + ez * ez || 1)));
   const qx = ax + ex * t, qz = az + ez * t;
   const d2 = (px - qx) * (px - qx) + (pz - qz) * (pz - qz);
   if (d2 < best) {
    best = d2;
    bx = qx;
    bz = qz;
   }
   if (ex * (pz - az) - ez * (px - ax) < 0) inside = false;
  }
  const d = Math.sqrt(best);
  if (d < 1e-6) {
   normal.x = px - c.cx;
   normal.z = pz - c.cz;
   const length = Math.hypot(normal.x, normal.z) || 1;
   normal.x /= length;
   normal.z /= length;
   return 0;
  }
  const sign = inside ? -1 : 1;
  normal.x = ((px - bx) / d) * sign;
  normal.z = ((pz - bz) / d) * sign;
  return d * sign;
 }
 let qx = c.x, qz = c.z;
 if (c.bx !== undefined) {
  const ex = c.bx - c.x, ez = c.bz - c.z;
  const t = Math.max(0, Math.min(1, ((px - c.x) * ex + (pz - c.z) * ez) / (ex * ex + ez * ez || 1)));
  qx += ex * t;
  qz += ez * t;
 }
 const dx = px - qx, dz = pz - qz;
 const d = Math.hypot(dx, dz);
 normal.x = d > 1e-6 ? dx / d : 1;
 normal.z = d > 1e-6 ? dz / d : 0;
 return d;
}
function bound(c) {
 let cx = 0, cz = 0;
 for (const [x, z] of c.poly) {
  cx += x;
  cz += z;
 }
 c.cx = cx / c.poly.length;
 c.cz = cz / c.poly.length;
 c.reach = Math.max(...c.poly.map(([x, z]) => Math.hypot(x - c.cx, z - c.cz))) + c.r;
 return c.reach;
}
export const distanceTo = (c, px, pz) => separation(c, px, pz);

const SETTLED = 1e-4;
// Descarta por la caja antes de medir: el circuito suma cientos de tramos de muro y valla
function far(c, x, z, reach) {
 if (c.poly) return false;
 if (c.bx === undefined) return Math.abs(x - c.x) >= reach || Math.abs(z - c.z) >= reach;
 return x <= Math.min(c.x, c.bx) - reach || x >= Math.max(c.x, c.bx) + reach || z <= Math.min(c.z, c.bz) - reach || z >= Math.max(c.z, c.bz) + reach;
}
export const within = (c, x, z, reach) => !far(c, x, z, reach) && separation(c, x, z) < reach;

export function pushOut(world, position, radius) {
 let touched = false;
 for (const c of world.colliders) {
  const reach = c.r + radius;
  if (c.active === false || far(c, position.x, position.z, reach)) continue;
  const d = separation(c, position.x, position.z);
  if (d >= reach - SETTLED) continue;
  position.x += normal.x * (reach - d);
  position.z += normal.z * (reach - d);
  touched = true;
 }
 return touched;
}

function overlap(world, position, radius) {
 let most = 0;
 for (const c of world.colliders) {
  const reach = c.r + radius;
  if (c.active === false || far(c, position.x, position.z, reach)) continue;
  most = Math.max(most, reach - separation(c, position.x, position.z));
 }
 return most;
}

export function moveAgent(world, position, dx, dz, radius = PLAYER_RADIUS, agent) {
 const fromX = position.x;
 const fromZ = position.z;
 const fromY = position.y;
 const free = (x, z) => !world.blocked(x, z, fromY, agent);
 let moved = 0;
 if (free(fromX + dx, fromZ + dz)) {
  position.x += dx;
  position.z += dz;
  moved = 3;
 } else {
  if (free(fromX + dx, fromZ)) {
   position.x += dx;
   moved |= 1;
  }
  if (free(position.x, fromZ + dz)) {
   position.z += dz;
   moved |= 2;
  }
 }
 for (let pass = 0; pass < 4 && pushOut(world, position, radius); pass++);
 // Entre dos obstáculos más juntos que el cuerpo los empujones se pisan y no hay sitio: se queda en la entrada en vez de temblar dentro
 const stuck = overlap(world, position, radius);
 if (!free(position.x, position.z) || (stuck > 0.002 && stuck > overlap(world, { x: fromX, z: fromZ }, radius))) {
  position.x = fromX;
  position.z = fromZ;
  return 0;
 }
 return moved;
}

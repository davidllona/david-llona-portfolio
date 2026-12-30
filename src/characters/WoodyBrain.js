import { distanceTo, moveAgent, pushOut, within } from "../worlds/collision";
import { wrapAngle } from "../kit/math.js";

export const WOODY_RADIUS = 0.36;
const AGENT = { dog: true };

const FOLLOW_GAP = 2.1;
const HAND_OVER = 1.3;
const CARRY_SPEED = 3.7;
const GUIDE_SPEED = 4.1;
const GUIDE_LEAD = 6.5;
const GUIDE_RESUME = 3.8;
const GUIDE_PAUSE = 3.6;
const MAX_SPEED = 8.4;
const SIT_AFTER = 3;
const LIE_AFTER = 10;
const LOST_DISTANCE = 16;
const SWIM_DEPTH = 0.45;
const WADE_DEPTH = 0.24;
const CRUMB_STEP = 0.7;
const CRUMBS = 70;
const PAWS = 0.42;
const CLIMB = 7;
const PUSH = 5.5, BRAKE = 9, PIVOT = 0.3;
// Parado no corrige cada pasito del astronauta: espera a que se le vaya de frente y entonces se vuelve
const TURN = { from: 0.4, to: 0.05, most: 2.4 };
// Empujando contra algo va y vuelve sin avanzar: el atasco se mide por lo que avanza en cada ventana
const HEADWAY_WINDOW = 0.4;
const TIP_RADIUS = 0.12;
const tip = { x: 0, z: 0 };
const ORIGIN = { x: 0, z: 0 };
// En marcha, el círculo del centro deja fuera el hocico y la grupa: chocan también, en la dirección en que anda
const STRIDE_POINTS = [
 { ahead: 0.42, r: 0.17 },
 { ahead: -0.5, r: 0.2 },
];
const stride = STRIDE_POINTS.map(() => ({ x: 0, z: 0, r: 0 }));
// La cabeza gira con retraso respecto al paso y la cola barre al girar: en marcha se apartan también
const HEAD_TIPS = 5;
const TAIL_TIPS = 4;
const leading = [];
const swung = Array.from({ length: HEAD_TIPS + TAIL_TIPS }, () => ({ x: 0, z: 0 }));

const REACH = [0.5, 0.75, 1];

// El círculo del centro no cubre el hocico, las patas ni la cola (llegan a 0,9 m tumbado): se aparta cada punta de la pose real.
// Desde el centro hacia fuera: si la cabeza ya ha cruzado una barandilla, apartar la punta la sacaría por el otro lado
export function keepBodyClear(world, position, points, radius = TIP_RADIUS) {
 for (let pass = 0; pass < 2; pass++) {
  for (const offset of points) {
   for (const k of REACH) {
    tip.x = position.x + offset.x * k;
    tip.z = position.z + offset.z * k;
    const x = tip.x, z = tip.z;
    if (!pushOut(world, tip, offset.r ?? radius)) continue;
    position.x += tip.x - x;
    position.z += tip.z - z;
    break;
   }
  }
  // Apartar una punta puede meter el centro en el obstáculo de al lado
  pushOut(world, position, WOODY_RADIUS);
 }
}

export function createBrain() {
 return {
  mode: "follow",
  posture: "stand",
  speed: 0,
  velocity: { x: 0, z: 0 },
  moving: false,
  waiting: false,
  rest: 0,
  stuck: 0,
  sidestep: 0,
  sideSign: 1,
  route: null,
  routeIndex: 0,
  place: null,
  petSpot: null,
  errand: null,
  carrying: false,
  hidden: false,
  pitch: 0,
  playerIdle: 0,
  detour: null,
  detourIndex: 0,
  detourTime: 0,
  trail: [],
  sight: { timer: 0, clear: true, crumb: -1 },
  jumps: 0,
  noWay: 0,
  detourFor: null,
  pace: { x: 0, z: 0, speed: 0 },
  headway: { x: 0, z: 0, t: 0, speed: 0 },
  tips: [],
  postFor: null,
  postSpot: null,
  restSpot: null,
  wedged: false,
 };
}

const distance = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

function nearestNode(guide, from) {
 return Object.keys(guide.nodes).reduce((best, id) => (Math.hypot(guide.nodes[id][0] - from.x, guide.nodes[id][1] - from.z) < Math.hypot(guide.nodes[best][0] - from.x, guide.nodes[best][1] - from.z) ? id : best));
}

function findRoute(guide, from, goal) {
 const nodes = Object.fromEntries(Object.entries(guide.nodes).map(([id, [x, z]]) => [id, { x, z }]));
 const neighbours = Object.fromEntries(Object.keys(nodes).map((id) => [id, []]));
 for (const [a, b] of guide.links) {
  neighbours[a].push(b);
  neighbours[b].push(a);
 }
 const start = Object.keys(nodes).reduce((best, id) => (distance(nodes[id], from) < distance(nodes[best], from) ? id : best));
 const cost = { [start]: 0 };
 const previous = {};
 const open = new Set([start]);
 while (open.size) {
  const current = [...open].reduce((best, id) => (cost[id] < cost[best] ? id : best));
  open.delete(current);
  if (current === goal) break;
  for (const next of neighbours[current]) {
   const candidate = cost[current] + distance(nodes[current], nodes[next]);
   if (candidate < (cost[next] ?? Infinity)) {
    cost[next] = candidate;
    previous[next] = current;
    open.add(next);
   }
  }
 }
 if (cost[goal] === undefined) return null;
 const path = [];
 for (let id = goal; id !== undefined; id = previous[id]) path.unshift(nodes[id]);
 if (path.length > 1 && distance(from, path[1]) < distance(path[0], path[1])) path.shift();
 return path;
}

export function clearLine(world, a, b) {
 const length = Math.hypot(b.x - a.x, b.z - a.z);
 const steps = Math.max(1, Math.ceil(length / 0.35));
 let y = world.height(a.x, a.z);
 for (let i = 1; i <= steps; i++) {
  const x = a.x + ((b.x - a.x) * i) / steps, z = a.z + ((b.z - a.z) * i) / steps;
  if (world.blocked(x, z, y, AGENT)) return false;
  for (const c of world.colliders) {
   if (c.active !== false && within(c, x, z, c.r + WOODY_RADIUS * 0.8)) return false;
  }
  y = world.height(x, z);
 }
 return true;
}

const SPOT_RINGS = [0.25, 0.5, 0.8, 1.15, 1.6, 2.2, 3, 3.8, 4.6];
// Parado, el hocico y la cola llegan más lejos que su radio: el sitio deja hueco para el cuerpo entero, mirando hacia donde va a mirar
export const BODY = { nose: 0.55, tail: 0.95, half: 0.24 };
const BODY_STEPS = [1, 0.6, 0.2, -0.2, -0.6, -1];
const TURN_ROOM = 0.1;
// En la línea de la cámara, algo alto delante lo tapa y algo pegado detrás le asoma por la espalda: parece que está dentro
const SIGHT = 1.8;
const SIGHT_STEPS = [0.45, 0.8, 1.15, 1.5, 1.8, -0.45, -0.8, -1.1];
// De más a menos exigente: que no se le vea bien es preferible a meterse en algo, y su radio libre no se negocia nunca
const LEVELS = [{ body: true, sight: true }, { body: true }, {}];
const GROUND_REACH = 0.8;
const AROUND = Array.from({ length: 8 }, (_, i) => [Math.cos((i / 8) * Math.PI * 2) * GROUND_REACH, Math.sin((i / 8) * Math.PI * 2) * GROUND_REACH]);

const unit = (from, to) => {
 const dx = to.x - from.x, dz = to.z - from.z, length = Math.hypot(dx, dz);
 return length > 1e-3 ? { x: dx / length, z: dz / length } : null;
};

function spotIsClear(world, colliders, x, z, look, eye, need = LEVELS[0]) {
 const y = world.height(x, z);
 if (world.blocked(x, z, y, AGENT) || AROUND.some(([dx, dz]) => world.blocked(x + dx, z + dz, y, AGENT))) return false;
 const face = look && unit({ x, z }, look);
 const view = eye && unit({ x, z }, eye);
 for (const c of colliders) {
  if (distanceTo(c, x, z) < c.r + WOODY_RADIUS) return false;
  // Tiene que poder girar en el sitio; así tampoco se para en mitad del puente estrecho del jardín
  if (need.body && distanceTo(c, x, z) < c.r + BODY.nose + TIP_RADIUS + TURN_ROOM) return false;
  if (need.body && face) {
   for (const k of BODY_STEPS) {
    const along = k > 0 ? k * BODY.nose : k * BODY.tail;
    if (distanceTo(c, x + face.x * along, z + face.z * along) < c.r + BODY.half) return false;
   }
  } else if (need.body && distanceTo(c, x, z) < c.r + BODY.tail) return false;
  if (need.sight && view && SIGHT_STEPS.some((d) => distanceTo(c, x + view.x * d, z + view.z * d) < c.r + 0.12)) return false;
 }
 return true;
}

const nearby = (world, spot, reach) => world.colliders.filter((c) => c.active !== false && within(c, spot.x, spot.z, c.r + reach));

function isFreeSpot(world, spot, look, eye) {
 return spotIsClear(world, nearby(world, spot, BODY.tail + SIGHT + 0.5), spot.x, spot.z, look, eye);
}

// Sitio para el cuerpo entero mirando hacia un punto
export const roomFor = (world, x, z, look) => spotIsClear(world, nearby(world, { x, z }, BODY.tail + 0.5), x, z, look, null, LEVELS[1]);

// Tumbado, panza arriba o revolcándose ocupa más que de pie y no se aparta de nada: el hueco tiene que ser llano, seco y libre de punta a punta
export const FLOOR = { nose: 0.85, tail: 1.1, half: 0.42, slope: 0.3, bump: 0.07 };
// Sentado, la cola queda más atrás que de pie; dormido se estira entero
export const SIT = { nose: 0.6, tail: 1.15, half: 0.3, slope: 0.35, bump: 0.09 };
export const LIE = { nose: 0.85, tail: 1.05, half: 0.32, slope: 0.3, bump: 0.06 };
const FLOOR_STEPS = [-1, -0.66, -0.33, 0, 0.5, 1];
export function floorRoom(world, x, z, facing, size = FLOOR) {
 const ax = -Math.sin(facing), az = -Math.cos(facing);
 const y = world.height(x, z);
 if (world.blocked(x, z, y, AGENT)) return false;
 const colliders = nearby(world, { x, z }, size.tail + size.half);
 const from = size.half - size.tail, to = size.nose - size.half, steps = Math.ceil((to - from) / (size.half * 0.8));
 for (let i = 0; i <= steps; i++) {
  const along = from + ((to - from) * i) / steps;
  if (colliders.some((c) => distanceTo(c, x + ax * along, z + az * along) < c.r + size.half)) return false;
 }
 const front = world.height(x + ax * PAWS, z + az * PAWS), rear = world.height(x - ax * PAWS, z - az * PAWS);
 const rise = (front - rear) / (PAWS * 2), base = Math.max((front + rear) / 2, y);
 if (Math.abs(Math.atan(rise)) > size.slope) return false;
 for (const k of FLOOR_STEPS) {
  const along = k > 0 ? k * size.nose : k * size.tail;
  for (const side of [-1, 0, 1]) {
   const px = x + ax * along - az * side * size.half, pz = z + az * along + ax * side * size.half;
   if (Math.abs(world.height(px, pz) - base - rise * along) > size.bump) return false;
   if ((world.waterSurface?.(px, pz) ?? null) !== null || world.wading?.(px, pz) > 0) return false;
  }
 }
 return true;
}

const LAY_TURNS = [0, 0.5, -0.5, 1, -1, 1.57, -1.57, 2.3, -2.3, Math.PI];
// Junto a quien le acaricia se tumba de costado a él y a un brazo: se busca alrededor el primer sitio donde quepa rodando
export function laySpot(world, woody, player, arm, aside) {
 const toward = Math.atan2(woody.x - player.x, woody.z - player.z), first = aside < 0 ? -1 : 1;
 for (const turn of LAY_TURNS) {
  const angle = toward + turn, x = player.x + Math.sin(angle) * arm, z = player.z + Math.cos(angle) * arm;
  if (!clearLine(world, woody, { x, z })) continue;
  for (const side of [first, -first]) {
   const facing = angle + (side * Math.PI) / 2;
   if (floorRoom(world, x, z, facing)) return { x, z, facing };
  }
 }
 return null;
}

export function freeSpot(world, spot, from = spot, reach = null, look = from, eye = null) {
 const colliders = nearby(world, spot, SPOT_RINGS.at(-1) + BODY.tail + SIGHT + 0.5);
 for (const need of LEVELS) {
  if (spotIsClear(world, colliders, spot.x, spot.z, look, eye, need)) return spot;
  let best = null, bestCost = Infinity;
  for (const ring of SPOT_RINGS) {
   for (let i = 0; i < 16; i++) {
    const x = spot.x + Math.cos((i / 16) * Math.PI * 2) * ring, z = spot.z + Math.sin((i / 16) * Math.PI * 2) * ring;
    const cost = ring + Math.hypot(x - from.x, z - from.z);
    if (cost >= bestCost || !spotIsClear(world, colliders, x, z, look, eye, need) || (reach && crossesSolid(world, reach, { x, z }))) continue;
    best = { ...spot, x, z };
    bestCost = cost;
   }
  }
  if (best) return best;
 }
 // Encajonado, sin línea recta a ningún sitio libre: antes rodear que quedarse en uno ocupado
 return reach ? freeSpot(world, spot, from, null, look, eye) : spot;
}

// Parado junto a una valla, girar el cuerpo para mirar al astronauta le pasaría el hocico por encima: entonces solo gira el cuello
function noseIsClear(world, position, facing) {
 const ax = -Math.sin(facing), az = -Math.cos(facing);
 return REACH.every((k) => {
  const x = position.x + ax * BODY.nose * k, z = position.z + az * BODY.nose * k;
  return !world.colliders.some((c) => c.active !== false && within(c, x, z, c.r + TIP_RADIUS));
 });
}

// Entre dos obstáculos, apartar una punta mete la del otro lado: se queda encajonado y tiene que irse a otro sitio
function bodyTouches(world, position, tips) {
 const close = nearby(world, position, 1.3);
 return tips.some((tp) => close.some((c) => distanceTo(c, position.x + tp.x, position.z + tp.z) < c.r));
}

// Si ya sale pegado a un obstáculo, ese solo cuenta pasados los primeros pasos
const ESCAPE = 0.45;

function crossesSolid(world, a, b) {
 const solid = world.colliders.filter((c) => c.active !== false);
 const touching = new Set(solid.filter((c) => within(c, a.x, a.z, c.r + 0.05)));
 const length = Math.hypot(b.x - a.x, b.z - a.z);
 const steps = Math.max(1, Math.ceil(length / 0.2));
 for (let i = 1; i <= steps; i++) {
  const away = (length * i) / steps;
  const x = a.x + ((b.x - a.x) * i) / steps, z = a.z + ((b.z - a.z) * i) / steps;
  if (solid.some((c) => (away >= ESCAPE || !touching.has(c)) && within(c, x, z, c.r))) return true;
 }
 return false;
}

const freeRoute = (world, route, from) => route?.map((node) => freeSpot(world, node, from));

function findSpotNear(world, player, visible) {
 if (!visible) return null;
 for (const radius of [9, 12, 15]) {
  for (let i = 0; i < 12; i++) {
   const angle = Math.PI / 2 + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * (Math.PI / 6);
   const spot = { x: player.x + Math.cos(angle) * radius, y: 0, z: player.z + Math.sin(angle) * radius };
   if (visible(spot.x, spot.z)) continue;
   if (world.blocked(spot.x, spot.z, world.height(spot.x, spot.z), AGENT)) continue;
   if (world.colliders.some((c) => c.active !== false && within(c, spot.x, spot.z, c.r + WOODY_RADIUS + 0.2))) continue;
   if (!clearLine(world, spot, player)) continue;
   return spot;
  }
 }
 return null;
}

export function updateBrain(brain, dt, { world, player, woody, busy, attend = false, visible = null, eye = null }) {
 const out = {};
 const position = woody.position;
 const feet = player.position;

 if (player.hidden) {
  brain.hidden = true;
  brain.speed = 0;
  return out;
 }
 if (brain.hidden) {
  brain.hidden = false;
  position.set(feet.x + 1.3, world.height(feet.x + 1.3, feet.z + 0.5), feet.z + 0.5);
  brain.posture = "stand";
  brain.rest = 0;
 }

 const toPlayer = distance(position, feet);
 const playerSpeed = Math.hypot(player.velocity.x, player.velocity.z);
 brain.playerIdle = playerSpeed < 0.3 ? brain.playerIdle + dt : 0;
 let target = feet;
 let gap = FOLLOW_GAP;
 if (woody.post && brain.mode === "follow") {
  // Un hueco hecho para tumbarse no se cambia por otro porque desde la cámara lo tape algo
  if (brain.postFor !== woody.post) Object.assign(brain, { postFor: woody.post, postSpot: freeSpot(world, woody.post, position, position, woody.post.look ?? feet, woody.post.lie ? null : eye) });
  target = brain.postSpot;
  gap = 0.2;
 }
 let wantedSpeed = 0;

 if (brain.mode === "guide" && brain.route) {
  target = brain.route[brain.routeIndex];
  gap = 0.7;
  if (brain.waiting) {
   if (toPlayer < GUIDE_RESUME || (playerSpeed > 0.5 && toPlayer < GUIDE_LEAD - 1)) brain.waiting = false;
  } else if (toPlayer > GUIDE_LEAD || (brain.playerIdle > 1.2 && toPlayer > GUIDE_PAUSE)) {
   brain.waiting = true;
   out.waited = true;
  }
  if (distance(position, target) < gap + 0.2) {
   if (brain.routeIndex < brain.route.length - 1) {
    brain.routeIndex += 1;
    target = brain.route[brain.routeIndex];
   } else if (toPlayer < 6) {
    out.arrived = brain.place;
    brain.mode = "follow";
    brain.route = null;
   } else {
    brain.waiting = true;
   }
  }
  wantedSpeed = brain.waiting ? 0 : GUIDE_SPEED;
  brain.trail.length = 0;
 } else if (brain.mode === "follow" && brain.detour) {
  brain.detourTime += dt;
  target = brain.detour[brain.detourIndex];
  gap = 0.6;
  if (distance(position, target) < gap + 0.3) brain.detourIndex += 1;
  if (brain.detourIndex >= brain.detour.length || toPlayer < FOLLOW_GAP + 1.2 || brain.detourTime > 20) {
   brain.trail.length = 0;
   brain.sight.timer = 0;
   brain.detour = null;
   target = feet;
   gap = FOLLOW_GAP;
  } else {
   target = brain.detour[brain.detourIndex];
   wantedSpeed = 5;
  }
 } else if (brain.mode === "pet" && brain.petSpot) {
  target = brain.petSpot;
  gap = 0.25;
  brain.petTimer += dt;
  const there = distance(position, target) < gap + 0.1;
  if (there || brain.petTimer > 1.6) {
   out.petReady = true;
   brain.mode = "follow";
   brain.petSpot = null;
  } else {
   wantedSpeed = 2.2;
  }
 } else if (brain.mode === "errand") {
  const { errand } = brain;
  target = errand;
  gap = errand.gap;
  errand.time += dt;
  const left = distance(position, target);
  if (left < gap) errand.there = true;
  const turn = errand.facing === undefined ? 0 : wrapAngle(errand.facing - woody.facing);
  if (errand.there && Math.abs(turn) < 0.1) out.errand = "there";
  else if (errand.time > errand.limit) out.errand = "lost";
  if (!errand.there) wantedSpeed = Math.min(errand.speed, Math.max(0.7, left * 4));
  brain.trail.length = 0;
 }

 const trail = brain.trail;
 const lastCrumb = trail[trail.length - 1];
 if (player.grounded && (!lastCrumb || distance(lastCrumb, feet) > CRUMB_STEP)) {
  trail.push({ x: feet.x, z: feet.z });
  if (trail.length > CRUMBS) trail.shift();
 }
 let following = false;
 let waitHere = false;
 const tracking = brain.mode === "follow" && !woody.post;
 if (tracking) {
  const sight = brain.sight;
  sight.timer -= dt;
  if (sight.timer <= 0) {
   sight.timer = 0.12;
   sight.clear = toPlayer < FOLLOW_GAP || clearLine(world, position, feet);
   sight.crumb = -1;
   if (!sight.clear) {
    for (let i = trail.length - 1; i >= 0; i--) {
     if (clearLine(world, position, trail[i])) {
      sight.crumb = i;
      break;
     }
    }
   }
  }
  if (sight.clear) {
   trail.length = 0;
   brain.noWay = 0;
   brain.detourFor = null;
   if (brain.detour && toPlayer < 9) {
    brain.detour = null;
    target = feet;
    gap = FOLLOW_GAP;
    wantedSpeed = 0;
   }
  } else if (!brain.detour) {
   if (sight.crumb < 0) {
    brain.noWay += dt;
    if (brain.detourFor && distance(brain.detourFor, feet) > 6) brain.detourFor = null;
    const route = !brain.detourFor && world.guide ? freeRoute(world, findRoute(world.guide, position, nearestNode(world.guide, feet)), position) : null;
    if (route?.length) {
     Object.assign(brain, { detour: route, detourIndex: 0, detourTime: 0, stuck: 0, detourFor: { x: feet.x, z: feet.z } });
     target = route[0];
     gap = 0.6;
     wantedSpeed = 5;
    } else waitHere = true;
   } else {
    brain.noWay = 0;
    let index = Math.min(sight.crumb, trail.length - 1);
    while (index < trail.length - 1 && distance(position, trail[index]) < 0.45) index += 1;
    if (index > 0) {
     trail.splice(0, index);
     sight.crumb = Math.max(-1, sight.crumb - index);
     index = 0;
    }
    target = trail[index];
    gap = 0.2;
    following = true;
   }
  }
 }
 if (waitHere) wantedSpeed = 0;

 const settling = brain.mode === "follow" && !brain.carrying && !woody.post && !brain.detour && !following && (brain.playerIdle > 0.4 || brain.wedged);
 if (!settling || brain.posture !== "stand") brain.restSpot = null;
 else if (!brain.moving && (!brain.restSpot || (brain.restSpot.reached && brain.wedged)) && brain.posture === "stand" && (brain.wedged || !isFreeSpot(world, position, feet, eye))) brain.restSpot = { ...freeSpot(world, { x: position.x, z: position.z }, feet, position, feet, eye), reached: false };
 if (brain.restSpot) {
  target = brain.restSpot;
  gap = 0.12;
 }
 const toTarget = distance(position, target);
 if (brain.restSpot) {
  // Ya llegado, apartar la cola lo mueve unos centímetros: no vuelve a andar por eso
  if (toTarget <= gap) brain.restSpot.reached = true;
  wantedSpeed = toTarget > (brain.restSpot.reached ? 0.6 : gap) ? 1.3 : 0;
 }
 else if (brain.mode === "follow" && !brain.detour && !waitHere) {
  if (brain.carrying && target === feet) {
   if (toPlayer > HAND_OVER) wantedSpeed = Math.min(Math.max(CARRY_SPEED, playerSpeed), Math.max(0.8, (toPlayer - HAND_OVER) * 3));
  } else if (target === feet || following) {
   const start = FOLLOW_GAP + (brain.moving ? 0.1 : 1.1);
   if (toPlayer > start || (following && brain.moving)) wantedSpeed = Math.min(MAX_SPEED, Math.max(1.1, playerSpeed * 0.9 + (toPlayer - FOLLOW_GAP) * 1.2));
   if (following && toPlayer > start) wantedSpeed = Math.max(wantedSpeed, 2.2);
  } else {
   const start = gap + (brain.moving ? 0.1 : 1.1);
   if (toTarget > start) wantedSpeed = Math.min(MAX_SPEED, Math.max(1.1, (toTarget - gap) * 1.9));
  }
 }
 if (busy) wantedSpeed = 0;

 brain.wantsUp = wantedSpeed > 0 && brain.posture !== "stand";
 if (brain.posture !== "stand") wantedSpeed = 0;

 let dirX = 0;
 let dirZ = 0;
 if (wantedSpeed > 0 && toTarget > 1e-3) {
  dirX = (target.x - position.x) / toTarget;
  dirZ = (target.z - position.z) / toTarget;
  if (brain.sidestep > 0) {
   brain.sidestep -= dt;
   const sx = -dirZ * brain.sideSign;
   const sz = dirX * brain.sideSign;
   dirX = dirX * 0.35 + sx;
   dirZ = dirZ * 0.35 + sz;
   const length = Math.hypot(dirX, dirZ);
   dirX /= length;
   dirZ /= length;
  }
 }

 // Arranca con más peso que con el que frena, y para salir hacia atrás antes se da la vuelta
 if (brain.bodyTurn !== undefined && wantedSpeed > 0) wantedSpeed *= Math.max(PIVOT, Math.min(1, 0.55 - Math.sin(brain.bodyTurn) * dirX - Math.cos(brain.bodyTurn) * dirZ));
 const blend = 1 - Math.exp(-(wantedSpeed > brain.speed ? PUSH : BRAKE) * dt);
 brain.velocity.x += (dirX * wantedSpeed - brain.velocity.x) * blend;
 brain.velocity.z += (dirZ * wantedSpeed - brain.velocity.z) * blend;

 const fromX = position.x;
 const fromZ = position.z;
 moveAgent(world, position, brain.velocity.x * dt, brain.velocity.z * dt, WOODY_RADIUS, AGENT);
 brain.moving = wantedSpeed > 0.2;
 const dir = brain.moving && unit(ORIGIN, brain.velocity);
 if (dir) {
  STRIDE_POINTS.forEach((one, i) => Object.assign(stride[i], { x: dir.x * one.ahead, z: dir.z * one.ahead, r: one.r }));
  // Las puntas son del fotograma anterior: en un giro, la cabeza y la cola ya van más allá. Se giran lo que girará el cuerpo
  const turnTo = brain.speed > 0.4 ? Math.atan2(-brain.velocity.x, -brain.velocity.z) : woody.facing;
  const swing = wrapAngle(turnTo - (brain.bodyTurn ?? turnTo)) * Math.min(1, dt * 10), cos = Math.cos(swing), sin = Math.sin(swing);
  leading.length = 0;
  leading.push(...stride);
  [...brain.tips.slice(0, HEAD_TIPS), ...brain.tips.slice(-TAIL_TIPS)].forEach((one, i) => leading.push(Object.assign(swung[i], { x: one.x * cos + one.z * sin, z: -one.x * sin + one.z * cos })));
  keepBodyClear(world, position, leading);
 }
 const travelled = Math.hypot(position.x - fromX, position.z - fromZ);
 brain.speed = dt > 0 ? travelled / dt : 0;
 if (dt > 0) {
  const k = 1 - Math.exp(-dt / 0.18), pace = brain.pace;
  pace.x += ((position.x - fromX) / dt - pace.x) * k;
  pace.z += ((position.z - fromZ) / dt - pace.z) * k;
  pace.speed = Math.hypot(pace.x, pace.z);
 }

 const aheadX = -Math.sin(woody.facing), aheadZ = -Math.cos(woody.facing);
 const front = world.height(position.x + aheadX * PAWS, position.z + aheadZ * PAWS);
 const rear = world.height(position.x - aheadX * PAWS, position.z - aheadZ * PAWS);
 const under = world.height(position.x, position.z), pool = world.wading?.(position.x, position.z) ?? 0;
 // Donde el agua dulce le cubre, nada: no se le deja andar por el fondo con la cabeza dentro
 const ground = Math.max((front + rear) / 2, under, world.waterLevel - SWIM_DEPTH, pool > WADE_DEPTH ? under + pool - WADE_DEPTH : -Infinity);
 position.y += Math.max(-CLIMB * dt, Math.min(CLIMB * dt, ground - position.y));
 const slope = Math.max(-0.55, Math.min(0.55, Math.atan2(front - rear, PAWS * 2)));
 brain.pitch += (slope - brain.pitch) * (1 - Math.exp(-10 * dt));

 const headway = brain.headway;
 headway.t += dt;
 if (headway.t >= HEADWAY_WINDOW) Object.assign(headway, { speed: Math.hypot(position.x - headway.x, position.z - headway.z) / headway.t, x: position.x, z: position.z, t: 0 });
 if (brain.moving && headway.speed < wantedSpeed * 0.3) brain.stuck += dt;
 else brain.stuck = Math.max(0, brain.stuck - dt * 2);
 if (brain.stuck > 0.6 && brain.sidestep <= 0) {
  brain.sidestep = 0.9;
  brain.sideSign = -brain.sideSign;
 }
 if (brain.mode === "follow" && brain.detour && brain.stuck > 1.6) {
  brain.detour = null;
  brain.stuck = 0;
 } else if (tracking && !brain.detour && !brain.detourFor && brain.stuck > 1.4 && world.guide) {
  const route = freeRoute(world, findRoute(world.guide, position, nearestNode(world.guide, feet)), position);
  if (route?.length) Object.assign(brain, { detour: route, detourIndex: 0, detourTime: 0, stuck: 0, detourFor: { x: feet.x, z: feet.z } });
 }
 if (brain.mode !== "guide" && brain.mode !== "errand" && !woody.post && (brain.stuck > 6 || brain.noWay > 3 || toPlayer > LOST_DISTANCE)) {
  const unseen = visible && !visible(position.x, position.z);
  const spot = unseen ? findSpotNear(world, feet, visible) : null;
  if (spot) {
   position.set(spot.x, world.height(spot.x, spot.z), spot.z);
   brain.velocity.x = brain.velocity.z = 0;
   brain.detour = null;
   brain.trail.length = 0;
   brain.sight.timer = 0;
   brain.stuck = 0;
   brain.noWay = 0;
   brain.detourFor = null;
   brain.jumps += 1;
  }
  brain.stuck = Math.min(brain.stuck, 4);
 }

 if (brain.speed > 0.4) woody.facing = Math.atan2(-brain.velocity.x, -brain.velocity.z);
 else if (brain.mode === "errand") {
  if (brain.errand.there && brain.errand.facing !== undefined) woody.facing += wrapAngle(brain.errand.facing - woody.facing) * Math.min(1, dt * 7);
 } else if (!busy && (brain.posture === "stand" || attend) && toPlayer > 0.5) {
  const look = Math.atan2(-(feet.x - position.x), -(feet.z - position.z));
  let turn = look - woody.facing;
  turn = Math.atan2(Math.sin(turn), Math.cos(turn));
  brain.turning = Math.abs(turn) > (brain.turning ? TURN.to : TURN.from);
  const facing = woody.facing + Math.max(-TURN.most * dt, Math.min(TURN.most * dt, turn * dt * 4));
  if (brain.turning && noseIsClear(world, position, facing)) woody.facing = facing;
 }
 if (!brain.moving || brain.speed < 0.15) {
  keepBodyClear(world, position, brain.tips);
  brain.wedged = bodyTouches(world, position, brain.tips);
 }

 const playerStill = Math.hypot(player.velocity.x, player.velocity.z) < 0.3;
 if (!brain.moving && !brain.carrying && (playerStill || woody.post?.lie) && brain.mode === "follow" && !busy) brain.rest += dt * (woody.post?.lie ? 3 : 1);
 else if (brain.moving || brain.carrying) brain.rest = 0;
 brain.wantsSit = brain.posture === "stand" && brain.rest > SIT_AFTER;
 brain.wantsLie = brain.posture === "sit" && brain.rest > LIE_AFTER;

 woody.mode = brain.mode;
 return out;
}

export function startGuide(brain, world, woody, placeId) {
 const place = world.guide?.places.find((entry) => entry.id === placeId);
 const route = place && freeRoute(world, findRoute(world.guide, woody.position, placeId), woody.position);
 if (!route) return false;
 Object.assign(brain, { mode: "guide", errand: null, route, routeIndex: 0, place, waiting: false, rest: 0, detour: null });
 return true;
}

export function stopGuide(brain) {
 Object.assign(brain, { mode: "follow", route: null, place: null, waiting: false, detour: null });
}

export function startPet(brain, spot) {
 Object.assign(brain, { mode: "pet", petSpot: spot, petTimer: 0, route: null, waiting: false, rest: 0 });
}

// Un recado: ir a un punto y, si hace falta, quedarse mirando a un lado
export function startErrand(brain, errand) {
 Object.assign(brain, { mode: "errand", errand: { gap: 0.1, limit: 8, time: 0, there: false, ...errand }, route: null, waiting: false, detour: null, rest: 0 });
}

export function endErrand(brain) {
 if (brain.mode === "errand") brain.mode = "follow";
 brain.errand = null;
}

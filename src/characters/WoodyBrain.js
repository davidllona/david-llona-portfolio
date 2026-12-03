import { distanceTo, moveAgent, pushOut } from "../worlds/collision";

export const WOODY_RADIUS = 0.36;
const AGENT = { dog: true };

const FOLLOW_GAP = 2.1;
const GUIDE_SPEED = 4.1;
const GUIDE_LEAD = 6.5;
const GUIDE_RESUME = 3.8;
const GUIDE_PAUSE = 3.6;
const MAX_SPEED = 8.4;
const SIT_AFTER = 3;
const LIE_AFTER = 10;
const LOST_DISTANCE = 16;
const SWIM_DEPTH = 0.45;
const CRUMB_STEP = 0.7;
const CRUMBS = 70;
const PAWS = 0.42;
const CLIMB = 7;
const TIP_RADIUS = 0.1;
const tip = { x: 0, z: 0 };

// El círculo del centro no cubre el hocico, las patas ni la cola (llegan a 0,9 m tumbado): se aparta cada punta de la pose real.
// En marcha no se aplica, porque entre dos obstáculos cercanos lo dejaba encajado; atascado sin avanzar, sí
function keepBodyClear(world, position, tips) {
 for (let pass = 0; pass < 2; pass++) {
  for (const offset of tips) {
   tip.x = position.x + offset.x;
   tip.z = position.z + offset.z;
   const x = tip.x, z = tip.z;
   if (pushOut(world, tip, TIP_RADIUS)) {
    position.x += tip.x - x;
    position.z += tip.z - z;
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
  tips: [],
  postFor: null,
  postSpot: null,
  restSpot: null,
 };
}

const distance = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

export function nearestNode(guide, from) {
 return Object.keys(guide.nodes).reduce((best, id) => (Math.hypot(guide.nodes[id][0] - from.x, guide.nodes[id][1] - from.z) < Math.hypot(guide.nodes[best][0] - from.x, guide.nodes[best][1] - from.z) ? id : best));
}

export function findRoute(guide, from, goal) {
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

function clearLine(world, a, b) {
 const length = Math.hypot(b.x - a.x, b.z - a.z);
 const steps = Math.max(1, Math.ceil(length / 0.35));
 let y = world.height(a.x, a.z);
 for (let i = 1; i <= steps; i++) {
  const x = a.x + ((b.x - a.x) * i) / steps, z = a.z + ((b.z - a.z) * i) / steps;
  if (world.blocked(x, z, y, AGENT)) return false;
  for (const c of world.colliders) {
   if (c.active !== false && distanceTo(c, x, z) < c.r + WOODY_RADIUS * 0.8) return false;
  }
  y = world.height(x, z);
 }
 return true;
}

const SPOT_RINGS = [0.25, 0.5, 0.8, 1.15, 1.6, 2.2, 3];
// Parado, el hocico y la cola llegan más lejos que su radio: el sitio tiene que dejar hueco para todo el cuerpo, también de terreno por el que se pueda pasar
const SPOT_CLEARANCE = 0.8;

const AROUND = Array.from({ length: 8 }, (_, i) => [Math.cos((i / 8) * Math.PI * 2) * SPOT_CLEARANCE, Math.sin((i / 8) * Math.PI * 2) * SPOT_CLEARANCE]);

function spotIsClear(world, x, z) {
 const y = world.height(x, z);
 if (world.blocked(x, z, y, AGENT) || AROUND.some(([dx, dz]) => world.blocked(x + dx, z + dz, y, AGENT))) return false;
 return !world.colliders.some((c) => c.active !== false && distanceTo(c, x, z) < c.r + SPOT_CLEARANCE);
}

// Donde se sienta, espera o hace de guía: si el punto pedido está ocupado, de los sitios libres de alrededor, el más cercano a Woody.
// Con «reach», solo valen los que alcanza en línea recta desde ahí
export function freeSpot(world, spot, from = spot, reach = null) {
 if (spotIsClear(world, spot.x, spot.z)) return spot;
 let best = null, bestCost = Infinity;
 for (const ring of SPOT_RINGS) {
  for (let i = 0; i < 16; i++) {
   const x = spot.x + Math.cos((i / 16) * Math.PI * 2) * ring, z = spot.z + Math.sin((i / 16) * Math.PI * 2) * ring;
   const cost = ring + Math.hypot(x - from.x, z - from.z);
   if (cost >= bestCost || !spotIsClear(world, x, z) || (reach && crossesSolid(world, reach, { x, z }))) continue;
   best = { ...spot, x, z };
   bestCost = cost;
  }
 }
 return best ?? spot;
}

// Para el sitio libre: que el camino recto no atraviese ningún obstáculo. Si ya está pegado a uno al salir, ese solo cuenta pasados los primeros pasos
const ESCAPE = 0.45;

function crossesSolid(world, a, b) {
 const solid = world.colliders.filter((c) => c.active !== false);
 const touching = new Set(solid.filter((c) => distanceTo(c, a.x, a.z) < c.r + 0.05));
 const length = Math.hypot(b.x - a.x, b.z - a.z);
 const steps = Math.max(1, Math.ceil(length / 0.2));
 for (let i = 1; i <= steps; i++) {
  const away = (length * i) / steps;
  const x = a.x + ((b.x - a.x) * i) / steps, z = a.z + ((b.z - a.z) * i) / steps;
  if (solid.some((c) => (away >= ESCAPE || !touching.has(c)) && distanceTo(c, x, z) < c.r)) return true;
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
   if (world.colliders.some((c) => c.active !== false && distanceTo(c, spot.x, spot.z) < c.r + WOODY_RADIUS + 0.2)) continue;
   if (!clearLine(world, spot, player)) continue;
   return spot;
  }
 }
 return null;
}

export function updateBrain(brain, dt, { world, player, woody, busy, attend = false, visible = null }) {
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
  if (brain.postFor !== woody.post) Object.assign(brain, { postFor: woody.post, postSpot: freeSpot(world, woody.post, position, position) });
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

 // Si se para de pie en un sitio sin hueco para el cuerpo, se recoloca en el libre más cercano antes de sentarse
 const settling = brain.mode === "follow" && !woody.post && !brain.detour && !following && !waitHere && toPlayer < FOLLOW_GAP + 1.1;
 if (!settling || brain.posture !== "stand") brain.restSpot = null;
 else if (!brain.moving && !brain.restSpot && brain.posture === "stand" && !spotIsClear(world, position.x, position.z)) brain.restSpot = { ...freeSpot(world, { x: position.x, z: position.z }, feet, position), reached: false };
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
  if (target === feet || following) {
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

 const blend = 1 - Math.exp(-9 * dt);
 brain.velocity.x += (dirX * wantedSpeed - brain.velocity.x) * blend;
 brain.velocity.z += (dirZ * wantedSpeed - brain.velocity.z) * blend;

 const fromX = position.x;
 const fromZ = position.z;
 moveAgent(world, position, brain.velocity.x * dt, brain.velocity.z * dt, WOODY_RADIUS, AGENT);
 const travelled = Math.hypot(position.x - fromX, position.z - fromZ);
 brain.speed = dt > 0 ? travelled / dt : 0;
 if (dt > 0) {
  const k = 1 - Math.exp(-dt / 0.18), pace = brain.pace;
  pace.x += ((position.x - fromX) / dt - pace.x) * k;
  pace.z += ((position.z - fromZ) / dt - pace.z) * k;
  pace.speed = Math.hypot(pace.x, pace.z);
 }
 brain.moving = wantedSpeed > 0.2;

 const aheadX = -Math.sin(woody.facing), aheadZ = -Math.cos(woody.facing);
 const front = world.height(position.x + aheadX * PAWS, position.z + aheadZ * PAWS);
 const rear = world.height(position.x - aheadX * PAWS, position.z - aheadZ * PAWS);
 const ground = Math.max((front + rear) / 2, world.height(position.x, position.z), world.waterLevel - SWIM_DEPTH);
 position.y += Math.max(-CLIMB * dt, Math.min(CLIMB * dt, ground - position.y));
 const slope = Math.max(-0.55, Math.min(0.55, Math.atan2(front - rear, PAWS * 2)));
 brain.pitch += (slope - brain.pitch) * (1 - Math.exp(-10 * dt));

 if (brain.moving && brain.speed < wantedSpeed * 0.3) brain.stuck += dt;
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
 if (brain.mode !== "guide" && !woody.post && (brain.stuck > 6 || brain.noWay > 3 || toPlayer > LOST_DISTANCE)) {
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
 else if (!busy && (brain.posture === "stand" || attend) && toPlayer > 0.5) {
  const look = Math.atan2(-(feet.x - position.x), -(feet.z - position.z));
  let turn = look - woody.facing;
  turn = Math.atan2(Math.sin(turn), Math.cos(turn));
  woody.facing += turn * Math.min(1, dt * 3);
 }
 if (!brain.moving || brain.speed < 0.15) keepBodyClear(world, position, brain.tips);

 const playerStill = Math.hypot(player.velocity.x, player.velocity.z) < 0.3;
 if (!brain.moving && (playerStill || woody.post?.lie) && brain.mode === "follow" && !busy) brain.rest += dt * (woody.post?.lie ? 3 : 1);
 else if (brain.moving) brain.rest = 0;
 brain.wantsSit = brain.posture === "stand" && brain.rest > SIT_AFTER;
 brain.wantsLie = brain.posture === "sit" && brain.rest > LIE_AFTER;

 woody.mode = brain.mode;
 return out;
}

export function startGuide(brain, world, woody, placeId) {
 const place = world.guide?.places.find((entry) => entry.id === placeId);
 const route = place && freeRoute(world, findRoute(world.guide, woody.position, placeId), woody.position);
 if (!route) return false;
 Object.assign(brain, { mode: "guide", route, routeIndex: 0, place, waiting: false, rest: 0, detour: null });
 return true;
}

export function stopGuide(brain) {
 Object.assign(brain, { mode: "follow", route: null, place: null, waiting: false, detour: null });
}

export function startPet(brain, spot) {
 Object.assign(brain, { mode: "pet", petSpot: spot, petTimer: 0, route: null, waiting: false, rest: 0 });
}

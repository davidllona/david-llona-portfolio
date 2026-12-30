import * as THREE from "three";
import { clearLine, endErrand, roomFor, startErrand } from "./WoodyBrain";
import { startAct } from "./woodyActs";
import { within } from "../worlds/collision";

export const BALL = 0.085;
const STEP = 1 / 60;
const GRAVITY = 9.8;
const LONGEST = 9;
const LOFT = (67 * Math.PI) / 180;
const REACH = { least: 5, spread: 5, shorter: [1, 0.72, 0.5, 0.32] };
const ASIDE = [0, 0.25, -0.25, 0.55, -0.55, 0.95, -0.95, 1.5, -1.5, 2.3, -2.3, 3.1];
const BOUNCE = { up: 0.5, on: 0.5, least: 1, roll: 2.6, still: 0.15 };
const HAND = { ahead: 0.35, up: 1.45 };
// El balón sale de la mano en el fotograma 8 de Astro_Basket_Throw
const RELEASE = 0.267;
const LET_GO = 0.22;

const RUN = 7.4;
const START = { speed: 1.9, takes: 0.36, pickUp: 0.2 };
// La boca en Woody_JumpUp, Woody_PickupBall y Woody_DropBall, ya a la escala del mundo
const LEAP = { ahead: 0.675, up: 1.27, speed: 1.25, takes: 0.46, snap: 0.24, blend: 0.14 };
const PICK = { ahead: 0.25, from: 0.4, to: 0.52 };
const DROP = { at: 0.5, near: 1.55 };

const mouthAt = new THREE.Vector3();
const spun = new THREE.Vector3();

export const createFetch = () => ({ step: null, phase: "home", position: new THREE.Vector3(), from: new THREE.Vector3(), path: null, t: 0, leap: null, rest: null });
export const carrying = (fetch) => fetch.step === "return";

const floorAt = (world, x, z) => Math.max(world.height(x, z), world.waterSurface?.(x, z) ?? -Infinity) + BALL;

function flight(world, from, velocity, gravity) {
 const p = { ...from }, v = { ...velocity }, points = [{ ...p }], hits = [];
 while (points.length * STEP < LONGEST) {
  v.y -= gravity * STEP;
  p.x += v.x * STEP;
  p.y += v.y * STEP;
  p.z += v.z * STEP;
  const floor = floorAt(world, p.x, p.z);
  if (p.y <= floor) {
   p.y = floor;
   if (v.y < -BOUNCE.least) {
    hits.push({ at: points.length, x: p.x, z: p.z, strength: Math.min(1, -v.y / 9) });
    v.y *= -BOUNCE.up;
    v.x *= BOUNCE.on;
    v.z *= BOUNCE.on;
   } else {
    v.y = 0;
    const grip = Math.exp(-BOUNCE.roll * STEP);
    v.x *= grip;
    v.z *= grip;
   }
   if (v.y === 0 && Math.hypot(v.x, v.z) < BOUNCE.still) {
    points.push({ ...p });
    break;
   }
  }
  points.push({ ...p });
 }
 return { points, hits };
}

const dry = (world, { x, z }) => (world.waterSurface?.(x, z) ?? null) === null && world.height(x, z) > world.waterLevel + 0.05 && !world.blocked(x, z, world.height(x, z), { dog: true });

// Un poste o un tronco siguen hacia arriba; por encima de una casa, una valla o una roca sí puede volar
const OVER = { post: 7, wall: 4.5 };
function touchesSomething(world, colliders, points) {
 for (const { x, y, z } of points) {
  const up = y - world.height(x, z);
  if (world.overhead?.(x, up, z) || colliders.some((c) => up < (c.poly || c.bx !== undefined ? OVER.wall : OVER.post) && within(c, x, z, c.r + BALL))) return true;
 }
 return false;
}

// Se calcula el vuelo entero, botes incluidos, y solo vale si acaba en un sitio seco del que Woody pueda volver
export function planThrow(world, player, woody, wished = REACH.least + Math.random() * REACH.spread) {
 const gravity = GRAVITY * (world.gravity ?? 1);
 const colliders = world.colliders.filter((c) => c.active !== false && within(c, player.position.x, player.position.z, c.r + REACH.least + REACH.spread + 3));
 for (const shorter of REACH.shorter) {
  const reach = wished * shorter, speed = Math.sqrt((gravity * reach) / Math.sin(2 * LOFT));
  for (const aside of ASIDE) {
   const facing = player.facing + aside, ax = -Math.sin(facing), az = -Math.cos(facing);
   const from = { x: player.position.x + ax * HAND.ahead, y: player.position.y + HAND.up, z: player.position.z + az * HAND.ahead };
   const landing = { x: from.x + ax * reach, z: from.z + az * reach };
   if (!dry(world, landing) || !clearLine(world, player.position, landing)) continue;
   const { points, hits } = flight(world, from, { x: ax * speed * Math.cos(LOFT), y: speed * Math.sin(LOFT), z: az * speed * Math.cos(LOFT) }, gravity);
   const rest = points.at(-1);
   if (![...hits, rest].every((one) => dry(world, one)) || touchesSomething(world, colliders, points)) continue;
   if (!roomFor(world, rest.x, rest.z, player.position) || !clearLine(world, woody, rest) || !clearLine(world, rest, player.position)) continue;
   return { facing, points, hits, rest };
  }
 }
 return null;
}

const toward = (from, to, short) => {
 const dx = to.x - from.x, dz = to.z - from.z, length = Math.hypot(dx, dz) || 1;
 return { x: to.x - (dx / length) * short, z: to.z - (dz / length) * short, facing: Math.atan2(-dx, -dz), length };
};

// Dónde la alcanza saltando, si llega antes que ella. Después de botar no: le saldría de entre las patas
function planLeap(world, path, woody) {
 for (let i = 2; i < path.hits[0].at; i++) {
  const { x, y, z } = path.points[i], up = y - world.height(x, z);
  if (y >= path.points[i - 1].y || up > LEAP.up || up < LEAP.up - 0.25) continue;
  const spot = toward(woody, { x, z }, LEAP.ahead);
  if (START.takes + START.pickUp + Math.max(0, spot.length - LEAP.ahead) / RUN < i * STEP - LEAP.takes && roomFor(world, spot.x, spot.z)) return { ...spot, at: i * STEP };
 }
 return null;
}

export function throwBall(fetch, { world, player, woody }) {
 const path = planThrow(world, player, woody.position);
 if (!path) return false;
 Object.assign(fetch, { step: "throw", phase: "hand", path, t: -RELEASE, leap: null, rest: path.rest });
 player.facing = path.facing;
 player.act?.("Astro_Basket_Throw", { fade: 0.08 });
 return true;
}

export function dropIt(fetch, brain) {
 if (!fetch.step) return;
 fetch.step = null;
 if (fetch.phase !== "ground") fetch.phase = "home";
 if (brain.errand?.kind === "ball") endErrand(brain);
}

const chase = (brain, position, rest) => {
 const { x, z, facing } = toward(position, rest, PICK.ahead);
 startErrand(brain, { kind: "ball", x, z, facing, speed: RUN, gap: 0.12, limit: 12 });
};

export function updateFetch(fetch, dt, { world, player, woody, brain, acts, controller, out, tell, sound, onHome }) {
 if (!fetch.step && fetch.phase !== "ground") return;
 const before = fetch.t;
 fetch.t += dt;
 if (fetch.path && fetch.phase !== "mouth") for (const hit of fetch.path.hits) if (hit.at * STEP > before && hit.at * STEP <= fetch.t) sound("ball-floor", hit, hit.strength * 0.6);

 if (fetch.step === "throw" && fetch.t >= 0) {
  fetch.phase = "air";
  sound("ball-throw", player.position);
  tell("throw");
  fetch.step = "wake";
 }
 // Si estaba tumbado o rodando, primero se levanta
 if (fetch.step === "wake" && !acts.name) {
  const fresh = brain.posture !== "lie" && controller.name !== "Woody_WakeUp";
  fetch.leap = fresh && fetch.t < 0.1 ? planLeap(world, fetch.path, woody.position) : null;
  if (fetch.leap) startErrand(brain, { kind: "ball", ...fetch.leap, speed: RUN, gap: 0.16, limit: 12 });
  else chase(brain, woody.position, fetch.rest);
  if (fresh) {
   brain.posture = "stand";
   startAct(acts, "fetch", [{ clip: "Woody_FetchStart", speed: START.speed, fade: 0.15 }], controller);
  }
  fetch.step = "chase";
 }
 if (fetch.step === "chase") {
  const over = fetch.t >= (fetch.path.points.length - 1) * STEP;
  if (fetch.leap && fetch.t >= fetch.leap.at - LEAP.takes) {
   if (Math.hypot(woody.position.x - fetch.leap.x, woody.position.z - fetch.leap.z) < 0.55 && !acts.name) {
    fetch.step = "leap";
    woody.facing = fetch.leap.facing;
    startAct(acts, "leap", [{ clip: "Woody_JumpUp", speed: LEAP.speed, fade: 0.08 }, { clip: "Woody_Land", fade: 0.04 }], controller);
   } else {
    fetch.leap = null;
    chase(brain, woody.position, fetch.rest);
   }
  } else if (out.errand === "lost") dropIt(fetch, brain);
  else if (!fetch.leap && out.errand === "there" && over && !acts.name && !controller.busy) {
   fetch.step = "pick";
   startAct(acts, "pick", [{ clip: "Woody_PickupBall", fade: 0.12, speed: 1.15 }], controller);
  }
 }
 if (fetch.step === "leap") {
  const pull = 1 - Math.exp(-10 * dt);
  woody.position.x += (fetch.leap.x - woody.position.x) * pull;
  woody.position.z += (fetch.leap.z - woody.position.z) * pull;
  if (before < fetch.leap.at - LEAP.snap && fetch.t >= fetch.leap.at - LEAP.snap) controller.overlay("Woody_MouthSnap", { fade: 0.05 });
  if (fetch.phase === "air" && fetch.t >= fetch.leap.at) {
   fetch.phase = "mouth";
   tell("catch");
  }
 }
 if (fetch.step === "pick" && controller.name === "Woody_PickupBall" && controller.phase > PICK.to) fetch.phase = "mouth";
 if ((fetch.step === "leap" || fetch.step === "pick") && fetch.phase === "mouth" && !acts.name) {
  fetch.step = "return";
  endErrand(brain);
 }
 if (fetch.step === "return" && !controller.busy && !brain.detour && player.grounded && brain.pace.speed < 0.6 && Math.hypot(player.position.x - woody.position.x, player.position.z - woody.position.z) < DROP.near) {
  fetch.step = "drop";
  startAct(acts, "drop", [{ clip: "Woody_DropBall", fade: 0.15 }], controller);
 }
 if (fetch.step === "drop") {
  if (fetch.phase === "mouth" && controller.name === "Woody_DropBall" && controller.phase > DROP.at) {
   const { x, y, z } = fetch.position, ahead = 0.35;
   fetch.path = flight(world, { x, y, z }, { x: -Math.sin(woody.facing) * ahead, y: 0.3, z: -Math.cos(woody.facing) * ahead }, GRAVITY * (world.gravity ?? 1));
   Object.assign(fetch, { phase: "ground", t: 0 });
   tell("fetch");
  }
  if (!acts.name) {
   fetch.step = null;
   onHome();
  }
 }
}

function onPath({ points }, t, target) {
 const at = Math.max(0, Math.min(points.length - 1, t / STEP)), i = Math.min(points.length - 2, Math.floor(at)), a = points[i], b = points[i + 1], k = at - i;
 return target.set(a.x + (b.x - a.x) * k, a.y + (b.y - a.y) * k, a.z + (b.z - a.z) * k);
}

// Después de animar los esqueletos: así la pelota no va un fotograma por detrás de la mano ni de la boca
export function placeBall(fetch, node, { hand, mouth, controller }) {
 node.visible = fetch.phase !== "home";
 if (!node.visible) return;
 const { position } = fetch;
 spun.copy(position);
 mouth.getWorldPosition(mouthAt);
 if (fetch.phase === "hand") {
  if (hand) hand.getWorldPosition(position);
  else position.copy(fetch.path.points[0]);
  fetch.from.copy(position);
 } else if (fetch.phase === "mouth") position.copy(mouthAt);
 else {
  onPath(fetch.path, fetch.t, position);
  if (fetch.phase === "air") {
   const start = fetch.path.points[0], left = Math.max(0, 1 - fetch.t / LET_GO);
   position.x += (fetch.from.x - start.x) * left;
   position.y += (fetch.from.y - start.y) * left;
   position.z += (fetch.from.z - start.z) * left;
  }
  if (fetch.step === "leap") position.lerp(mouthAt, THREE.MathUtils.smoothstep(fetch.t, fetch.leap.at - LEAP.blend, fetch.leap.at));
  if (fetch.step === "pick" && controller.name === "Woody_PickupBall") position.lerp(mouthAt, THREE.MathUtils.smoothstep(controller.phase, PICK.from, PICK.to));
  node.rotation.x -= spun.sub(position).length() / BALL;
 }
 node.position.copy(position);
}

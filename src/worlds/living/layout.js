import { MODELS as TREE_MODELS, modelOf } from "./flora/species.js";
import { SOLIDS } from "./solids.js";
import { OVERHEAD } from "./overhead.js";
import { UPRIGHTS } from "./uprights.js";
import { PLUGS } from "./plugs.js";
import { distanceTo } from "../collision.js";
import { smoothstep as smooth } from "../../kit/math.js";

export const WATER_LEVEL = -0.25;
const MAX_WADE = -0.85;
const MAX_SLOPE = 1.25;

const distance = (ax, az, bx, bz) => Math.hypot(ax - bx, az - bz);

function toSegment(x, z, ax, az, bx, bz) {
 const dx = bx - ax;
 const dz = bz - az;
 const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz)));
 return { distance: Math.hypot(x - (ax + dx * t), z - (az + dz * t)), t };
}
function toPolyline(x, z, points) {
 let best = Infinity;
 for (let i = 0; i < points.length - 1; i++) {
  best = Math.min(best, toSegment(x, z, points[i][0], points[i][1], points[i + 1][0], points[i + 1][1]).distance);
 }
 return best;
}

export const shoreRadius = (angle) => 46 + 3.2 * Math.sin(3 * angle + 0.6) + 2.2 * Math.sin(5 * angle + 2) + 1.2 * Math.sin(2 * angle);

export const PLATEAU = { x: 8, z: -26.5, halfX: 17, halfZ: 9, corner: 6, height: 4.2 };
function plateauDistance(x, z) {
 const qx = Math.abs(x - PLATEAU.x) - (PLATEAU.halfX - PLATEAU.corner);
 const qz = Math.abs(z - PLATEAU.z) - (PLATEAU.halfZ - PLATEAU.corner);
 return Math.hypot(Math.max(qx, 0), Math.max(qz, 0)) + Math.min(Math.max(qx, qz), 0) - PLATEAU.corner;
}
const RAMP = { from: [-14.5, -14], to: [-7.6, -22.5], width: 3.6 };
const RAMP_EASE = 0.2;
const RAMP_TOP = 0.92;
function rampProfile(along) {
 const t = Math.min(1, along / RAMP_TOP);
 const e = RAMP_EASE, top = 1 - e;
 if (t < e) return (t * t) / (2 * e) / top;
 if (t > 1 - e) return 1 - ((1 - t) * (1 - t)) / (2 * e) / top;
 return (t - e / 2) / top;
}

const HILLS = [
 { x: -31, z: -19, height: 1.9, radius: 9 },
 { x: -7, z: 37, height: 1.3, radius: 8 },
 { x: 31, z: 30, height: 1.7, radius: 9 },
 { x: -36, z: 10, height: 1.2, radius: 7 },
];

// Barandilla a los dos lados de la rampa, solo donde hay caída: la marca con nieve y tapa los huecos por los que se bajaba al pie del acantilado
export const RAMP_RAILS = [];
function fenceRamp() {
 const [ax, az] = RAMP.from, [bx, bz] = RAMP.to;
 const length = Math.hypot(bx - ax, bz - az);
 const ux = (bx - ax) / length, uz = (bz - az) / length;
 const OFFSET = 1.38, GAP = 1.3;
 for (const side of [-1, 1]) {
  let run = [];
  const close = () => {
   if (run.length > 1) RAMP_RAILS.push(run);
   run = [];
  };
  for (let along = 2.4; along < length + 1; along += GAP) {
   const at = (offset) => [ax + ux * along - uz * side * offset, az + uz * along + ux * side * offset];
   const [x, z] = at(OFFSET);
   const y = groundHeight(x, z);
   if (y - groundHeight(...at(OFFSET + 1.3)) > 0.5) run.push({ x, y, z });
   else close();
  }
  close();
 }
}

export const POND = { x: 8, z: -11.6, r: 4.8 };
export const RIVER = [
 [8, -11.6],
 [15, -9.2],
 [20.5, -4.5],
 [23.4, 2],
 [27, 8.5],
 [33, 12],
 [41, 13.5],
 [52, 14.5],
];
export const STREAM = [
 [15.5, -31],
 [12, -26.5],
 [9.2, -21.5],
 [8.2, -17.9],
];
export const WATERFALL = { x: 8.2, z: -17.3, top: PLATEAU.height, width: 2.6 };
const STREAM_DEPTH = 0.36;
export const STREAM_LEVEL = PLATEAU.height - 0.17;

export const BRIDGES = [{ from: [19.3, -0.4], to: [26.9, 0.9], width: 2.8, rise: 0.75 }];

const BRIDGE_LIP = 0.04;
export const bridgeArc = (bridge, t) => BRIDGE_LIP + Math.sin(t * Math.PI) ** (bridge.arch ?? 2) * (bridge.rise + 0.08);
export const bridgeSlope = (bridge, t) => {
 const arch = bridge.arch ?? 2, s = Math.max(1e-4, Math.sin(t * Math.PI));
 return arch * s ** (arch - 1) * Math.cos(t * Math.PI) * Math.PI * (bridge.rise + 0.08);
};

function bridgeHeight(x, z) {
 for (const bridge of BRIDGES) {
  const hit = toSegment(x, z, ...bridge.from, ...bridge.to);
  if (hit.distance < bridge.width / 2 && hit.t > 0 && hit.t < 1) {
   const ends = smooth(0, 0.07, hit.t) * smooth(0, 0.07, 1 - hit.t);
   const arc = bridgeArc(bridge, hit.t);
   return ends < 1 ? arc + (Math.max(groundHeight(x, z), 0) - arc) * (1 - ends) : arc;
  }
 }
 return null;
}

const boundsOf = (points, margin) => ({
 x0: Math.min(...points.map((p) => p[0])) - margin,
 x1: Math.max(...points.map((p) => p[0])) + margin,
 z0: Math.min(...points.map((p) => p[1])) - margin,
 z1: Math.max(...points.map((p) => p[1])) + margin,
});
const within = (x, z, box) => x > box.x0 && x < box.x1 && z > box.z0 && z < box.z1;
const SEA_FLOOR = -3.2;
let bounds = null;
function terrainBounds() {
 return (bounds ??= {
  hills: HILLS.map((hill) => ({ ...hill, reach2: (hill.radius * 2.1) ** 2 })),
  plateau: { x0: PLATEAU.x - PLATEAU.halfX - 2, x1: PLATEAU.x + PLATEAU.halfX + 2, z0: PLATEAU.z - PLATEAU.halfZ - 2, z1: PLATEAU.z + PLATEAU.halfZ + 2 },
  ramp: boundsOf([RAMP.from, RAMP.to], RAMP.width),
  river: boundsOf(RIVER, 3),
  pond: (POND.r + 0.5) ** 2,
 });
}

export function groundHeight(x, z) {
 const fromCentre = Math.hypot(x, z);
 if (fromCentre > 60) return SEA_FLOOR;
 const box = terrainBounds();
 const shore = shoreRadius(Math.atan2(z, x));
 let height = SEA_FLOOR * smooth(shore - 5, shore + 6, fromCentre);
 for (const hill of box.hills) {
  const d2 = (x - hill.x) ** 2 + (z - hill.z) ** 2;
  if (d2 < hill.reach2) height += hill.height * Math.exp((-d2 / (hill.radius * hill.radius)) * 2.2);
 }

 let lowland = true;
 const nearPlateau = within(x, z, box.plateau);
 if (nearPlateau || within(x, z, box.ramp)) {
  const edge = plateauDistance(x, z);
  const onPlateau = 1 - smooth(-1.5, 0.3, edge);
  const ramp = toSegment(x, z, ...RAMP.from, ...RAMP.to);
  const onRamp = 1 - smooth(RAMP.width / 2 - 0.5, RAMP.width / 2, ramp.distance);
  const rampHeight = height + (Math.max(height, PLATEAU.height * rampProfile(ramp.t)) - height) * onRamp;
  height = Math.max(height + (PLATEAU.height - height) * onPlateau, rampHeight);
  lowland = edge > 0.3;

  if (onPlateau > 0.5) {
   const channel = 1 - smooth(0.4, 1.3, toPolyline(x, z, STREAM));
   const spring = 1 - smooth(0.9, 2.1, distance(x, z, STREAM[0][0], STREAM[0][1]));
   height -= STREAM_DEPTH * Math.max(channel, spring) * onPlateau;
  }
 }

 if (lowland) {
  const toPond2 = (x - POND.x) ** 2 + (z - POND.z) ** 2;
  const nearPond = toPond2 < box.pond;
  const nearRiver = within(x, z, box.river);
  if (nearPond || nearRiver) {
   const toPond = Math.sqrt(toPond2);
   const pond = nearPond ? 1 - smooth(POND.r - 2.4, POND.r, toPond) : 0;
   const river = nearRiver ? 1 - smooth(0.9, 2.5, toPolyline(x, z, RIVER)) : 0;
   const carve = Math.max(pond * 1.15, river);
   if (carve > 0) height = Math.min(height, height * (1 - carve) + (WATER_LEVEL - 0.55) * carve);
   if (nearPond) height -= 1.0 * (1 - smooth(0.6, POND.r - 1.6, toPond));
  }
 }

 for (const rect of [COURT, PITCH]) {
  const outside = Math.max(rect.x0 - x, x - rect.x1, rect.z0 - z, z - rect.z1);
  if (outside < 3) height *= smooth(0.6, 3, outside);
 }
 return height;
}

export function height(x, z) {
 return bridgeHeight(x, z) ?? groundHeight(x, z);
}

// Con la marea retirada, el mar se ha ido de la orilla
function waterSurface(x, z) {
 if (bridgeHeight(x, z) !== null) return null;
 const ground = groundHeight(x, z);
 // El arroyo de la meseta corre por su cauce, más alto que el resto del agua
 if (ground > 3) return ground < STREAM_LEVEL && (toPolyline(x, z, STREAM) < 1.3 || distance(x, z, STREAM[0][0], STREAM[0][1]) < 2.1) ? STREAM_LEVEL : null;
 if (ground >= WATER_LEVEL || (SEA.out && Math.hypot(x, z) > 30)) return null;
 return WATER_LEVEL;
}

// Lo que sobresale por encima del suelo —aleros, copas, la casa del árbol—, por metros: una pelota en vuelo no lo cruza
let above = null;
function overhead(x, up, z) {
 above ??= new Map(OVERHEAD.cells.split(" ").map((one) => one.split(".").map((value) => parseInt(value, 36))));
 const layer = Math.floor(up - OVERHEAD.from);
 return layer >= 0 && layer < 8 && (((above.get(Math.floor(x + OVERHEAD.half) + Math.floor(z + OVERHEAD.half) * OVERHEAD.wide) ?? 0) >> layer) & 1) === 1;
}

function blocked(x, z, _fromY, agent) {
 const here = height(x, z);
 if (here <= MAX_WADE) return true;
 if (agent?.prop) return here < MAX_WADE - 0.2;
 if (bridgeHeight(x, z) !== null) return false;
 const e = 0.25;
 const slope = Math.hypot(height(x + e, z) - height(x - e, z), height(x, z + e) - height(x, z - e)) / (2 * e);
 return slope >= MAX_SLOPE;
}

export const COLORS = {
 proyectos: "#ff6b2c",
 "sobre-mi": "#9a6bff",
 contacto: "#2bb673",
 cv: "#ffb238",
 lab: "#19b6c9",
 deporte: "#ff5d8f",
};

export const SPAWN = { x: 0, z: 7.5 };
export const PAD = { x: 0, z: 0, padRadius: 4.6, color: "#8f8c99" };
export const PLAZA = { x: -24.5, z: -1.6, r: 5.5 };
export const WELL = { x: PLAZA.x, z: PLAZA.z };
export const PLAZA_LAMPS = [
 { x: PLAZA.x + PLAZA.r + 0.9, z: 2.2, turn: 0 },
 { x: PLAZA.x - PLAZA.r - 0.2, z: 1.7, turn: Math.PI },
];
export const PROJECT_CABINS = [
 { x: -14.2, z: -5.6, turn: -0.34, model: "casa-campo", size: 5.6, window: { x: 2.9, z: 3.2, turn: -0.3 } },
 { x: -20.6, z: -10.4, turn: -0.1, model: "casa-bosque", size: 5.2, window: { x: 2.8, z: 3.1, turn: -0.35 } },
 { x: -28.2, z: -8.7, turn: 0.17, model: "casa-roja", size: 5.2, window: { x: -2.9, z: 3.1, turn: 0.3 }, emblem: 1 },
 { x: -34.7, z: -3.8, turn: 0.44, model: "casa-balcones", size: 5.4, window: { x: -3.0, z: 3.0, turn: 0.38 } },
 { x: -33.5, z: 7.5, turn: Math.PI - 0.55, model: "casa-rosa", size: 5.4, window: { x: -2.9, z: 3.1, turn: 0.3 } },
 { x: -15.8, z: 7.5, turn: 0.55 - Math.PI, model: "casa-naranja", size: 5.2, window: { x: 2.9, z: 3.1, turn: -0.3 } },
];
export const cabinParts = (c) => {
 const house = { x: c.x, z: c.z - 1.6 };
 const cos = Math.cos(c.turn), sin = Math.sin(c.turn);
 const at = (dx, dz) => ({ x: house.x + dx * cos + dz * sin, z: house.z - dx * sin + dz * cos });
 if (c.solid) return { house, at, stand: null, solid: c.solid.map(([dx, dz, r]) => ({ ...at(dx, dz), r })) };
 return { house, at, stand: at(c.window.x, c.window.z), solid: null };
};
export const cabinFront = (c, ahead = 5) => cabinParts(c).at(0.4, ahead);
export const BENCHES = [
 { x: PLAZA.x - 3.9, z: PLAZA.z + 4.0, turn: Math.PI - 0.42 },
 { x: PLAZA.x + 2.7, z: PLAZA.z + 4.7, turn: Math.PI + 0.2 },
];
export const LAB_TOTEMS = [
 { x: -19.6, z: 10.6 },
 { x: -24.5, z: 12.0 },
 { x: -29.4, z: 10.6 },
];
// Huecos de un palmo entre un sólido de uprights.js y su vecino, donde uno se quedaría encajado. Van aquí y no en plugs.js
// porque allí cada tope planta una mata, y estos quedan dentro de lo que ya se ve
const NOOKS = [
 { x: -11.9, z: -4.6, r: 0.1 },
 { x: 8.6, z: -37.8, r: 0.1 },
 { x: 27, z: 14, r: 0.1 },
 { x: 21.5, z: -17.7, r: 0.1 },
];

export const CV_KIOSK = { x: 6.6, z: 6.4 };
export const CV_DESK = { floor: 2.1, lamp: [0.95, 2.02, 0.12] };
export const TREEHOUSE = { x: 1.5, z: -27 };
export const OBSERVATORY = { x: 19, z: -25.5 };
export const CONTACT = { x: 34, z: -2.5, post: { x: 34, z: -0.9, turn: -0.15 } };
export const TROPHIES = { x: CONTACT.x, z: CONTACT.z - 4.4, turn: 0 };
export const COURT = { x0: -5, x1: 11, z0: 20, z1: 30.4 };
export const BASKET = {
 center: { x: (COURT.x0 + COURT.x1) / 2, z: (COURT.z0 + COURT.z1) / 2 },
 hoop: { x: COURT.x1 - 0.9, z: (COURT.z0 + COURT.z1) / 2, rimHeight: 3.0 },
 ballStand: { x: COURT.x0 + 5.8, z: COURT.z1 - 1.8 },
};
export const TRIPLES_SIGN = { x: 5.8, z: COURT.z0 + 0.5 };
export const TRIPLES_BOARD = { x: -3.2, z: COURT.z0 + 0.7 };
export const COURT_FENCE = { x0: COURT.x0 - 0.45, x1: COURT.x1 + 0.45, z0: COURT.z0 - 0.45, z1: COURT.z1 + 0.45, height: 3.3, gate: { x: 0, width: 1.9 } };
export const GARDEN = {
 x: 19, z: 17,
 pond: { x: 19, z: 17.4, rx: 3.5, rz: 2.5, depth: 0.24 },
 bridge: { from: [19, 13.6], to: [19, 21.2] },
 torii: { x: 15.0, z: 13.5, turn: Math.PI / 4, size: 3.6 },
 teaHouse: { x: 24.4, z: 13.4, turn: -0.35, size: 5.0 },
 bench: { x: 14.6, z: 18.7, turn: 1.25 },
 lamps: [[15.9, 15.5], [22.3, 19.7], [15.8, 20.3], [21.2, 15.2]],
 cherries: [[20.6, 10.4, 1.0], [27.5, 17.8, 0.9], [17.4, 10.9, 0.9]],
};
BRIDGES.push({ from: GARDEN.bridge.from, to: GARDEN.bridge.to, width: 1.3, rise: 0.85, arch: 1.3, own: true });
export const PITCH = { x0: -33, x1: -14, z0: 17, z1: 29 };
const FOOTBALL_SOLIDS = [
 { x: PITCH.x0 + 2.3, z: 23 - 2.4, r: 0.16 },
 { x: PITCH.x0 + 2.3, z: 23 + 2.4, r: 0.16 },
 { x: PITCH.x0 + 0.8, z: 23 - 2.4, r: 0.12 },
 { x: PITCH.x0 + 0.8, z: 23 + 2.4, r: 0.12 },
 { x: PITCH.x0 + 1.4, z: 23 - 4.7, r: 0.55 },
 { x: PITCH.x0 + 6.2 - 0.4, z: PITCH.z0 - 1.9, r: 0.62 },
 { x: PITCH.x0 + 6.2 + 0.4, z: PITCH.z0 - 1.9, r: 0.62 },
];
export const SCOREBOARD = { x: PITCH.x0 + 1.1, z: (PITCH.z0 + PITCH.z1) / 2 - 3.85, turn: Math.PI / 2 - 0.3, scale: 1.15, y: 1.3, half: 1.33 };
const scoreboardCollider = { r: 0.16 };
// El marcador se aparta durante el partido; su choque va con él
export function placeScoreboard(z) {
 const along = SCOREBOARD.half * SCOREBOARD.scale;
 const dx = Math.cos(SCOREBOARD.turn) * along, dz = -Math.sin(SCOREBOARD.turn) * along;
 Object.assign(scoreboardCollider, { x: SCOREBOARD.x - dx, z: z - dz, bx: SCOREBOARD.x + dx, bz: z + dz });
}
placeScoreboard(SCOREBOARD.z);
// La bajada del trineo: sale de la cima de la colina del noroeste hacia el este, se cuela entre el arce y la casa roja,
// tuerce al norte por el llano y rodea el árbol milenario por la playa hasta morir cuesta arriba al pie de la misma colina
export const SLED_ROUTE = [
 [-32.3, -18.9],
 [-29.6, -18.6],
 [-26.8, -17.4],
 [-24.2, -16.6],
 [-21.4, -16.8],
 [-19.6, -18.2],
 [-19.7, -20.4],
 [-21.9, -22.5],
 [-20.9, -25.3],
 [-22.7, -27.7],
 [-25.4, -29.3],
 [-28.0, -30.3],
 [-30.6, -30.0],
 [-33.0, -28.3],
 [-34.7, -25.8],
 [-35.3, -23.0],
];
export const SLED_SIGN = { text: "TRINEO", icon: "sled", x: -17.8, z: -14.4, turn: 0.3 };
export const WIND_CHIME = { x: -27.5, z: -22.5 };
export const SIGNPOSTS = [
 { text: "NAVE", icon: "rocket", x: -3.7, z: 8.7, turn: 0.22 },
 { text: "CV", icon: "cv", x: 9.3, z: 8.1, turn: -0.28 },
 { text: "BALONCESTO", icon: "basketball", x: -2.4, z: 13.6, turn: 0.18 },
 { text: "FÚTBOL", icon: "football", x: -13.7, z: 16.0, turn: -0.3 },
 { text: "OBSERVATORIO", icon: "observatory", x: 16.2, z: -21.8, turn: 0.2 },
 { text: "LOGROS", icon: "trophy", x: 30.6, z: 3.5, turn: -0.15 },
 { text: "JARDÍN", icon: "garden", x: 12.3, z: 14.6, turn: 0.55 },
 { text: "PROYECTOS", icon: "projects", x: PLAZA.x, z: PLAZA.z - 7.2, turn: 0, scale: 1.45 },
];
const FORMER_SIGNS = [
 { x: -11.0, z: -13.2, turn: 0.3 },
 { x: TREEHOUSE.x + 3.5, z: TREEHOUSE.z + 1.1, turn: -0.12, scale: 1.2 },
];
export const SIGN_SPAN = 1.0;
export const SIGN_BOARD = { width: 2.36, height: 0.8, y: 1.66, tilt: -0.3, depth: 0.08 };
const postsOf = (signs) => signs.flatMap((s) => [-1, 1].map((side) => ({ x: s.x + Math.cos(s.turn) * SIGN_SPAN * (s.scale ?? 1) * side, z: s.z - Math.sin(s.turn) * SIGN_SPAN * (s.scale ?? 1) * side })));
const signPosts = postsOf(SIGNPOSTS);
export const ANCIENT_TREES = [
 { x: -29.5, z: -25.5, scale: 1.25 },
 { x: 26.5, z: -31, scale: 1.05 },
];
const FORMER_ANCIENT_TREE = { x: 17, z: 33 };

export const PATHS = [
 [[0, 5], [0, 19.5]],
 [[-4.6, 0], [-39, 0]],
 [[4.6, 0], [19.3, -0.4]],
 [[26.9, 0.9], [34, 1.6]],
 [[-3.3, -3.3], [-10.5, -9.5], [-14.5, -14]],
 [[-7.6, -22.5], [-3, -25], [1.5, -24.4]],
 [[1.5, -24.4], [10, -23.2], [19, -22.6]],
 [[-3.3, 3.6], [-12, 11], [-17, 16.5]],
 [[-24.5, 0], [-24.5, 5.6]],
 [[3.6, 3.4], [6.6, 5.4]],
];
function pathDistance(x, z) {
 let best = Infinity;
 for (const path of PATHS) best = Math.min(best, toPolyline(x, z, path));
 return best;
}
// La rampa une dos sendas y se pinta como ellas. Va aparte de PATHS porque de esa lista cuelga el reparto sembrado de flores y arbustos
const TRAILS = [...PATHS, [RAMP.from, RAMP.to]];
function trailDistance(x, z) {
 return Math.min(pathDistance(x, z), toSegment(x, z, ...RAMP.from, ...RAMP.to).distance);
}

export function pathEdge(x, z, base = surface(x, z, false)) {
 if (base === "stone" || base === "plaza" || base === "bed" || base === "rock" || base === "path") return 9;
 return trailDistance(x, z) - (1.0 + (noise2(x * 0.33, z * 0.33) - 0.5) * 0.5);
}

export function noise2(x, z) {
 const hash = (ix, iz) => {
  const v = Math.sin(ix * 127.1 + iz * 311.7) * 43758.5453;
  return v - Math.floor(v);
 };
 const x0 = Math.floor(x), z0 = Math.floor(z);
 const tx = x - x0, tz = z - z0;
 const sx = tx * tx * (3 - 2 * tx), sz = tz * tz * (3 - 2 * tz);
 const top = hash(x0, z0) * (1 - sx) + hash(x0 + 1, z0) * sx;
 const bottom = hash(x0, z0 + 1) * (1 - sx) + hash(x0 + 1, z0 + 1) * sx;
 return top * (1 - sz) + bottom * sz;
}
export const meadow = (x, z) => noise2(x * 0.085 + 3.1, z * 0.085 - 1.7) * 0.7 + noise2(x * 0.27, z * 0.27 + 9) * 0.3;

let shadeSpots = [];

export function surface(x, z, paths = true) {
 const h = groundHeight(x, z);
 if (h < WATER_LEVEL - 0.05) return "bed";
 const fromCentre = Math.hypot(x, z);
 const shore = shoreRadius(Math.atan2(z, x));
 const rough = noise2(x * 0.33, z * 0.33) - 0.5;
 const beach = fromCentre > shore - 5.5 + rough * 2.2;
 const seaside = fromCentre > shore - 10;
 if (h < WATER_LEVEL + 0.13) return seaside ? "wetsand" : "bank";
 if (beach) return "sand";
 if (h < -0.03) return seaside ? "sand" : "bank";
 if (within(x, z, terrainBounds().plateau) && Math.abs(plateauDistance(x, z) + 0.6) < 2.4) {
  const e = 0.4;
  const slope = Math.hypot(groundHeight(x + e, z) - groundHeight(x - e, z), groundHeight(x, z + e) - groundHeight(x, z - e)) / (2 * e);
  if (slope > 0.95) return "rock";
 }
 if (distance(x, z, PAD.x, PAD.z) < PAD.padRadius + 0.6) return "stone";
 if (distance(x, z, PLAZA.x, PLAZA.z) < PLAZA.r + rough * 0.5) return "plaza";
 if ([COURT, PITCH].some((rect) => x > rect.x0 - 0.5 && x < rect.x1 + 0.5 && z > rect.z0 - 0.5 && z < rect.z1 + 0.5)) return "path";
 const toPath = paths ? trailDistance(x, z) : Infinity;
 const width = 1.2 + rough * 0.5;
 if (toPath < width - 0.32) return "path";
 if (toPath < width) return "pathEdge";
 if (h > 3 && h < PLATEAU.height - 0.07) return "bank";
 const damp = Math.min(distance(x, z, POND.x, POND.z) - POND.r, toPolyline(x, z, RIVER) - 2.2, h < 1.2 ? plateauDistance(x, z) + 0.6 : 9);
 if (damp < 2.4 + rough * 2.5) return "moss";
 if (shadeSpots.some((spot) => (spot.x - x) ** 2 + (spot.z - z) ** 2 < spot.r2)) return "shade";
 return meadow(x, z) > 0.56 ? "meadow" : "grass";
}
const GRASSY = new Set(["grass", "meadow", "shade", "moss"]);
export const isGrassy = (x, z) => GRASSY.has(surface(x, z));

function createRandom(seed) {
 let state = seed;
 return () => {
  state = (state + 0x6d2b79f5) | 0;
  let t = Math.imul(state ^ (state >>> 15), 1 | state);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
 };
}
const random = createRandom(20261112);

const inRect = (x, z, rect, margin) => x > rect.x0 - margin && x < rect.x1 + margin && z > rect.z0 - margin && z < rect.z1 + margin;
const CLEARINGS = [
 { ...PAD, r: 8.5 },
 { ...CV_KIOSK, r: 2.6 },
 { ...TREEHOUSE, r: 5.2 },
 { ...OBSERVATORY, r: 5 },
 { x: CONTACT.x, z: CONTACT.z, r: 7.5 },
 { ...WIND_CHIME, r: 2.4 },
 { x: POND.x, z: POND.z, r: POND.r + 0.8 },
 { x: WATERFALL.x, z: WATERFALL.z - 1.5, r: 3 },
 ...PROJECT_CABINS.map((c) => ({ ...c, r: 4.6 })),
 { ...PLAZA, r: PLAZA.r + 6.5 },
 { x: PLAZA.x, z: 7, r: 8.5 },
 ...LAB_TOTEMS.map((c) => ({ ...c, r: 2.4 })),
 ...ANCIENT_TREES.map((t) => ({ ...t, r: 4.5 })),
 { ...FORMER_ANCIENT_TREE, r: 4.5 },
];
function isClear(x, z, margin) {
 if (CLEARINGS.some((c) => distance(x, z, c.x, c.z) < c.r + margin)) return false;
 if (inRect(x, z, COURT, 2 + margin) || inRect(x, z, PITCH, 2 + margin)) return false;
 if (pathDistance(x, z) < 2.2 + margin) return false;
 if (toPolyline(x, z, RIVER) < 3 + margin || toPolyline(x, z, STREAM) < 1.6 + margin) return false;
 return toSegment(x, z, ...RAMP.from, ...RAMP.to).distance > 3 + margin;
}

function scatter(count, { margin = 0, spacing = 0, others = [], accept, tries = 80 } = {}) {
 const points = [];
 for (let i = 0; points.length < count && i < count * tries; i++) {
  const angle = random() * Math.PI * 2;
  const radius = Math.sqrt(random()) * (shoreRadius(angle) - 2);
  const x = Math.cos(angle) * radius;
  const z = Math.sin(angle) * radius;
  const y = groundHeight(x, z);
  if (margin > -50 && !isClear(x, z, margin)) continue;
  if (accept && !accept(x, z, y)) continue;
  if (spacing && [...points, ...others].some((p) => distance(p.x, p.z, x, z) < spacing)) continue;
  points.push({ x, y, z, seed: random(), turn: random() * Math.PI * 2 });
 }
 return points;
}

const flat = (x, z) => {
 const e = 0.6;
 return Math.hypot(groundHeight(x + e, z) - groundHeight(x - e, z), groundHeight(x, z + e) - groundHeight(x, z - e)) / (2 * e) < 0.45;
};
const dryLand = (x, z, y) => y > -0.02 && flat(x, z) && !["sand", "wetsand", "bank", "bed"].includes(surface(x, z));

const VIEWPOINTS = [
 { x: SPAWN.x, z: SPAWN.z + 2, r: 5.5 },
 { x: CV_KIOSK.x, z: CV_KIOSK.z + 3, r: 3 },
 { x: TREEHOUSE.x + 2, z: TREEHOUSE.z + 5.5, r: 4.5 },
 { x: OBSERVATORY.x, z: OBSERVATORY.z + 5.5, r: 4 },
 { x: CONTACT.x, z: CONTACT.z + 6.5, r: 5 },
 { x: POND.x, z: POND.z + 7, r: 4 },
 { x: WIND_CHIME.x, z: WIND_CHIME.z + 3.5, r: 3 },
 ...PROJECT_CABINS.map((c) => ({ ...cabinFront(c, 6.6), r: 3.6 })),
 ...LAB_TOTEMS.map((c) => ({ x: c.x, z: c.z + 3.6, r: 2.8 })),
];
const forest = (x, z) => noise2(x * 0.072 + 11.3, z * 0.072 - 5.1) * 0.75 + noise2(x * 0.19 - 3, z * 0.19 + 8) * 0.25;
const treeSite = (x, z, y) =>
 dryLand(x, z, y) &&
 forest(x, z) > 0.44 &&
 pathDistance(x, z) > 4.4 &&
 !VIEWPOINTS.some((v) => distance(x, z, v.x, v.z) < v.r) &&
 ![COURT, PITCH].some((rect) => x > rect.x0 - 3 && x < rect.x1 + 3 && z > rect.z0 - 2 && z < rect.z1 + 7);

const allTrees = scatter(118, { margin: 0.6, spacing: 3.1, accept: treeSite });
const CHERRY_GROVES = [
 { x: -22, z: 10.5, r: 7 },
 { x: 15, z: 15, r: 7.5 },
 { x: -9, z: -13, r: 5 },
];
const COLOR_GROVES = [
 ...CHERRY_GROVES.map((grove) => ({ ...grove, kind: "cherry" })),
 { x: -31, z: 20, r: 10, kind: "maple" },
 { x: 31, z: 15, r: 9, kind: "maple" },
 { x: -30, z: -13, r: 9, kind: "maple" },
 { x: 14, z: -29, r: 11, kind: "birch" },
 { x: -12, z: -30, r: 8, kind: "birch" },
 { x: 2, z: 36, r: 11, kind: "poplar" },
 { x: 36, z: -14, r: 9, kind: "poplar" },
 { x: -37, z: -1, r: 8, kind: "poplar" },
];
const trees = allTrees.map((tree) => {
 const roll = tree.seed;
 const { x, z, y } = tree;
 const toWater = Math.min(toPolyline(x, z, RIVER), Math.abs(distance(x, z, POND.x, POND.z) - POND.r));
 const north = z < -8 || y > 3;
 const grove = COLOR_GROVES.find((one) => distance(x, z, one.x, one.z) < one.r);
 let kind;
 if (toWater < 5.5 && y < 1 && roll < 0.62) kind = "willow";
 else if (grove && roll < 0.82) kind = grove.kind;
 else if (north) kind = roll < 0.5 ? "pine" : "oak";
 else kind = roll < 0.1 ? "pine" : "oak";
 const size = (roll * 7919) % 1;
 return { ...tree, kind, model: modelOf(kind, roll), scale: 0.72 + size * 0.42 + (size > 0.8 ? (size - 0.8) * 1.5 : 0) };
});
const FOOTPRINTS = [
 ...PROJECT_CABINS.flatMap((c) => { const p = cabinParts(c); return p.solid ? [{ ...p.house, r: 3.3 }, ...p.solid.map((one) => ({ ...one, r: one.r + 0.7 }))] : [{ ...p.house, r: 3.1 }, { ...p.stand, r: 1.4 }]; }),
 ...LAB_TOTEMS.map((t) => ({ ...t, r: 0.8 })),
 { ...CV_KIOSK, r: 0.9 },
 { x: TREEHOUSE.x, z: TREEHOUSE.z - 1.6, r: 1.7 },
 { x: TREEHOUSE.x + 2.6, z: TREEHOUSE.z + 1.2, r: 1.6 },
 { x: OBSERVATORY.x, z: OBSERVATORY.z - 1.2, r: 4.6 },
 { x: CONTACT.post.x, z: CONTACT.post.z, r: 0.25 },
 { x: TROPHIES.x - 2.2, z: TROPHIES.z + 0.2, r: 2.6 },
 { x: TROPHIES.x + 2.2, z: TROPHIES.z + 0.2, r: 2.6 },
 { ...WIND_CHIME, r: 0.5 },
 { x: PITCH.x0 + 6.2, z: PITCH.z0 - 1.9, r: 1.5 },
 ...[...signPosts.slice(0, 10), ...postsOf(FORMER_SIGNS.slice(0, 1)), ...signPosts.slice(10), ...postsOf(FORMER_SIGNS.slice(1))].map((s) => ({ x: s.x, z: s.z, r: 0.3 })),
 ...LAB_TOTEMS.flatMap((t) => [-0.8, 0.8].map((dx) => ({ x: t.x + dx, z: t.z + 1.5, r: 0.8 }))),
 { x: TREEHOUSE.x, z: TREEHOUSE.z - 0.9, r: 3.0 },
 { x: TREEHOUSE.x - 3.9, z: TREEHOUSE.z - 0.2, r: 1.6 },
 { x: CONTACT.post.x, z: CONTACT.post.z, r: 0.9 },
];
const SOLID_CELL = 0.25;
const cellKey = (x, z) => Math.floor(x / SOLID_CELL) * 4096 + Math.floor(z / SOLID_CELL);
const solidCells = new Set();
for (const solid of SOLIDS) {
 const xs = solid.poly ? solid.poly.map((p) => p[0]) : [solid.x], zs = solid.poly ? solid.poly.map((p) => p[1]) : [solid.z];
 const reach = solid.r + 0.3;
 for (let x = Math.min(...xs) - reach; x <= Math.max(...xs) + reach; x += SOLID_CELL / 2) {
  for (let z = Math.min(...zs) - reach; z <= Math.max(...zs) + reach; z += SOLID_CELL / 2) {
   if (distanceTo(solid, x, z) < reach) solidCells.add(cellKey(x, z));
  }
 }
}
const built = (x, z) => solidCells.has(cellKey(x, z)) || FOOTPRINTS.some((f) => (f.x - x) ** 2 + (f.z - z) ** 2 < f.r * f.r);

const GRASS_AMOUNT = { meadow: 1, grass: 0.7, moss: 0.86, shade: 0.5, pathEdge: 0.42 };
const toRect = (x, z, rect) => Math.hypot(Math.max(rect.x0 - x, 0, x - rect.x1), Math.max(rect.z0 - z, 0, z - rect.z1));
function toBuilt(x, z) {
 let best = Math.min(toRect(x, z, COURT), toRect(x, z, PITCH), distance(x, z, PAD.x, PAD.z) - PAD.padRadius, distance(x, z, PLAZA.x, PLAZA.z) - PLAZA.r);
 for (const f of FOOTPRINTS) {
  const dx = f.x - x, dz = f.z - z;
  if (Math.abs(dx) > f.r + 4 || Math.abs(dz) > f.r + 4) continue;
  best = Math.min(best, Math.hypot(dx, dz) - f.r);
 }
 return best;
}
const inPondOrHouse = (x, z) => ((x - GARDEN.pond.x) / (GARDEN.pond.rx + 0.5)) ** 2 + ((z - GARDEN.pond.z) / (GARDEN.pond.rz + 0.5)) ** 2 < 1 || Math.hypot(x - GARDEN.teaHouse.x, z - GARDEN.teaHouse.z) < 2.9;
export function grassAmount(x, z, kind = surface(x, z)) {
 const base = GRASS_AMOUNT[kind] ?? 0;
 if (base === 0 || built(x, z)) return 0;
 const toHard = toBuilt(x, z);
 if (toHard < 0.75) return 0;
 if (inPondOrHouse(x, z) || distance(x, z, CV_KIOSK.x, CV_KIOSK.z) < CV_DESK.floor + 0.2) return 0;
 const verge = (0.5 + 0.5 * smooth(1.3, 4.6, pathDistance(x, z))) * (0.45 + 0.55 * smooth(0.75, 3.2, toHard));
 return base * (0.8 + meadow(x, z) * 0.4) * verge;
}
export const inShade = (x, z) => shadeSpots.some((spot) => (spot.x - x) ** 2 + (spot.z - z) ** 2 < spot.r2);

shadeSpots = trees.map((t) => ({ x: t.x, z: t.z, r2: (TREE_MODELS[t.model].spread * 0.7 * t.scale) ** 2 }));

const rocks = scatter(40, { margin: -0.4, spacing: 2.4, others: trees, accept: (x, z, y) => y > -0.2 && pathDistance(x, z) > 2.9 }).map((r) => ({ ...r, scale: 0.4 + r.seed * 0.85 }));
const cliffRocks = scatter(60, { margin: -100, spacing: 1.7, accept: (x, z) => { const e = plateauDistance(x, z); return e > 0.6 && e < 2.2 && distance(x, z, WATERFALL.x, WATERFALL.z) > 3 && toSegment(x, z, ...RAMP.from, ...RAMP.to).distance > 3; } }).map((r) => ({ ...r, scale: 0.6 + r.seed * 0.9 }));
const bushes = scatter(96, { margin: -0.5, spacing: 1.5, others: [...trees, ...rocks], accept: (x, z, y) => dryLand(x, z, y) && !built(x, z) && pathDistance(x, z) > 3.2 && forest(x, z) > 0.36 }).map((b) => ({ ...b, scale: 0.5 + b.seed * 0.5 }));
const lowRandom = createRandom(977);
const grouped = (centres, count, spread, accept, each = () => ({})) =>
 centres.flatMap((centre) => {
  const shared = each(centre);
  return Array.from({ length: count(centre) }, (_, i) => {
   const angle = lowRandom() * Math.PI * 2, reach = i === 0 ? 0 : (0.35 + 0.65 * Math.sqrt(lowRandom())) * spread;
   const x = centre.x + Math.cos(angle) * reach, z = centre.z + Math.sin(angle) * reach;
   return { x, y: groundHeight(x, z), z, seed: lowRandom(), turn: lowRandom() * Math.PI * 2, first: i === 0, ...shared };
  }).filter((p) => accept(p.x, p.z, p.y));
 });
const mushroomSite = (x, z, y) => dryLand(x, z, y) && ["shade", "moss"].includes(surface(x, z));
const mushrooms = grouped(scatter(17, { margin: -0.6, spacing: 3.2, accept: mushroomSite }), (c) => 3 + Math.floor(c.seed * 4), 0.55, mushroomSite);
const tufts = { seed: [] };
{
 const step = 1.25;
 for (let gx = -46; gx < 46; gx += step) {
  for (let gz = -46; gz < 46; gz += step) {
   const x = gx + (random() - 0.5) * step;
   const z = gz + (random() - 0.5) * step;
   const roll = random(), seed = random(), turn = random() * Math.PI * 2;
   if (roll > 0.55 || meadow(x, z) < 0.56 || Math.hypot(x, z) > shoreRadius(Math.atan2(z, x))) continue;
   if (surface(x, z) !== "meadow" || built(x, z)) continue;
   tufts.seed.push({ x, y: groundHeight(x, z), z, seed, turn });
  }
 }
}

const FLOWER_KINDS = ["daisy", "daisyPink", "tulipRed", "tulipYellow", "lavender", "bluebell"];
const flowersByKind = Object.fromEntries(FLOWER_KINDS.map((kind) => [kind, []]));
const patch = (centre, count, spread) =>
 Array.from({ length: count }, () => {
  const angle = random() * Math.PI * 2;
  const radius = Math.sqrt(random()) * spread;
  const x = centre.x + Math.cos(angle) * radius;
  const z = centre.z + Math.sin(angle) * radius;
  return { x, y: groundHeight(x, z), z, seed: random(), turn: random() * Math.PI * 2 };
 }).filter((p) => isGrassy(p.x, p.z) && !built(p.x, p.z));
for (const centre of scatter(64, { margin: -1.2, spacing: 3.4, accept: dryLand })) {
 const kind = FLOWER_KINDS[Math.floor(centre.seed * FLOWER_KINDS.length)];
 flowersByKind[kind].push(...patch(centre, 6 + Math.floor(centre.seed * 37) % 7, 1.5));
}
for (const path of PATHS) {
 for (let i = 0; i < path.length - 1; i++) {
  const [ax, az] = path[i];
  const [bx, bz] = path[i + 1];
  const length = distance(ax, az, bx, bz);
  for (let d = 1.5; d < length; d += 2.6 + random() * 2.4) {
   const side = random() < 0.5 ? -1 : 1;
   const offset = (1.55 + random() * 0.7) * side;
   const centre = { x: ax + ((bx - ax) * d) / length - ((bz - az) / length) * offset, z: az + ((bz - az) * d) / length + ((bx - ax) / length) * offset };
   flowersByKind[random() < 0.6 ? "daisy" : "daisyPink"].push(...patch(centre, 3, 0.5));
  }
 }
}

const clover = scatter(70, { margin: -1.4, spacing: 2.2, accept: (x, z, y) => dryLand(x, z, y) && !built(x, z) });
const fernSite = (x, z, y) => dryLand(x, z, y) && ["shade", "moss"].includes(surface(x, z)) && !built(x, z);
const ferns = grouped(scatter(46, { margin: -0.9, spacing: 2.4, accept: fernSite }), (c) => 3 + Math.floor(c.seed * 3), 0.85, fernSite);
const shrubSite = (x, z, y) => dryLand(x, z, y) && !built(x, z) && pathDistance(x, z) > 2.5 && isGrassy(x, z);
const shrubs = grouped(
 scatter(30, { margin: -0.3, spacing: 4.2, others: trees, accept: (x, z, y) => shrubSite(x, z, y) && pathDistance(x, z) < 11 }),
 (c) => 2 + Math.floor(c.seed * 3),
 1.15,
 shrubSite,
 (c) => ({ tone: Math.floor(c.seed * 997) % 5 }),
).map((s) => ({ ...s, scale: s.first ? 0.85 + s.seed * 0.35 : 0.45 + s.seed * 0.4 }));
const meadowTrees = [
 { x: -36.2, z: 12.8, kind: "cherry", scale: 0.98, seed: 0.37 },
 { x: -9.9, z: 6.0, kind: "oak", scale: 0.9, seed: 0.62 },
 { x: -21.3, z: 13.6, kind: "poplar", scale: 0.8, seed: 0.18 },
].map((t) => ({ ...t, y: groundHeight(t.x, t.z), turn: t.seed * 6.28, model: modelOf(t.kind, t.seed) }));
const meadowRocks = [
 { x: -30.4, z: 14.6, scale: 0.82, seed: 0.41 },
 { x: -17.2, z: 13.8, scale: 0.7, seed: 0.77 },
 { x: -24.0, z: 16.4, scale: 0.55, seed: 0.23 },
].map((r) => ({ ...r, y: groundHeight(r.x, r.z), turn: r.seed * 6.28 }));
for (const [x, z, kind, count] of [
 [-27.5, 10.7, "tulipRed", 10],
 [-21.7, 10.5, "daisy", 11],
 [-30.8, 13.5, "lavender", 10],
 [-18.6, 14.6, "tulipYellow", 9],
 [-25.3, 13.0, "bluebell", 9],
 [-16.4, 11.4, "daisyPink", 8],
 [-32.4, 7.6, "daisy", 8],
 [-22.6, 15.6, "daisyPink", 7],
]) {
 for (let i = 0; i < count; i++) {
  const angle = lowRandom() * Math.PI * 2, reach = Math.sqrt(lowRandom()) * 1.5;
  const px = x + Math.cos(angle) * reach, pz = z + Math.sin(angle) * reach;
  const flower = { x: px, y: groundHeight(px, pz), z: pz, seed: lowRandom(), turn: lowRandom() * Math.PI * 2 };
  if (isGrassy(px, pz) && !built(px, pz)) flowersByKind[kind].push(flower);
 }
}
const reeds = [];
for (let angle = 0; angle < Math.PI * 2; angle += 0.17) {
 const radius = POND.r - 0.25 + random() * 0.6;
 const x = POND.x + Math.cos(angle) * radius, z = POND.z + Math.sin(angle) * radius;
 const keep = random() < 0.6 && !(Math.sin(angle) > 0.35 && Math.abs(Math.cos(angle)) < 0.8) && distance(x, z, WATERFALL.x, WATERFALL.z) > 2.6;
 if (keep) reeds.push({ x, y: groundHeight(x, z), z, seed: random(), turn: random() * 6 });
}
for (let i = 0; i < RIVER.length - 1; i++) {
 const [ax, az] = RIVER[i];
 const [bx, bz] = RIVER[i + 1];
 const length = distance(ax, az, bx, bz);
 for (let d = 1; d < length; d += 1.3) {
  for (const side of [-1, 1]) {
   const offset = (1.75 + random() * 0.6) * side;
   const x = ax + ((bx - ax) * d) / length - ((bz - az) / length) * offset;
   const z = az + ((bz - az) * d) / length + ((bx - ax) / length) * offset;
   const y = groundHeight(x, z);
   const nearBridge = BRIDGES.some((bridge) => toSegment(x, z, ...bridge.from, ...bridge.to).distance < 3.2);
   if (random() < 0.42 && !nearBridge && y > WATER_LEVEL - 0.3 && y < WATER_LEVEL + 0.3 && Math.hypot(x, z) < 41) reeds.push({ x, y, z, seed: random(), turn: random() * 6 });
  }
 }
}
const shoreRocks = [];
for (let i = 0; i < 300 && shoreRocks.length < 30; i++) {
 const angle = random() * Math.PI * 2;
 const radius = shoreRadius(angle) - 3.4 + random() * 4;
 const x = Math.cos(angle) * radius, z = Math.sin(angle) * radius;
 const y = groundHeight(x, z);
 const seed = random();
 if (y < -0.3 && y > -1.5 && !shoreRocks.some((r) => distance(r.x, r.z, x, z) < 3.5)) shoreRocks.push({ x, y, z, seed, turn: random() * 6, scale: 0.5 + seed * 0.95 });
}
[[17.6, -6.6], [21.8, -1.6], [25.3, 5.6], [30.2, 10.2]].forEach(([x, z], i) => shoreRocks.push({ x, y: groundHeight(x, z), z, seed: 0.3 + i * 0.17, turn: i * 1.7, scale: 0.72 + (i % 2) * 0.2 }));
const waterEdge = (angle) => {
 let r = shoreRadius(angle) - 8;
 while (groundHeight(Math.cos(angle) * r, Math.sin(angle) * r) > WATER_LEVEL) r += 0.05;
 return r;
};
const onShore = (angle, inland) => {
 const r = waterEdge(angle) - inland;
 return { x: Math.cos(angle) * r, z: Math.sin(angle) * r };
};
const degrees = (d) => (d * Math.PI) / 180;
// La cámara mira siempre al norte: el secreto va en la orilla norte, para que se vea el mar al pasear por ella.
// El cofre queda al oeste, detrás de unas rocas y con el prado a la espalda, para que la cámara lo vea
const ROCKS_AT = degrees(-117.6);
const CHEST_AT = degrees(-121.5);
const chestSpot = onShore(CHEST_AT, 1.4);
const hideout = [[0.4, 0.6, 1.2], [-0.5, 1.8, 1.05]].map(([d, inland, scale], i) => ({ ...onShore(ROCKS_AT + degrees(d), inland), seed: 0.21 + i * 0.23, turn: 1.1 + i * 2.1, scale }));
for (const rock of hideout) shoreRocks.push({ ...rock, y: groundHeight(rock.x, rock.z) });
const stranded = [[-108, 1.3, 0.4], [-91, 1.0, 2.6], [-74, 1.4, 4.4]].map(([d, inland, turn]) => ({ ...onShore(degrees(d), inland), turn, scale: 1 }));
const keepClear = (spot) => !shoreRocks.some((rock) => distance(rock.x, rock.z, spot.x, spot.z) < 1.1 * rock.scale + 0.4) && !stranded.some((star) => distance(star.x, star.z, spot.x, spot.z) < 2.5);
const shoreDecor = [[-118, 0.9, "estrella-1"], [-111, 1.6, "concha-1"], [-104, 0.4, "concha-2"], [-97, 2.0, "estrella-2"], [-89, 1.2, "concha-1"], [-81, 0.6, "estrella-1"], [-75, 1.5, "concha-2"], [-140, 1.1, "estrella-2"], [100, 1.5, "concha-1"], [40, 0.8, "estrella-1"], [160, 1.7, "concha-2"], [-160, 1.2, "estrella-2"]]
 .map(([d, inland, model], i) => ({ ...onShore(degrees(d), inland), model, turn: i * 1.7, scale: (model.startsWith("estrella") ? 0.34 : 0.3) + ((i * 7) % 5) * 0.04 }))
 .filter(keepClear);
export const SEA = {
 out: false,
 chest: { ...chestSpot, turn: -CHEST_AT, size: 1.1 },
 stars: stranded,
 decor: shoreDecor,
 lighthouse: { x: Math.cos(degrees(-103)) * 59, z: Math.sin(degrees(-103)) * 59, size: 7.5, turn: 0.6 },
 boat: { radius: 72, lap: 900, size: 4.2 },
};
export const chestCollider = { x: chestSpot.x, z: chestSpot.z, r: 0.5, active: false };
const pebbles = scatter(260, { margin: -100, spacing: 0.5, accept: (x, z) => ["sand", "wetsand", "bank", "pathEdge"].includes(surface(x, z)) }).map((p) => ({ ...p, scale: 0.07 + p.seed * 0.12 }));

const lilies = Array.from({ length: 9 }, () => {
 const angle = random() * Math.PI * 2;
 const radius = 0.8 + random() * (POND.r - 2.6);
 return { x: POND.x + Math.cos(angle) * radius, z: POND.z + Math.sin(angle) * radius, seed: random(), turn: random() * 6 };
}).filter((lily) => distance(lily.x, lily.z, WATERFALL.x, WATERFALL.z + 2.4) > 1.8);

const LANTERN_SPOTS = [
 [1.9, 10.2],
 [1.9, 16.6],
 [-10.2, 1.9],
 [-17.2, -1.9],
 [11.5, -2.1],
 [18.0, 1.6],
 [-8.4, -5.4],
 [-16.2, -12.6],
 [-5.4, -21.9],
 [6.2, -21.8],
 [-9.4, 11.4],
 [-18.6, 15.4],
 [-26.4, 4.6],
 [-11.36, -16.1],
 [-9.01, -19.05],
];
const lanterns = LANTERN_SPOTS.map(([x, z]) => {
 let best = { distance: Infinity, x, z };
 for (const path of TRAILS) {
  for (let i = 0; i < path.length - 1; i++) {
   const hit = toSegment(x, z, ...path[i], ...path[i + 1]);
   const t = Math.min(1, Math.max(0, hit.t));
   if (hit.distance < best.distance) best = { distance: hit.distance, x: path[i][0] + (path[i + 1][0] - path[i][0]) * t, z: path[i][1] + (path[i + 1][1] - path[i][1]) * t };
  }
 }
 return { x, y: groundHeight(x, z), z, turn: Math.atan2(best.z - z, -(best.x - x)) };
});

for (const rock of shoreRocks) rock.y = Math.max(rock.y, WATER_LEVEL - 0.28 * rock.scale);

function support(x, z, reach) {
 let low = Infinity, high = -Infinity;
 for (const [dx, dz] of [[0, 0], [-1, -1], [1, -1], [-1, 1], [1, 1], [-1, 0], [1, 0], [0, -1], [0, 1]]) {
  const h = groundHeight(x + dx * reach, z + dz * reach);
  low = Math.min(low, h);
  high = Math.max(high, h);
 }
 return { low, high, middle: groundHeight(x, z) };
}
export function settle(x, z, reach, { relief = 0.3, embed = 0.02, slide = 0, centre = false } = {}) {
 let px = x, pz = z;
 for (let moved = 0; moved <= slide + 1e-6; moved += 0.25) {
  const { low, high, middle } = support(px, pz, reach);
  if (centre ? middle - low <= relief : high - low <= relief) return { x: px, z: pz, y: (centre ? middle : low) - embed };
  const e = 0.3;
  const gx = groundHeight(px + e, pz) - groundHeight(px - e, pz), gz = groundHeight(px, pz + e) - groundHeight(px, pz - e);
  const steep = Math.hypot(gx, gz) || 1;
  px -= (gx / steep) * 0.25;
  pz -= (gz / steep) * 0.25;
 }
 return null;
}
const seat = (list, reach, relief, { keep = false, sink = 0, ...options } = {}) =>
 list.flatMap((item) => {
  const spot = settle(item.x, item.z, reach(item), { relief: relief(item), ...options });
  if (spot) return [{ ...item, ...spot }];
  if (keep) return [item];
  const { low, middle } = support(item.x, item.z, reach(item));
  return sink && middle - low <= sink ? [{ ...item, y: low - (options.embed ?? 0.02) }] : [];
 });
const plantFoot = (size, relief = size * 0.5) => [() => size, () => relief];

// La rampa y el acantilado se juntan en cuña al pie de la meseta: se rellena de roca para que no sea una ratonera.
// Van solas: las piedras que acompañan a cada roca caían en mitad de la rampa
const WEDGE_ROCKS = [
 [-7.4, -18.75, 1.5, 0.31],
 [-6.2, -18.7, 1.05, 0.77],
 [-8.5, -17.9, 1.15, 0.52],
 [-7.3, -17.7, 0.7, 0.12],
].map(([x, z, scale, seed]) => ({ x, y: groundHeight(x, z) - 0.05, z, seed, turn: seed * 6.28, scale, alone: true }));

const seated = {
 rocks: seat([...rocks, ...meadowRocks], (r) => Math.min(0.5 * r.scale, 0.45), (r) => 0.5 * r.scale, { slide: 2, centre: true, embed: 0 }),
 cliffRocks: [...seat(cliffRocks, (r) => Math.min(0.6 * r.scale, 0.45), (r) => 0.9 * r.scale, { slide: 3, centre: true, embed: 0 }), ...WEDGE_ROCKS],
 shoreRocks: seat(shoreRocks, (r) => Math.min(0.5 * r.scale, 0.45), (r) => 0.68 * r.scale, { centre: true, embed: 0, keep: true }),
 pebbles: seat(pebbles, (p) => p.scale * 0.8, () => 0.09, { embed: 0, sink: 0.04 }),
 bushes: seat(bushes, (b) => 0.4 * b.scale, () => 0.2, { sink: 0.2 }),
 ferns: seat(ferns, ...plantFoot(0.42), { sink: 0.18 }),
 shrubs: seat(shrubs, (s) => 0.4 * s.scale, () => 0.2, { sink: 0.2 }),
 mushrooms: seat(mushrooms, ...plantFoot(0.16), { sink: 0.06 }),
 clover: seat(clover, ...plantFoot(0.55, 0.08), { sink: 0.05 }),
 reeds: seat(reeds, ...plantFoot(0.22, 0.35), { sink: 0.25 }),
 tufts: { seed: seat(tufts.seed, ...plantFoot(0.3, 0.1), { sink: 0.1 }) },
 flowersByKind: Object.fromEntries(Object.entries(flowersByKind).map(([kind, list]) => [kind, seat(list, ...plantFoot(0.18), { sink: 0.1 })])),
};
const peek = (list) => list.map((rock) => (groundHeight(rock.x, rock.z) < WATER_LEVEL ? { ...rock, y: Math.max(rock.y, WATER_LEVEL - 0.28 * rock.scale) } : rock));
// Se quita después de sembrar: tocar el claro del reparto movería todo lo que se siembra detrás
for (const key of ["rocks", "bushes", "shrubs", "ferns"]) seated[key] = seated[key].filter((one) => distance(one.x, one.z, CV_KIOSK.x, CV_KIOSK.z + 0.6) > CV_DESK.floor + 1.5);
// La bajada del trineo queda libre todo el año, y sin copas encima que tapen la salida
const offSled = (reach) => (one) => toPolyline(one.x, one.z, SLED_ROUTE) > reach;
for (const key of ["rocks", "shoreRocks", "bushes", "shrubs", "ferns", "mushrooms"]) seated[key] = seated[key].filter(offSled(2.5));
for (const key of ["rocks", "cliffRocks", "shoreRocks"]) seated[key] = peek(seated[key]);
const gardenTrees = GARDEN.cherries.map(([x, z, scale], i) => ({ x, y: groundHeight(x, z), z, scale, kind: "cherry", seed: 0.13 + i * 0.19, turn: i * 1.9, model: modelOf("cherry", 0.13 + i * 0.19) }));
const gardenSpots = [
 { x: GARDEN.teaHouse.x, z: GARDEN.teaHouse.z, r: 3.3 },
 { x: GARDEN.torii.x, z: GARDEN.torii.z, r: 1.9 },
 { x: GARDEN.bench.x, z: GARDEN.bench.z, r: 1.1 },
 ...GARDEN.lamps.map(([x, z]) => ({ x, z, r: 0.6 })),
];
const inPond = (x, z, margin = 0) => ((x - GARDEN.pond.x) / (GARDEN.pond.rx + margin)) ** 2 + ((z - GARDEN.pond.z) / (GARDEN.pond.rz + margin)) ** 2 < 1;
const inGarden = (x, z) => inPond(x, z, 0.9) || gardenSpots.some((spot) => (spot.x - x) ** 2 + (spot.z - z) ** 2 < spot.r * spot.r) || toSegment(x, z, ...GARDEN.bridge.from, ...GARDEN.bridge.to).distance < 1.2;
{
 const clear = (list) => list.filter((item) => !inGarden(item.x, item.z));
 for (const key of ["rocks", "pebbles", "bushes", "shrubs", "ferns", "mushrooms", "clover"]) seated[key] = clear(seated[key]);
 seated.tufts.seed = clear(seated.tufts.seed);
 for (const kind of Object.keys(seated.flowersByKind)) seated.flowersByKind[kind] = clear(seated.flowersByKind[kind]);
}
// Un tope sin nada encima es una pared de aire: el que no queda debajo de una roca lleva una mata que se ve.
// Las matas no chocan, así que no cambian por dónde se pasa ni mueven los topes
{
 const boulders = [...seated.rocks.map((r) => ({ ...r, reach: 0.62 * r.scale })), ...seated.cliffRocks.map((r) => ({ ...r, reach: 0.84 * r.scale }))];
 const bare = PLUGS.filter((plug) => !boulders.some((rock) => distance(rock.x, rock.z, plug.x, plug.z) < rock.reach));
 const clumps = [];
 for (const plug of bare) {
  const near = clumps.find((one) => distance(one.x, one.z, plug.x, plug.z) < 0.75);
  if (near) near.reach = Math.max(near.reach, distance(near.x, near.z, plug.x, plug.z) + plug.r);
  else clumps.push({ x: plug.x, z: plug.z, reach: plug.r });
 }
 // Al borde de un cortado la mata quedaría con medio pie en el aire: se corre lo justo hacia donde el suelo es llano
 const relief = (x, z, reach) => {
  const around = Array.from({ length: 8 }, (_, i) => groundHeight(x + Math.cos(i * 0.785) * reach, z + Math.sin(i * 0.785) * reach));
  return Math.max(...around) - Math.min(...around);
 };
 const level = (one, reach) => {
  for (const away of [0, 0.25, 0.5, 0.75, 1]) {
   for (let i = 0; i < (away ? 8 : 1); i++) {
    const x = one.x + Math.cos(i * 0.785) * away, z = one.z + Math.sin(i * 0.785) * away;
    if (relief(x, z, reach) < 0.1) return { x, z };
   }
  }
  return one;
 };
 seated.bushes.push(
  ...clumps.map((one, i) => {
   const scale = Math.min(1.05, 0.62 + one.reach * 0.7);
   const { x, z } = level(one, 0.8 * scale);
   // En la playa no hay llano cerca: ahí se asienta en la parte baja de la pendiente
   const low = Math.min(groundHeight(x, z), ...Array.from({ length: 8 }, (_, k) => groundHeight(x + Math.cos(k * 0.785) * 0.4 * scale, z + Math.sin(k * 0.785) * 0.4 * scale)));
   return { x, y: Math.max(low, groundHeight(x, z) - 0.3) - 0.02, z, seed: (0.137 + i * 0.618) % 1, turn: i * 2.4, scale };
  }),
 );
}
const gardenView = (t) => t.x > 14 && t.x < 24 && t.z > 18.5 && t.z < 29.5;
export const SCATTER = { trees: [...trees.filter((t) => !gardenView(t)), ...meadowTrees, ...gardenTrees].filter(offSled(3.4)), ...seated, flowers: Object.values(seated.flowersByKind).flat(), lilies, lanterns };

// Flores sueltas para la primavera, fuera de las matas
export const looseFlowers = (count) =>
 scatter(count, { margin: -1, spacing: 1.7, accept: (x, z, y) => dryLand(x, z, y) && isGrassy(x, z) && !built(x, z) && !inGarden(x, z) && ![COURT, PITCH].some((rect) => x > rect.x0 - 1 && x < rect.x1 + 1 && z > rect.z0 - 1 && z < rect.z1 + 1) });

let fringes = null;
function fringeAt(x, z, contact = false) {
 if (!fringes) {
  fringes = new Map();
  const add = (list, radius, reach) => {
   for (const item of list) {
    const one = { x: item.x, z: item.z, r: radius(item), reach, solid };
    const key = Math.floor(item.x / 4) * 1000 + Math.floor(item.z / 4);
    if (!fringes.has(key)) fringes.set(key, []);
    fringes.get(key).push(one);
   }
  };
  let solid = false;
  add([...trees.filter((t) => !gardenView(t)), ...meadowTrees, ...gardenTrees], (t) => 0.35 * t.scale, 1.9);
  solid = true;
  add(seated.rocks, (r) => 0.8 * r.scale, 1.3);
  add(seated.cliffRocks, (r) => 0.8 * 1.35 * r.scale, 1.3);
  solid = false;
  add(lanterns, () => 0.1, 0.9);
  add(signPosts, () => 0.2, 1.1);
 }
 let best = 0;
 const cx = Math.floor(x / 4), cz = Math.floor(z / 4);
 for (let dx = -1; dx <= 1; dx++) {
  for (let dz = -1; dz <= 1; dz++) {
   const cell = fringes.get((cx + dx) * 1000 + cz + dz);
   if (!cell) continue;
   for (const one of cell) {
    const away = Math.hypot(one.x - x, one.z - z);
    if (contact) {
     if (one.reach > 1) best = Math.max(best, 1 - smooth(one.solid ? one.r * 0.8 : 0.1, one.solid ? one.r + 0.8 : one.r + 1.7, away));
     continue;
    }
    if (one.solid && away < one.r) return -1;
    best = Math.max(best, 1 - smooth(one.r, one.r + one.reach, away));
   }
  }
 }
 return contact ? -best : best;
}
export function contactShade(x, z) {
 let shade = Math.abs(Math.min(0, fringeAt(x, z, true)));
 for (const f of FOOTPRINTS) {
  const dx = f.x - x, dz = f.z - z;
  if (Math.abs(dx) > f.r + 1.6 || Math.abs(dz) > f.r + 1.6) continue;
  shade = Math.max(shade, 1 - smooth(-0.2, 1.5, Math.hypot(dx, dz) - f.r));
 }
 return shade;
}
export function grassDensity(x, z, kind = surface(x, z)) {
 if (!(GRASS_AMOUNT[kind] > 0)) return 0;
 if (kind === "pathEdge") return 0.75 * smooth(0.3, 0.62, noise2(x * 1.1 + 4, z * 1.1 - 9));
 const fringe = fringeAt(x, z);
 if (fringe < 0) return 0;
 if (kind === "moss") return 1;
 const fromCentre = Math.hypot(x, z);
 const edge = Math.max(
  1 - smooth(2.3, 4.3, pathDistance(x, z)),
  1 - smooth(0.9, 2.8, toBuilt(x, z)),
  1 - smooth(0.6, 3.2, shoreRadius(Math.atan2(z, x)) - 5.5 - fromCentre),
  fringe,
 );
 const spread = noise2(x * 0.13 + 5.2, z * 0.13 - 3.4) * 0.65 + noise2(x * 0.37 - 8, z * 0.37 + 2) * 0.35;
 const open = 0.12 + (kind === "meadow" ? 0.78 : 0.6) * smooth(0.4, 0.58, spread);
 return Math.max(edge * 0.95 + 0.05, open);
}

// La peana de piedra de las farolas mide 0,27 de radio: con el poste solo, la cola de Woody se metería en ella
const LANTERN_BASE = 0.27;
const shipCollider = { x: PAD.x, z: PAD.z, r: 2.3, active: true };
export const blockerCollider = { x: BASKET.hoop.x - 2.17, z: BASKET.hoop.z, r: 0.36 };
export const markerCollider = { x: BASKET.hoop.x - 5.02, z: BASKET.hoop.z + 2.6, r: 0.36 };
fenceRamp();
const colliders = [
 ...SOLIDS,
 // Paredes verticales, postes y tableros que el horneado por rayos no ve; los escribe tests/e2e/collisions.mjs hornear
 ...UPRIGHTS.map((one) => ({ ...one, upright: true })),
 ...NOOKS.map((one) => ({ ...one, upright: true })),
 // Topes sin malla en rincones entre rocas y pared donde se entraba y no se salía; los escribe tests/bolsillos.mjs --tapar
 ...PLUGS.map((one) => ({ ...one, plug: true })),
 ...RAMP_RAILS.map((run) => ({ x: run[0].x, z: run[0].z, bx: run.at(-1).x, bz: run.at(-1).z, r: 0.12 })),
 ...lanterns.map((l) => ({ x: l.x, z: l.z, r: LANTERN_BASE })),
 ...SIGNPOSTS.map((s, i) => ({ x: signPosts[i * 2].x, z: signPosts[i * 2].z, bx: signPosts[i * 2 + 1].x, bz: signPosts[i * 2 + 1].z, r: 0.16 })),
 { x: PLAZA.x + PLAZA.r + 0.9, z: 2.2, r: LANTERN_BASE },
 { x: PLAZA.x - PLAZA.r - 0.2, z: 1.7, r: LANTERN_BASE },
 { x: WATERFALL.x - 1.5, z: WATERFALL.z + 1.75, bx: WATERFALL.x + 1.5, bz: WATERFALL.z + 1.75, r: 0.55 },
 ...(() => {
  const f = COURT_FENCE, from = f.gate.x - f.gate.width / 2, to = f.gate.x + f.gate.width / 2;
  return [[f.x0, f.z0, from, f.z0], [to, f.z0, f.x1, f.z0], [f.x1, f.z0, f.x1, f.z1], [f.x1, f.z1, f.x0, f.z1], [f.x0, f.z1, f.x0, f.z0]].map(([x, z, bx, bz]) => ({ x, z, bx, bz, r: 0.1 }));
 })(),
 { x: OBSERVATORY.x - 4.4, z: OBSERVATORY.z + 1.0, r: 0.8 },
 ...[[-2.6, -0.8], [0.8, 2.6]].map(([from, to]) => {
  const { at } = cabinParts(PROJECT_CABINS[1]);
  const a = at(from, 2.2), b = at(to, 2.2);
  return { x: a.x, z: a.z, bx: b.x, bz: b.z, r: 0.22 };
 }),
 { x: BASKET.hoop.x + 0.38, z: BASKET.hoop.z, r: 0.17 },
 blockerCollider,
 markerCollider,
 scoreboardCollider,
 chestCollider,
 { x: TRIPLES_SIGN.x - 0.8, z: TRIPLES_SIGN.z, bx: TRIPLES_SIGN.x + 0.8, bz: TRIPLES_SIGN.z, r: 0.16 },
 { x: TRIPLES_BOARD.x - 1.2, z: TRIPLES_BOARD.z, bx: TRIPLES_BOARD.x + 1.2, bz: TRIPLES_BOARD.z, r: 0.16 },
 ...FOOTBALL_SOLIDS.filter((one) => one.r < 0.2),
 ...BRIDGES.flatMap((bridge) => {
  const [ax, az] = bridge.from;
  const [bx, bz] = bridge.to;
  const length = distance(ax, az, bx, bz);
  const nx = (-(bz - az) / length) * (bridge.width / 2 + 0.2);
  const nz = ((bx - ax) / length) * (bridge.width / 2 + 0.2);
  return [-1, 1].map((side) => ({ x: ax + nx * side, z: az + nz * side, bx: bx + nx * side, bz: bz + nz * side, r: 0.12 }));
 }),
 shipCollider,
];

export const DANDELIONS = [
 { x: 13.6, z: 9.4 },
 { x: 14.8, z: 10.5 },
 { x: 14.6, z: 8.7 },
 { x: 15.8, z: 9.6 },
 { x: -23.6, z: -14.4 },
 { x: -22.5, z: -15.2 },
 { x: -24.4, z: -15.7 },
];

const PROPS = [
 { type: "crate", x: -8.5, z: 12.5 },
 { type: "crate", x: -7.2, z: 13.4 },
 { type: "crate", x: -8.1, z: 14.3 },
 { type: "crate", x: 12.9, z: 11.2 },
 { type: "crate", x: -22, z: -13.5 },
];

const FOOTING = { plaza: "stone", rock: "stone", bed: "stone", stone: "stone", path: "path", pathEdge: "path", sand: "sand", wetsand: "sand", bank: "sand" };
function footing(x, z) {
 if (bridgeHeight(x, z) !== null) return "wood";
 if (inRect(x, z, COURT, 0) || distance(x, z, PAD.x, PAD.z) < PAD.padRadius) return "stone";
 return FOOTING[surface(x, z)] ?? "grass";
}
function waterNear(x, z) {
 const fall = 1 / (1 + (distance(x, z, WATERFALL.x, WATERFALL.z + 1.5) / 7) ** 2);
 const river = 0.45 / (1 + (toPolyline(x, z, RIVER) / 4) ** 2);
 const sea = 0.5 * smooth(-9, -1, Math.hypot(x, z) - shoreRadius(Math.atan2(z, x)));
 return Math.min(1, Math.max(fall, river, sea));
}

function nearestOn(x, z, points) {
 let best = { d: Infinity, x: 0, z: 0 };
 for (let i = 0; i < points.length - 1; i++) {
  const [ax, az] = points[i], [bx, bz] = points[i + 1];
  const { distance: d, t } = toSegment(x, z, ax, az, bx, bz);
  if (d < best.d) best = { d, x: ax + (bx - ax) * t, z: az + (bz - az) * t };
 }
 return best;
}
function soundSources(x, z) {
 const fall = { x: WATERFALL.x, z: WATERFALL.z + 1.2 };
 const river = nearestOn(x, z, RIVER), stream = nearestOn(x, z, STREAM);
 const brook = river.d < stream.d ? river : stream;
 const angle = Math.atan2(z, x), shore = shoreRadius(angle), r = Math.hypot(x, z);
 return {
  cascada: { d: distance(x, z, fall.x, fall.z), dx: fall.x - x, dz: fall.z - z, reach: 6.5, far: 34 },
  arroyo: { d: brook.d, dx: brook.x - x, dz: brook.z - z, reach: 3.2, far: 15, gain: smooth(2, 7, distance(brook.x, brook.z, POND.x, POND.z) - POND.r + 3) },
  mar: { d: Math.max(0, shore - 1.5 - r), dx: Math.cos(angle) * shore - x, dz: Math.sin(angle) * shore - z, reach: 5.5, far: 24 },
 };
}

export const living = {
 id: "living",
 name: "The Living World",
 planet: true,
 spawn: SPAWN,
 waterLevel: WATER_LEVEL,
 height,
 ground: groundHeight,
 blocked,
 waterSurface,
 overhead,
 surface: footing,
 waterNear,
 soundSources,
 areas: [
  { id: "proyectos", x: -24, z: -1, r: 9 },
  { id: "contacto", x: CONTACT.x, z: CONTACT.z + 1, r: 6 },
  { id: "casa-arbol", x: TREEHOUSE.x + 1.5, z: TREEHOUSE.z + 3, r: 5.5 },
  { id: "observatorio", x: OBSERVATORY.x, z: OBSERVATORY.z + 2.5, r: 5 },
  { id: "cascada", x: POND.x, z: POND.z + 1, r: 7 },
  { id: "deportes", x: (COURT.x0 + COURT.x1) / 2, z: (COURT.z0 + COURT.z1) / 2, r: 7 },
 ],
 zones: [
  { id: "proyectos", x: PLAZA.x, z: PLAZA.z, r: 8 },
  { id: "casa-arbol", x: TREEHOUSE.x + 1.5, z: TREEHOUSE.z + 3, r: 5.5 },
  { id: "contacto", x: CONTACT.x, z: CONTACT.z + 1, r: 6 },
  { id: "cv", x: CV_KIOSK.x, z: CV_KIOSK.z + 0.8, r: 2.8 },
  { id: "observatorio", x: OBSERVATORY.x, z: OBSERVATORY.z + 2.5, r: 5 },
  { id: "pistas", x: (COURT.x0 + COURT.x1) / 2, z: (COURT.z0 + COURT.z1) / 2, r: 8 },
  { id: "pistas", x: (PITCH.x0 + PITCH.x1) / 2, z: (PITCH.z0 + PITCH.z1) / 2, r: 9 },
  { id: "nave", x: PAD.x, z: PAD.z, r: PAD.padRadius + 1.4 },
 ],
 colliders,
 ship: PAD,
 shipCollider,
 props: PROPS,
 guide: {
  nodes: {
   cohete: [0, 6.6],
   "cruce-oeste": [-5.2, 0.3],
   proyectos: [-20, 0.2],
   "senda-norte-a": [-4.4, -4.3],
   "senda-norte-b": [-10.5, -9.5],
   "senda-sur-a": [-4.4, 4.5],
   "senda-sur-b": [-12, 11],
   "cruce-este": [5.4, 1],
   puenteO: [19.3, -0.4],
   puenteE: [26.9, 0.9],
   contacto: [33.5, 1.8],
   logros: [30.4, -3.4],
   cv: [6.2, 8.2],
   "pie-rampa": [-14.5, -14],
   "alto-rampa": [-7.6, -22.5],
   "senda-meseta-a": [-3, -25],
   "casa-arbol": [1.5, -24.4],
   "senda-meseta-b": [10, -23.2],
   observatorio: [19, -22.6],
   deportes: [0, 18.5],
   futbol: [-17, 16.5],
  },
  links: [
   ["cohete", "cruce-oeste"],
   ["cohete", "cruce-este"],
   ["cohete", "cv"],
   ["cohete", "deportes"],
   ["cruce-oeste", "proyectos"],
   ["cruce-oeste", "senda-norte-a"],
   ["senda-norte-a", "senda-norte-b"],
   ["senda-norte-b", "pie-rampa"],
   ["cruce-oeste", "senda-sur-a"],
   ["senda-sur-a", "senda-sur-b"],
   ["senda-sur-b", "futbol"],
   ["cruce-este", "puenteO"],
   ["puenteO", "puenteE"],
   ["puenteE", "contacto"],
   ["contacto", "logros"],
   ["pie-rampa", "alto-rampa"],
   ["alto-rampa", "senda-meseta-a"],
   ["senda-meseta-a", "casa-arbol"],
   ["casa-arbol", "senda-meseta-b"],
   ["senda-meseta-b", "observatorio"],
  ],
  places: [{ id: "proyectos" }, { id: "cohete" }, { id: "contacto" }, { id: "cv" }, { id: "logros" }],
 },
 themes: {
  day: {
   hemiSky: "#dfeaff",
   hemiGround: "#86a86a",
   hemiPower: 1.1,
   sun: "#ffdfae",
   sunPower: 2.9,
   fog: "#d3e9ea",
   fogDensity: 0.0074,
   background: "#d3e9ea",
   skyTop: "#5fa8e6",
   skyHorizon: "#dcefe8",
   waterShallow: "#48dfcb",
   waterDeep: "#0f8fb8",
   glow: 0,
   bloom: 0.3,
   shadow: 0.88,
  },
  dusk: {
   hemiSky: "#ffc4a6",
   hemiGround: "#6f4a86",
   hemiPower: 1.0,
   sun: "#ffa24e",
   sunPower: 3.0,
   fog: "#f2a07c",
   fogDensity: 0.0088,
   background: "#f2a07c",
   skyTop: "#6b4fa8",
   skyHorizon: "#ffa66a",
   waterShallow: "#7fcdc6",
   waterDeep: "#3a6fae",
   glow: 0.42,
   bloom: 0.6,
   shadow: 0.84,
  },
  night: {
   hemiSky: "#4a66d8",
   hemiGround: "#152a52",
   hemiPower: 1.2,
   sun: "#a9c2ff",
   sunPower: 1.55,
   fog: "#0f2350",
   fogDensity: 0.0125,
   background: "#0f2350",
   skyTop: "#050b24",
   skyHorizon: "#1b3a7a",
   waterShallow: "#27466c",
   waterDeep: "#0b1836",
   glow: 1,
   bloom: 0.95,
   shadow: 0.7,
  },
 },
};

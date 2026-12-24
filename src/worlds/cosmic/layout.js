import { season } from "../../game/season.js";
import { race } from "./circuit/state.js";
import { ARCHES, FENCES, FLOODLIGHTS, PIT, RAIL, RAILS, TUNNEL, TYRE_STACKS, TYRE_WALLS, across, boundary, fieldEdge, fieldHeight, sampleAt } from "./circuit/track.js";
import { TAU, createRandom, noiseAt, onSphere, smooth } from "./globe.js";
import { NOOKS, PLUGS } from "./plugs.js";

export const LIQUID_LEVEL = -0.3;
export const GRAVITY = 0.4;

function noise2(x, z) {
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

export const CENTRE = { x: 0, z: -14 };
const reach = (angle) => 30 + 2.4 * Math.sin(3 * angle + 0.7) + 1.6 * Math.sin(5 * angle + 2);
function islandEdge(x, z) {
 const dx = x - CENTRE.x, dz = z - CENTRE.z;
 return reach(Math.atan2(dz, dx)) - Math.hypot(dx, dz);
}
// Lo que se pisa es la isla más la explanada del circuito
export const edge = (x, z) => Math.max(islandEdge(x, z), fieldEdge(x, z));

export const COLORS = { nave: "#ff9a3c" };
const facing = (from, to) => Math.atan2(to.x - from.x, to.z - from.z);
// Un punto a «ahead» metros delante y «side» a la derecha de algo que mira hacia «turn»
export const ahead = (at, turn, front, side = 0) => ({ x: at.x + Math.sin(turn) * front + Math.cos(turn) * side, z: at.z + Math.cos(turn) * front - Math.sin(turn) * side });

// El cohete queda abajo a la derecha según se llega y se baja por su lado oeste: así no tapa la vista
export const PAD = { x: 10.2, z: 8.4, padRadius: 4.6, color: "#e6dff0", exit: { x: 4.2, z: 7.8 } };
export const SPAWN = { x: 4.2, z: 7.8 };
export const PLAZA = { x: 0, z: -6, r: 5.2 };
export const VISITOR = { x: 0, z: -6.4, solid: 0.75 };

export const CORE = { x: 0, z: -24, r: 3.4, solid: 3.5, ball: 3.3 };
const MACHINE_SPOTS = { dosia: [-8.2, -20.6], epidos: [-5.4, -30.8], chuchometro: [5.4, -30.8], viajes: [8.2, -20.6] };
export const MACHINE_KINDS = {
 dosia: { foot: 1.9 },
 epidos: { model: "yunque", size: 2.6, foot: 1.9 },
 chuchometro: { model: "caseta", size: 3.2, foot: 2.0 },
 viajes: { foot: 1.9 },
};
export const MACHINE_LAMP = [-1.9, 1.05, 1.3];
// Cada máquina mira al núcleo, pero su rótulo va en el borde que da a la plaza, que es desde donde se llega
export const MACHINES = Object.fromEntries(
 Object.entries(MACHINE_SPOTS).map(([id, [x, z]]) => {
  const turn = facing({ x, z }, CORE);
  return [id, { id, x, z, turn, use: ahead({ x, z }, turn, 3.1), sign: facing({ x, z }, PLAZA) }];
 }),
);
export const ANTENNA = { x: 0, z: -37.5, solid: 3.0, hill: 2.6 };
export const TERMINALS = [
 { id: "LinkedIn", color: "#62f6e6" },
 { id: "GitHub", color: "#ff4fb0" },
 { id: "Email", color: "#d8ff5c" },
].map((one, i) => {
 const angle = ((i - 1) * 42 * Math.PI) / 180;
 const x = ANTENNA.x + Math.sin(angle) * 4.6, z = ANTENNA.z + Math.cos(angle) * 4.6;
 return { ...one, x, z, turn: angle, use: { x: x + Math.sin(angle) * 1.4, z: z + Math.cos(angle) * 1.4 } };
});

export const SCREEN = (() => {
 const at = { x: -23, z: -15.5 };
 return { ...at, turn: facing(at, { x: -6, z: -1 }), width: 11, height: 6.2, lift: 2.8 };
})();
// Dos filas al tresbolillo, cada coche con el morro hacia el centro de la pantalla; más atrás, la segunda fila pisaría el géiser del autocine
const CAR_SPOTS = [[9.6, -3.7], [9.6, 0], [9.6, 3.7], [13, -1.9], [13, 1.9]];
export const CARS = CAR_SPOTS.map(([front, side], i) => {
 const spot = ahead(SCREEN, SCREEN.turn, front, side);
 const turn = facing(spot, SCREEN);
 return { i, ...spot, turn, speaker: ahead(spot, turn, 0.2, -1.75), use: ahead(spot, turn, -0.4, 1.7) };
});
// La caseta del proyector es la taquilla: las ventanillas miran a la plaza y el proyector asoma por detrás, hacia la pantalla
export const BOOTH = (() => {
 const at = ahead(SCREEN, SCREEN.turn, 17.8);
 return { ...at, turn: SCREEN.turn + Math.PI, width: 3.0, depth: 2.8, size: 3.0 };
})();
// El cordón de la cola, a los dos lados del camino que llega a las ventanillas
export const QUEUE = [-1, 1].map((side) => ({ ...ahead(BOOTH, BOOTH.turn, -(BOOTH.depth / 2 + 1.15), side * 1.15), turn: BOOTH.turn + Math.PI / 2, length: 1.5 }));
export const POPCORN = ahead(BOOTH, BOOTH.turn, 0.9, 2.4);
// Noche de estreno: la alfombra va del cohete a las ventanillas de la taquilla del autocine
const CARPET_END = ahead(BOOTH, BOOTH.turn, -2.6);
export const CARPET = [[SPAWN.x - 0.3, SPAWN.z - 1.3], [1.4, 2.2], [-3.6, -1.0], [CARPET_END.x, CARPET_END.z]];
export const PREMIERE = {
 width: 1.4,
 arch: { x: 1.4, z: 2.2, turn: Math.atan2(1.4 - (SPAWN.x - 0.3), 2.2 - (SPAWN.z - 1.3)), span: 3.4 },
 statue: { x: -8.2, z: 0.1 },
 spots: [{ x: -5.8, z: 2.2 }, { x: -1.4, z: 5.4 }],
 mic: { x: VISITOR.x, z: VISITOR.z + 1.2 },
 end: CARPET_END,
};
const GUIDE_SPOTS = { autocine: ahead(BOOTH, BOOTH.turn, 1.6, -3.1), paso: ahead(BOOTH, BOOTH.turn, -0.4, -3.1) };

export const DOME = { x: 16, z: -9, r: 5.6, door: 1.5 };
DOME.turn = facing(DOME, PLAZA);
DOME.entry = ahead(DOME, DOME.turn, DOME.r + 1.2);
// En abanico contra la pared del fondo, de cara a quien entra y a la cámara: se leen las cuatro marquesinas.
// El rumbo de cada una se cuenta desde el norte; a los lados quedan libres la entrada y el paso a la puerta del despacho
const CABINET_ARC = { reach: 3.55, toward: 1.5 };
const CABINET_SPOTS = [["palo", -60], ["invasores", -27], ["comehuesos", 6], ["huesos", 39]];
export const CABINETS = CABINET_SPOTS.map(([id, bearing]) => {
 const angle = (bearing * Math.PI) / 180;
 const spot = { x: DOME.x + Math.sin(angle) * CABINET_ARC.reach, z: DOME.z - Math.cos(angle) * CABINET_ARC.reach };
 const turn = facing(spot, { x: DOME.x, z: DOME.z + CABINET_ARC.toward });
 return { id, ...spot, turn, big: id === "huesos", use: ahead(spot, turn, 1.3) };
});
// El rincón de la consola, a un lado de la cúpula: alfombra, puf, tele de tubo y la estantería con tres juegos
export const CORNER = { ...ahead(DOME, DOME.turn, -1.5, -8.6), turn: DOME.turn };
// [lado, fondo] de cada pieza dentro del rincón
export const CORNER_SPOTS = { tv: [0, -1.0], console: [0.8, -0.55], shelf: [-1.35, -0.85], pouf: [0, 0.75] };
export const CORNER_PROPS = Object.fromEntries(Object.entries(CORNER_SPOTS).map(([name, [side, front]]) => [name, ahead(CORNER, CORNER.turn, front, side)]));
export const OFFICE = (() => {
 const at = ahead(DOME, DOME.turn, -(DOME.r + 2.4));
 return { ...at, turn: DOME.turn, width: 4.6, depth: 4.0, door: ahead(DOME, DOME.turn, -(DOME.r - 0.5)) };
})();

export const POOLS = [
 { x: -13, z: 3.5, r: 3.0 },
 { x: 21, z: -21.5, r: 2.6 },
];
export const TUBES = Object.fromEntries(
 Object.values(MACHINES).map((machine) => {
  const dx = CORE.x - machine.x, dz = CORE.z - machine.z, length = Math.hypot(dx, dz), ux = dx / length, uz = dz / length;
  const from = [machine.x + ux * 1.6 - uz * 1.2, machine.z + uz * 1.6 + ux * 1.2], to = [CORE.x - ux * (CORE.r - 0.5), CORE.z - uz * (CORE.r - 0.5)];
  const mid = [(from[0] + to[0]) / 2 - uz * 0.6, (from[1] + to[1]) / 2 + ux * 0.6];
  return [machine.id, [from, mid, to]];
 }),
);
export const GEYSERS = [
 { x: -9.6, z: -11.8 },
 { x: 11.5, z: -16.5 },
 { x: 14.6, z: -0.6 },
];
export const FIELD = { x: 10, z: -35, width: 7.5, depth: 5, turn: 0.35 };
export const inField = (x, z) => {
 const dx = x - FIELD.x, dz = z - FIELD.z, c = Math.cos(FIELD.turn), s = Math.sin(FIELD.turn);
 return Math.abs(dx * c - dz * s) < FIELD.width / 2 && Math.abs(dx * s + dz * c) < FIELD.depth / 2;
};
export const ARENA = { x: 18.4, z: -28.6, r: 3.4 };
// Las piedras que quedan en pie de la arena; los huecos son las entradas y sobre las más altas aún queda algún arco
export const ARCHED = [3, 4, 5, 8, 9, 10, 13, 14];
export const ARENA_STONES = Array.from({ length: 16 }, (_, i) => i)
 .filter((i) => ![0, 1, 6, 11].includes(i))
 .map((i) => {
  const angle = (i / 16) * Math.PI * 2;
  return { i, x: ARENA.x + Math.sin(angle) * ARENA.r, z: ARENA.z + Math.cos(angle) * ARENA.r, turn: angle, tall: ARCHED.includes(i) ? 2.3 : 0.6 + ((i * 7) % 5) * 0.22 };
 });
// El sofá mira a la tele y, detrás, queda el planeta de los anillos: el plano de salón con cielo alienígena
export const SOFA = { x: -15.5, z: -30, turn: 0.25, width: 2.3 };
export const TV = { ...ahead(SOFA, SOFA.turn, 3.0, 0.95), turn: SOFA.turn + Math.PI };
export const OFFICE_PROPS = { desk: ahead(OFFICE, OFFICE.turn, -0.35), chair: ahead(OFFICE, OFFICE.turn, -1.2), cat: ahead(OFFICE, OFFICE.turn, -1.45, 1.75) };
// El teseracto queda lejos del mapa y por encima: mientras se está dentro el suelo, la gravedad y el paso son los suyos
export const POCKET = { x: 0, y: 60, z: -150, half: 5, sofa: -2 };
export const pocket = { on: false };
// Los gags que se llevan el sofá a otro mundo pasan aquí, lejos del mapa y cada uno en su rincón
export const AWAY = { court: { x: 150, y: 60, z: 0 }, house: { x: -150, y: 60, z: 0 } };

// Donde acaba el camino del foso, por el lado de la isla: ahí se deja al astronauta al bajar del coche
export const PIT_GATE = ahead(PIT, PIT.turn, -PIT.radius - 1.3);
const PIT_PATH = { x: -6, z: 7.6 };
// La torre de tiempos, al otro lado del foso según se llega por el camino: queda de fondo y no tapa el coche. Mira hacia la cámara, que si no se ve de canto
const TOWER_SPOT = ahead(PIT, PIT.turn, -PIT.radius - 1, -PIT.radius - 2.8);
export const TOWER = { ...TOWER_SPOT, turn: -0.35, width: 1.5 };
export const pitPosts = () => Array.from({ length: PIT.posts }, (_, k) => ahead(PIT, PIT.turn + (k * Math.PI * 2) / PIT.posts, PIT.radius + 0.3));
export const PATHS = [
 [[SPAWN.x, SPAWN.z - 0.6], [1.6, 2], [PLAZA.x + 0.6, PLAZA.z + PLAZA.r - 0.4]],
 [[1.6, 2], [PIT_PATH.x, PIT_PATH.z], [PIT_GATE.x, PIT_GATE.z]],
 [[PLAZA.x - PLAZA.r + 0.4, PLAZA.z + 0.6], [-6.4, -4.4], [ahead(BOOTH, BOOTH.turn, -2.3).x, ahead(BOOTH, BOOTH.turn, -2.3).z]],
 [[PLAZA.x + PLAZA.r - 0.4, PLAZA.z - 0.6], [9.5, -7.4], [DOME.entry.x, DOME.entry.z]],
 [[PLAZA.x, PLAZA.z - PLAZA.r + 0.4], [0.3, -15], [CORE.x, CORE.z + CORE.r + 1.6]],
 [[CORE.x, CORE.z - CORE.r - 1.6], [ANTENNA.x, ANTENNA.z + 6.3]],
];
export const CIRCLES = [{ ...PLAZA }, { x: CORE.x, z: CORE.z, r: CORE.r + 2.6 }];

export const VIEWPOINTS = [
 { id: "plataforma", x: PAD.x, z: PAD.z + 3, r: 5 },
 { id: "antena", x: ANTENNA.x, z: ANTENNA.z + 3.6, r: 2.8 },
];

function toSegment(x, z, [ax, az], [bx, bz]) {
 const dx = bx - ax, dz = bz - az;
 const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)));
 return Math.hypot(x - (ax + dx * t), z - (az + dz * t));
}
const toPath = (x, z, path) => path.slice(1).reduce((best, point, i) => Math.min(best, toSegment(x, z, path[i], point)), Infinity);
export const pathDistance = (x, z) => Math.min(...PATHS.map((path) => toPath(x, z, path)), ...CIRCLES.map((c) => Math.hypot(x - c.x, z - c.z) - c.r + 1.2));

const FLATS = [
 { ...PAD, r: PAD.padRadius + 0.3, soft: 2.1 },
 { ...CORE, r: CORE.r, soft: 1.8 },
 { ...PLAZA, r: PLAZA.r, soft: 2 },
 { ...DOME, r: DOME.r + 0.6, soft: 2 },
 { x: OFFICE.x, z: OFFICE.z, r: 3.4, soft: 1.5 },
 { ...ahead(SCREEN, SCREEN.turn, 9.5), r: 11, soft: 3 },
 { ...ARENA, r: ARENA.r + 0.4, soft: 1.5 },
 { x: (SOFA.x + TV.x) / 2, z: (SOFA.z + TV.z) / 2, r: 2.6, soft: 1.5 },
];
function plain(x, z) {
 let h = (noise2(x * 0.18 + 3.3, z * 0.18 - 1.1) - 0.5) * 0.16;
 for (const pool of POOLS) h -= 0.85 * (1 - smooth(pool.r - 1.7, pool.r, Math.hypot(x - pool.x, z - pool.z)));
 for (const flat of FLATS) h *= smooth(flat.r, flat.r + flat.soft, Math.hypot(x - flat.x, z - flat.z));
 return h + ANTENNA.hill * (1 - smooth(2.4, 8.5, Math.hypot(x - ANTENNA.x, (z - ANTENNA.z) * 0.85)));
}
const P = [0, 0, 0];
function hills(x, z) {
 const p = onSphere(x, z, P);
 return Math.max(-1.5, (noiseAt(p, 0.045) * 0.6 + noiseAt(p, 0.11, 5) * 0.4 - 0.4) * 15);
}
function island(x, z) {
 const e = islandEdge(x, z);
 if (e > 1.5) return plain(x, z);
 const k = smooth(1.5, -5, e), rim = 2.1 * Math.exp(-(((e + 3.2) / 2.6) ** 2));
 return plain(x, z) * (1 - k) + hills(x, z) * k + rim;
}
// La explanada es llana salvo el peralte, y se funde con las colinas a unos metros del muro
export function ground(x, z) {
 const field = fieldEdge(x, z);
 if (field < -8) return island(x, z);
 if (field > 0.5) return fieldHeight(x, z);
 const k = smooth(-8, 0.5, field);
 return island(x, z) * (1 - k) + fieldHeight(x, z) * k;
}
// Una base redonda se apoya en su punto más bajo: con el centro, en cuesta queda en el aire por un lado
export const footing = (x, z, r) => Array.from({ length: 8 }, (_, i) => ground(x + Math.cos((i * Math.PI) / 4) * r, z + Math.sin((i * Math.PI) / 4) * r)).reduce((low, y) => Math.min(low, y), ground(x, z));
const insideDome = (x, z) => Math.hypot(x - DOME.x, z - DOME.z) < DOME.r;
function surface(x, z) {
 if (Math.hypot(x - PAD.x, z - PAD.z) < PAD.padRadius) return "metal";
 if (insideDome(x, z)) return "metal";
 if (fieldEdge(x, z) > 0) return "stone";
 if (pathDistance(x, z) < 1.1) return "stone";
 return "moss";
}

const CLEAR = [
 { ...PAD, r: PAD.padRadius + 2.2 },
 { ...SPAWN, r: 2.4 },
 { ...PLAZA, r: PLAZA.r + 1 },
 { ...CORE, r: CORE.r + 2.6 },
 { ...ANTENNA, r: 3.4 },
 { ...DOME, r: DOME.r + 1.6 },
 { x: OFFICE.x, z: OFFICE.z, r: 3.8 },
 { ...ahead(SCREEN, SCREEN.turn, 9), r: 10.8 },
 { ...BOOTH, r: 3 },
 { x: SCREEN.x, z: SCREEN.z, r: 4 },
 { ...ARENA, r: ARENA.r + 1.4 },
 { x: FIELD.x, z: FIELD.z, r: 4.8 },
 { ...SOFA, r: 4.6 },
 { ...CORNER, r: 3.2 },
 { ...TV, r: 1.6 },
 ...TERMINALS.map((one) => ({ x: one.x, z: one.z, r: 2 })),
 ...Object.values(MACHINES).flatMap((machine) => [{ x: machine.x, z: machine.z, r: 3.2 }, { ...machine.use, r: 2.2 }]),
 ...POOLS.map((pool) => ({ ...pool, r: pool.r + 0.3 })),
 ...GEYSERS.map((one) => ({ ...one, r: 1.6 })),
 { ...PREMIERE.statue, r: 2 },
 ...PREMIERE.spots.map((one) => ({ ...one, r: 1.8 })),
 { x: PIT.x, z: PIT.z, r: PIT.radius + 2.6 },
 { x: TOWER.x, z: TOWER.z, r: 2 },
];
// Lo que va de los coches a la pantalla, abriéndose un poco hacia atrás: ahí no crece nada alto
function inCinema(x, z, margin) {
 const dx = x - SCREEN.x, dz = z - SCREEN.z;
 const along = dx * Math.sin(SCREEN.turn) + dz * Math.cos(SCREEN.turn), side = dx * Math.cos(SCREEN.turn) - dz * Math.sin(SCREEN.turn);
 return along > -1.5 - margin && along < 19 + margin && Math.abs(side) < SCREEN.width / 2 + 1.2 + along * 0.12 + margin;
}
function open(x, z, margin = 0) {
 if (islandEdge(x, z) < 2.4 + margin || fieldEdge(x, z) > -3 - margin) return false;
 if (inCinema(x, z, Math.max(0, margin))) return false;
 if (CLEAR.some((c) => Math.hypot(x - c.x, z - c.z) < c.r + margin)) return false;
 return pathDistance(x, z) > 1.7 + margin && toPath(x, z, CARPET) > 2.4 + margin;
}
function scatter(seed, count, { margin = 0, spacing = 0, others = [], pick, keep = () => true } = {}) {
 const random = createRandom(seed), out = [];
 for (let tries = 0; out.length < count && tries < count * 80; tries++) {
  const angle = random() * TAU, radius = Math.sqrt(random()) * 31;
  const x = CENTRE.x + Math.cos(angle) * radius, z = CENTRE.z + Math.sin(angle) * radius;
  if (!open(x, z, margin) || !keep(x, z)) continue;
  if (spacing && [...out, ...others].some((one) => Math.hypot(one.x - x, one.z - z) < spacing)) continue;
  out.push({ x, z, turn: random() * TAU, scale: 0.75 + random() * 0.5, ...pick?.(random) });
 }
 return out;
}
// Cada zona tiñe sus plantas con su luz: turquesa el autocine, magenta los recreativos y lima el laboratorio
export const TINTS = { autocine: "#3ff2dc", recreativos: "#ff4fc8", laboratorio: "#c8ff4a" };
export function zoneOf(x, z) {
 const near = [["autocine", ahead(SCREEN, SCREEN.turn, 10)], ["recreativos", DOME], ["laboratorio", CORE]].map(([id, at]) => [id, Math.hypot(x - at.x, z - at.z)]);
 return near.reduce((best, one) => (one[1] < best[1] ? one : best))[0];
}
const tinted = (one) => ({ ...one, tint: TINTS[zoneOf(one.x, one.z)] });
// Al bajar del cohete la cámara se aleja unos segundos: pantalla a la izquierda, neón a la derecha y núcleo al fondo.
// En vertical, para que quepan las dos a lo ancho, se mira desde más lejos y más alto
export const ARRIVAL_SHOT = { focus: { x: -3, y: 1.5, z: -10 }, from: { x: -3, y: 18, z: 28 }, tall: { x: -3, y: 64, z: 66 }, hold: 4.5 };
// Las palmeras, lejos de los caminos y de los dos planos de llegada: así nunca quedan entre la cámara y el astronauta
const offShot = (x, z) => [ARRIVAL_SHOT.from, ARRIVAL_SHOT.tall].every((from) => toSegment(x, z, [from.x, from.z], [ARRIVAL_SHOT.focus.x, ARRIVAL_SHOT.focus.z]) > 9);
const offView = (x, z) => pathDistance(x, z) > 5.5 && offShot(x, z);
export const PALMS = scatter(20261401, 9, { margin: 1.2, spacing: 9, keep: offView, pick: (random) => ({ scale: 0.9 + random() * 0.5 }) });
// Las plantas crecen en matas: al borde de cada zona, a los lados de los caminos y al pie de las rocas
const FRINGES = [{ ...PAD, r: PAD.padRadius + 2.2 }, { ...CORE, r: CORE.r + 2.6 }, { ...ANTENNA, r: 3.4 }, { ...DOME, r: DOME.r + 1.6 }, { x: OFFICE.x, z: OFFICE.z, r: 3.8 }, { ...BOOTH, r: 3 }, ...Object.values(MACHINES).map((machine) => ({ x: machine.x, z: machine.z, r: 3.2 }))];
const ROCKS = [{ ...ARENA, r: ARENA.r + 1.4 }, ...POOLS.map((pool) => ({ ...pool, r: pool.r + 0.3 })), ...GEYSERS.map((one) => ({ ...one, r: 1.6 }))];
function rootFor(random) {
 const roll = random();
 if (roll < 0.62) {
  const around = roll < 0.4 ? FRINGES : ROCKS, at = around[Math.floor(random() * around.length)], angle = random() * TAU;
  return { x: at.x + Math.sin(angle) * (at.r + 0.5 + random()), z: at.z + Math.cos(angle) * (at.r + 0.5 + random()) };
 }
 const path = PATHS[Math.floor(random() * PATHS.length)], i = Math.floor(random() * (path.length - 1)), t = random();
 const [ax, az] = path[i], [bx, bz] = path[i + 1], length = Math.hypot(bx - ax, bz - az) || 1, side = (random() > 0.5 ? 1 : -1) * (2.3 + random() * 0.6);
 return { x: ax + (bx - ax) * t - ((bz - az) / length) * side, z: az + (bz - az) * t + ((bx - ax) / length) * side };
}
function clumps(seed, count, { roots, spread, spacing, others = [], pick }) {
 const random = createRandom(seed), out = [];
 for (let tries = 0; out.length < count && tries < count * 40; tries++) {
  const root = roots(random);
  for (let k = 3 + Math.floor(random() * 3); k > 0 && out.length < count; k--) {
   const angle = random() * TAU, d = Math.sqrt(random()) * spread;
   const x = root.x + Math.cos(angle) * d, z = root.z + Math.sin(angle) * d;
   if (!open(x, z) || [...out, ...others].some((one) => Math.hypot(one.x - x, one.z - z) < spacing)) continue;
   out.push({ x, z, turn: random() * TAU, ...pick(random) });
  }
 }
 return out;
}
export const PLANTS = clumps(20261402, 46, { roots: rootFor, spread: 1.3, spacing: 1.05, others: PALMS, pick: (random) => ({ scale: 0.7 + random() * 0.7 }) }).map(tinted);
// Un tope sin nada encima es una pared de aire: cada grupo de topes lleva un brote que se ve. Los brotes no chocan, así que no cambian por dónde se pasa
const PLUG_COVERS = PLUGS.reduce((covers, plug) => {
 const near = covers.find((one) => Math.hypot(one.x - plug.x, one.z - plug.z) < 0.75);
 if (near) near.scale = Math.min(1.5, near.scale + 0.2);
 else covers.push({ x: plug.x, z: plug.z, turn: (plug.x * 7 + plug.z * 3) % TAU, scale: 0.8 + plug.r });
 return covers;
}, []);
export const SPROUTS = [...clumps(20261403, 90, { roots: (random) => PLANTS[Math.floor(random() * PLANTS.length)], spread: 1.5, spacing: 0.55, others: [...PALMS, ...PLANTS], pick: (random) => ({ scale: 0.5 + random() * 0.5 }) }), ...PLUG_COVERS].map(tinted);
// Los cristales del invierno, entre las matas y nunca en medio de un camino
export const iceSites = (count) => clumps(20261224, count, { roots: rootFor, spread: 1.9, spacing: 1.2, others: [...PALMS, ...PLANTS], pick: (random) => ({ scale: 0.55 + random() * 0.75 }) });
export const STUDS = PATHS.flatMap((path) =>
 path.slice(1).flatMap((point, i) => {
  const [ax, az] = path[i], dx = point[0] - ax, dz = point[1] - az, length = Math.hypot(dx, dz), count = Math.floor(length / 1.5);
  return Array.from({ length: count }, (_, k) => {
   const t = (k + 0.5) / count;
   return [-1, 1].map((side) => ({ x: ax + dx * t - (dz / length) * side * 1.15, z: az + dz * t + (dx / length) * side * 1.15 }));
  }).flat();
 }),
).filter((one) => !CLEAR.slice(0, 4).some((c) => Math.hypot(one.x - c.x, one.z - c.z) < c.r - 1));

export const NEAR = 24;
function beyond(seed, count, take) {
 const random = createRandom(seed), out = [];
 for (let n = 0; out.length < count && n < count * 60; n++) {
  const a = Math.acos(1 - random() * 1.97), angle = random() * TAU, d = a * 32;
  const x = Math.cos(angle) * d, z = Math.sin(angle) * d;
  if (edge(x, z) > -7.5) continue;
  const y = ground(x, z), p = onSphere(x, z);
  const spot = { x, z, d, y, p, random };
  const found = take(spot, out);
  if (found) out.push({ x, z, d, y, p, turn: random() * TAU, ...found });
 }
 const near = out.filter((one) => edge(one.x, one.z) > -NEAR);
 return { items: [...near, ...out.filter((one) => edge(one.x, one.z) <= -NEAR)], near: near.length };
}
const apart = (a, b) => Math.hypot(a.p[0] - b.p[0], a.p[1] - b.p[1], a.p[2] - b.p[2]);
const dryLand = (spot) => spot.y > LIQUID_LEVEL + 0.5;
const ANY_TINT = Object.values(TINTS);
export const FAR = (() => {
 const domes = beyond(20261311, 12, (spot, list) => (dryLand(spot) && spot.y < 3.5 && !list.some((one) => apart(one, spot) < 16) ? { scale: 1.1 + spot.random() * 0.8 } : null));
 const palms = beyond(20261412, 60, (spot, list) => (dryLand(spot) && offShot(spot.x, spot.z) && !domes.items.some((one) => apart(one, spot) < 5) && !list.some((one) => apart(one, spot) < 5) ? { scale: 1.1 + spot.random() * 0.9 } : null));
 const plants = beyond(20261414, 140, (spot, list) => (dryLand(spot) && !domes.items.some((one) => apart(one, spot) < 3) && !list.some((one) => apart(one, spot) < 2.6) ? { scale: 1.2 + spot.random() * 1.2, tint: ANY_TINT[Math.floor(spot.random() * ANY_TINT.length)] } : null));
 const floaters = beyond(20261315, 34, (spot, list) => (!list.some((one) => apart(one, spot) < 9) ? { scale: 1 + spot.random() * 1.6, lift: 4 + spot.random() * 5, phase: spot.random() * TAU } : null));
 return { domes, palms, plants, floaters };
})();

const ring = (at, r, from, to, step = 0.35) => {
 const out = [];
 for (let a = from; a < to - 1e-6; a += step) {
  const b = Math.min(to, a + step);
  out.push({ x: at.x + Math.sin(a) * r, z: at.z + Math.cos(a) * r, bx: at.x + Math.sin(b) * r, bz: at.z + Math.cos(b) * r, r: 0.32 });
 }
 return out;
};
const halfDoor = DOME.door / DOME.r;
const halfBack = 1.1 / DOME.r;
const box = ({ x, z, turn, width, depth }, gap) => {
 const corner = (sx, sz) => ahead({ x, z }, turn, (sz * depth) / 2, (sx * width) / 2);
 const [a, b, c, d] = [corner(-1, 1), corner(1, 1), corner(1, -1), corner(-1, -1)];
 const wall = (p, q) => ({ x: p.x, z: p.z, bx: q.x, bz: q.z, r: 0.2 });
 const front = gap ? [wall(a, ahead(a, turn - Math.PI / 2, (width - gap) / 2)), wall(b, ahead(b, turn + Math.PI / 2, (width - gap) / 2))] : [wall(a, b)];
 return [...front, wall(b, c), wall(c, d), wall(d, a)];
};
// Postes del cordón a los dos lados de la alfombra: cada tramo del cordón va de un poste al siguiente
export function carpetPosts(every = 0.98) {
 const posts = [];
 CARPET.slice(1).forEach(([x, z], i) => {
  const [px, pz] = CARPET[i], length = Math.hypot(x - px, z - pz), steps = Math.max(1, Math.round(length / every));
  const nx = -(z - pz) / length, nz = (x - px) / length;
  for (let k = i ? 1 : 0; k <= steps; k++) for (const side of [-1, 1]) posts.push({ x: px + ((x - px) * k) / steps + nx * side * (PREMIERE.width / 2 + 0.25), z: pz + ((z - pz) * k) / steps + nz * side * (PREMIERE.width / 2 + 0.25), side, segment: i, k });
 });
 return posts;
}
const premiereColliders = () => [
 ...carpetPosts().map((one) => ({ ...one, r: 0.14 })),
 ...[-1, 1].map((side) => ({ ...ahead(PREMIERE.arch, PREMIERE.arch.turn, 0, (side * PREMIERE.arch.span) / 2), r: 0.25 })),
 { ...PREMIERE.statue, r: 0.8 },
 ...PREMIERE.spots.map((one) => ({ ...one, r: 0.6 })),
 { ...PREMIERE.mic, r: 0.2 },
];
const segment = (a, b, r) => ({ x: a.x, z: a.z, bx: b.x, bz: b.z, r });
// Las vallas de la recta en tramos de cuatro metros. Delante del foso siguen cerradas: el coche sale a la parrilla con un fundido
export function fenceRuns() {
 return FENCES.flatMap(({ side, from, to }) => {
  const out = [];
  for (let s = from; s < to; s += 4) {
   const a = across(sampleAt(s), side), b = across(sampleAt(Math.min(to, s + 4)), side);
   out.push([a, b]);
  }
  return out;
 });
}
export const circuitWalls = () => boundary((x, z) => islandEdge(x, z) < -0.5);

const gapToLine = (p, a, b) => {
 const ex = b.x - a.x, ez = b.z - a.z, t = Math.max(0, Math.min(1, ((p.x - a.x) * ex + (p.z - a.z) * ez) / (ex * ex + ez * ez || 1)));
 return Math.hypot(p.x - a.x - ex * t, p.z - a.z - ez * t);
};
// Douglas-Peucker: el astronauta y Woody recorren todos los choques en cada paso, y los muros del circuito salen a trozos de un metro
function simplify(points, tolerance = 0.1) {
 let worst = 0, at = 0;
 for (let i = 1; i < points.length - 1; i++) {
  const gap = gapToLine(points[i], points[0], points.at(-1));
  if (gap > worst) [worst, at] = [gap, i];
 }
 if (worst <= tolerance) return [points[0], points.at(-1)];
 return [...simplify(points.slice(0, at + 1), tolerance).slice(0, -1), ...simplify(points.slice(at), tolerance)];
}
const segments = (points, r, tolerance) => {
 const line = simplify(points, tolerance);
 return line.slice(1).map((p, i) => segment(line[i], p, r));
};
// Los tramos de valla seguidos forman una sola línea
export const fenceLines = () => fenceRuns().reduce((lines, [a, b]) => {
 const last = lines.at(-1)?.at(-1);
 if (last && Math.hypot(last.x - a.x, last.z - a.z) < 1e-6) lines.at(-1).push(b);
 else lines.push([a, b]);
 return lines;
}, []);
const circuitColliders = () => [
 ...circuitWalls().flatMap((line) => segments(line.map(([x, z]) => ({ x, z })), 0.3)),
 ...fenceLines().flatMap((line) => segments(line, 0.12)),
 ...RAILS.flatMap((run) => segments(run, 0.15, 0.3)),
 // Por fuera del túnel, que andando no se atraviesa
 ...[-1, 1].map((side) => segment(across(sampleAt(TUNNEL.from), side * (RAIL + 0.55)), across(sampleAt(TUNNEL.to), side * (RAIL + 0.55)), 0.3)),
 ...pitPosts().map((p) => ({ ...p, r: 0.15 })),
 // Mientras se conduce, el deportivo no está en el foso
 { x: PIT.x, z: PIT.z, r: 1.9, get active() { return !race.driving; } },
 ...TYRE_WALLS.flatMap((run) => segments(run, 0.55)),
 ...TYRE_STACKS.map((one) => ({ x: one.x, z: one.z, r: 0.5 })),
 ...FLOODLIGHTS.map((one) => ({ x: one.x, z: one.z, r: 0.35 })),
 ...ARCHES.map(({ feet: [inner] }) => ({ x: inner.x, z: inner.z, r: 0.55 })),
 segment(ahead(TOWER, TOWER.turn, 0, -TOWER.width / 2 + 0.2), ahead(TOWER, TOWER.turn, 0, TOWER.width / 2 - 0.2), 0.3),
];
export const shipCollider = { x: PAD.x, z: PAD.z, r: 2.3, active: true };
// El alien sale a recibir: su choque se mueve con él
export const visitorCollider = { x: VISITOR.x, z: VISITOR.z, r: VISITOR.solid };
export { NOOKS };
export const colliders = [
 ...PLUGS.map((one) => ({ ...one, plug: true })),
 { x: CORE.x, z: CORE.z, r: CORE.solid },
 ...Object.values(MACHINES).flatMap((machine) => [{ x: machine.x, z: machine.z, r: 2.35 }, { ...ahead(machine, machine.sign, 2.25, -1.1), bx: ahead(machine, machine.sign, 2.25, 1.1).x, bz: ahead(machine, machine.sign, 2.25, 1.1).z, r: 0.25 }]),
 { x: ANTENNA.x, z: ANTENNA.z, r: ANTENNA.solid },
 visitorCollider,
 ...TERMINALS.map((one) => ({ x: one.x, z: one.z, r: 0.6 })),
 ...[-1, 1].map((side) => ({ ...ahead(SCREEN, SCREEN.turn, 0, (side * SCREEN.width) / 2.4), bx: ahead(SCREEN, SCREEN.turn, -1.6, (side * SCREEN.width) / 2.4).x, bz: ahead(SCREEN, SCREEN.turn, -1.6, (side * SCREEN.width) / 2.4).z, r: 0.4 })),
 ...CARS.flatMap((car) => [...box({ ...car, width: 1.3, depth: 2.6 }), { ...ahead(car, car.turn, 0.5), bx: ahead(car, car.turn, -0.5).x, bz: ahead(car, car.turn, -0.5).z, r: 0.6 }, { ...car.speaker, r: 0.2 }]),
 ...box(BOOTH),
 { ...POPCORN, r: 0.42 },
 ...ring(DOME, DOME.r, DOME.turn + halfDoor, DOME.turn + Math.PI - halfBack),
 ...ring(DOME, DOME.r, DOME.turn + Math.PI + halfBack, DOME.turn + Math.PI * 2 - halfDoor),
 ...box(OFFICE, 1.4),
 { ...ahead(OFFICE_PROPS.desk, OFFICE.turn, 0, -0.85), bx: ahead(OFFICE_PROPS.desk, OFFICE.turn, 0, 0.85).x, bz: ahead(OFFICE_PROPS.desk, OFFICE.turn, 0, 0.85).z, r: 0.45 },
 { ...OFFICE_PROPS.chair, r: 0.35 },
 { ...OFFICE_PROPS.cat, r: 0.4 },
 ...ARENA_STONES.map((one) => ({ x: one.x, z: one.z, r: 0.38 })),
 { ...ahead(SOFA, SOFA.turn, -0.1, -SOFA.width / 2 + 0.4), bx: ahead(SOFA, SOFA.turn, -0.1, SOFA.width / 2 - 0.4).x, bz: ahead(SOFA, SOFA.turn, -0.1, SOFA.width / 2 - 0.4).z, r: 0.55 },
 // El sofá viaja también al teseracto, sin girar: allí choca solo mientras se está dentro
 { x: POCKET.x - SOFA.width / 2 + 0.4, z: POCKET.z + POCKET.sofa - 0.1, bx: POCKET.x + SOFA.width / 2 - 0.4, bz: POCKET.z + POCKET.sofa - 0.1, r: 0.55, get active() { return pocket.on; } },
 { ...TV, r: 0.5 },
 { ...CORNER_PROPS.tv, r: 0.55 },
 { ...CORNER_PROPS.shelf, r: 0.45 },
 { ...CORNER_PROPS.pouf, r: 0.32 },
 ...CABINETS.flatMap((one) => box({ ...one, width: one.big ? 1.5 : 1.3, depth: one.big ? 1.6 : 1.4 })),
 ...PALMS.map((one) => ({ x: one.x, z: one.z, r: 0.5 * one.scale })),
 ...PLANTS.map((one) => ({ x: one.x, z: one.z, r: 0.42 * one.scale })),
 shipCollider,
 ...circuitColliders(),
 ...(season?.id === "estreno" ? premiereColliders() : QUEUE.flatMap((one) => [-1, 1].map((end) => ({ ...ahead(one, one.turn, 0, (end * one.length) / 2.9), r: 0.22 })))),
];

// De día, casi sin niebla ni brillo y con poco ambiente, para que el sol marque sombras y lo lejano no se lave de rosa: cielo lima arriba y rosa en el horizonte
const ALIEN = {
 hemiSky: "#a6d2c4",
 hemiGround: "#3a1638",
 hemiPower: 0.4,
 sun: "#fff1cf",
 sunPower: 2.9,
 fog: "#b98aa8",
 fogDensity: 0.0007,
 background: "#c98ab0",
 skyTop: "#a9d94a",
 skyHorizon: "#e48ab6",
 waterShallow: "#5ff5e6",
 waterDeep: "#12b5ae",
 glow: 0.5,
 bloom: 0.2,
 shadow: 1,
};

// El planeta apagado: penumbra violeta en la que todavía se ve por dónde se anda. `depth` deja pasar algo de la hora del día
const ALIEN_UNLIT = {
 hemiSky: "#8a80e0",
 hemiGround: "#3c2666",
 hemiPower: 1.5,
 sun: "#a898ff",
 sunPower: 1.6,
 fog: "#2a1b52",
 fogDensity: 0.004,
 background: "#0a0716",
 skyTop: "#04030b",
 skyHorizon: "#3a1646",
 waterShallow: "#24c6d2",
 waterDeep: "#0a2440",
 glow: 1,
 bloom: 0.95,
 shadow: 0.55,
 depth: 0.65,
};
// El atardecer y la noche que se eligen con el botón. La noche es algo más clara que el planeta apagado, para que encender el laboratorio se siga notando
const ALIEN_DUSK = {
 hemiSky: "#b07ab0",
 hemiGround: "#3e1444",
 hemiPower: 0.42,
 sun: "#ff8a4e",
 sunPower: 1.8,
 fog: "#c07090",
 fogDensity: 0.0024,
 background: "#c07090",
 skyTop: "#7a62b8",
 skyHorizon: "#ff9a8c",
 waterShallow: "#58d8e6",
 waterDeep: "#1a7fa8",
 glow: 0.7,
 bloom: 0.5,
 shadow: 0.9,
};
const ALIEN_NIGHT = {
 hemiSky: "#4c4ca0",
 hemiGround: "#1c0e30",
 hemiPower: 0.55,
 sun: "#9a8cff",
 sunPower: 0.6,
 fog: "#22143f",
 fogDensity: 0.007,
 background: "#0d0920",
 skyTop: "#05040e",
 skyHorizon: "#46205a",
 waterShallow: "#2ad0d8",
 waterDeep: "#0c2a48",
 glow: 1,
 bloom: 0.9,
 shadow: 0.6,
};

const cosmic = {
 id: "cosmic",
 name: "The Cosmic Lab",
 planet: true,
 start: "day",
 ownMoon: true,
 get gravity() {
  return pocket.on ? 0.05 : GRAVITY;
 },
 get pace() {
  return pocket.on ? 0.45 : 1;
 },
 spawn: SPAWN,
 waterLevel: LIQUID_LEVEL,
 height: (x, z) => (pocket.on ? POCKET.y : ground(x, z)),
 ground,
 blocked: (x, z) => (pocket.on ? Math.max(Math.abs(x - POCKET.x), Math.abs(z - POCKET.z)) > POCKET.half : edge(x, z) < 0.7),
 surface,
 ownAmbience: true,
 lookout: (x, z) => {
  let most = 0;
  for (const spot of VIEWPOINTS) most = Math.max(most, 1 - smooth(spot.r, spot.r * 2, Math.hypot(x - spot.x, z - spot.z)));
  return most;
 },
 zones: [
  { id: "lab-nave", x: PAD.x, z: PAD.z, r: PAD.padRadius + 1.4 },
  { id: "lab-autocine", ...ahead(SCREEN, SCREEN.turn, 10), r: 8.5 },
  { id: "lab-recreativos", x: DOME.x, z: DOME.z, r: DOME.r + 1 },
  { id: "lab-antena", x: ANTENNA.x, z: ANTENNA.z + 4, r: 4.6 },
  { id: "lab-circuito", x: PIT.x, z: PIT.z, r: PIT.radius + 3 },
  { id: "lab-nucleo", x: CORE.x, z: CORE.z, r: CORE.r + 2.2 },
 ],
 areas: [],
 colliders,
 ship: PAD,
 shipCollider,
 props: [],
 guide: {
  nodes: {
   cohete: [SPAWN.x, SPAWN.z - 1],
   "lab-sendero": [1.6, 2],
   "lab-plaza-sur": [1.2, -0.2],
   "lab-plaza-oeste": [-5.2, -7.6],
   "lab-plaza-este": [6.3, -7.2],
   "lab-plaza-norte": [0.9, -12.2],
   "lab-autocine-paso": [GUIDE_SPOTS.paso.x, GUIDE_SPOTS.paso.z],
   "lab-autocine": [GUIDE_SPOTS.autocine.x, GUIDE_SPOTS.autocine.z],
   "lab-recreativos": [DOME.entry.x, DOME.entry.z],
   "lab-nucleo": [CORE.x, CORE.z + CORE.r + 1.6],
   "lab-oeste": [CORE.x - 5.8, CORE.z + 1.2],
   "lab-este": [CORE.x + 5.8, CORE.z + 1.2],
   "lab-norte": [CORE.x, CORE.z - 5.8],
   "lab-antena": [ANTENNA.x, ANTENNA.z + 6.4],
   "lab-circuito-paso": [PIT_PATH.x, PIT_PATH.z],
   "lab-circuito": [PIT_GATE.x, PIT_GATE.z],
   ...Object.fromEntries(Object.values(MACHINES).map((machine) => [`lab-${machine.id}`, [machine.use.x, machine.use.z]])),
  },
  links: [
   ["cohete", "lab-sendero"],
   ["lab-sendero", "lab-plaza-sur"],
   ["lab-plaza-sur", "lab-plaza-oeste"],
   ["lab-plaza-sur", "lab-plaza-este"],
   ["lab-plaza-oeste", "lab-plaza-norte"],
   ["lab-plaza-este", "lab-plaza-norte"],
   ["lab-plaza-oeste", "lab-autocine-paso"],
   ["lab-autocine-paso", "lab-autocine"],
   ["lab-plaza-este", "lab-recreativos"],
   ["lab-plaza-norte", "lab-nucleo"],
   ["lab-nucleo", "lab-oeste"],
   ["lab-nucleo", "lab-este"],
   ["lab-oeste", "lab-norte"],
   ["lab-este", "lab-norte"],
   ["lab-oeste", "lab-dosia"],
   ["lab-oeste", "lab-epidos"],
   ["lab-norte", "lab-epidos"],
   ["lab-norte", "lab-chuchometro"],
   ["lab-este", "lab-chuchometro"],
   ["lab-este", "lab-viajes"],
   ["lab-norte", "lab-antena"],
   ["lab-sendero", "lab-circuito-paso"],
   ["lab-circuito-paso", "lab-circuito"],
  ],
  places: [{ id: "cohete" }, { id: "lab-autocine" }, { id: "lab-recreativos" }, { id: "lab-nucleo" }, { id: "lab-dosia" }, { id: "lab-epidos" }, { id: "lab-chuchometro" }, { id: "lab-viajes" }, { id: "lab-antena" }, { id: "lab-circuito" }],
 },
 themes: { day: ALIEN, dusk: ALIEN_DUSK, night: ALIEN_NIGHT },
 unlit: ALIEN_UNLIT,
};
export default cosmic;

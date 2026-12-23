import { PLAZA_LAMPS, SCATTER, SIGNPOSTS, SIGN_BOARD as board, SIGN_SPAN, height } from "../layout.js";

export const BULB_COLORS = ["#ff4040", "#ffc53d", "#3fd46a", "#4aa8ff", "#fff0cc"];

// Parejas de farolas a menos de 12 m que van a lo largo de un camino sin cruzarlo ni pasar por casas o copas: un cable de lado a lado
// del camino quedaba a la altura de la cara al pasar por debajo. Las dos de la plaza van detrás de las farolas sembradas; las dos últimas suben la rampa por su lado de fuera
const GARLANDS = [[0, 1], [2, 15], [6, 7], [8, 9], [12, 16], [13, 14], [14, 8]];
const POST_TOP = 2.86;
const SAG = 0.045;
const BULB_GAP = 0.36;
const HANG = 0.06;

const lerp = (a, b, t) => a + (b - a) * t;

function garland(a, b) {
 const length = Math.hypot(b.x - a.x, b.z - a.z);
 const sag = length * SAG;
 const at = (t) => [lerp(a.x, b.x, t), lerp(a.y, b.y, t) + POST_TOP - sag * 4 * t * (1 - t), lerp(a.z, b.z, t)];
 const wire = Array.from({ length: 21 }, (_, i) => at(i / 20));
 const count = Math.floor(length / BULB_GAP);
 const bulbs = Array.from({ length: count - 1 }, (_, i) => {
  const [x, y, z] = at((i + 1) / count);
  return [x, y - HANG, z];
 });
 return { wire, bulbs };
}

function spiral({ x, y, z }, { from, to, turns, radius, count, start = 0 }) {
 const at = (t) => {
  const angle = start + t * turns * Math.PI * 2;
  return [x + Math.cos(angle) * radius, y + lerp(from, to, t), z + Math.sin(angle) * radius];
 };
 const steps = Math.ceil(turns * 10);
 return { wire: Array.from({ length: steps + 1 }, (_, i) => at(i / steps)), bulbs: Array.from({ length: count }, (_, i) => at((i + 0.5) / count)) };
}

// El tablero del cartel está inclinado sobre su centro: las bombillas van por su borde de arriba y sus costados, sin cable porque van pegadas a la madera
function signFrame(sign) {
 const scale = sign.scale ?? 1, cos = Math.cos(sign.turn), sin = Math.sin(sign.turn), ground = height(sign.x, sign.z);
 const tilt = (px, py, pz) => {
  const dy = py - board.y;
  const ty = dy * Math.cos(board.tilt) - pz * Math.sin(board.tilt), tz = dy * Math.sin(board.tilt) + pz * Math.cos(board.tilt);
  const lx = px * scale, ly = (ty + board.y) * scale, lz = tz * scale;
  return [sign.x + lx * cos + lz * sin, ground + ly, sign.z - lx * sin + lz * cos];
 };
 const half = board.width / 2 + 0.06, top = board.y + board.height / 2 + 0.12, bottom = board.y - board.height / 2 + 0.06, front = 0.08;
 const corners = [[-half, bottom], [-half, top], [half, top], [half, bottom]];
 const bulbs = [];
 for (let side = 0; side < 3; side++) {
  const [ax, ay] = corners[side], [bx, by] = corners[side + 1];
  const count = Math.max(2, Math.round(Math.hypot(bx - ax, by - ay) / 0.26));
  for (let i = side === 0 ? 0 : 1; i <= count; i++) bulbs.push(tilt(lerp(ax, bx, i / count), lerp(ay, by, i / count), front));
 }
 const posts = [-1, 1].map((side) => {
  const base = { x: sign.x + side * SIGN_SPAN * scale * cos - 0.05 * scale * sin, y: ground, z: sign.z - side * SIGN_SPAN * scale * sin - 0.05 * scale * cos };
  return spiral(base, { from: 0.35 * scale, to: (bottom - 0.12) * scale, turns: 2.5, radius: 0.13 * scale, count: 11, start: side });
 });
 return [{ wire: null, bulbs }, ...posts];
}

export function lightStrings() {
 const lanterns = [...SCATTER.lanterns, ...PLAZA_LAMPS.map((lamp) => ({ ...lamp, y: 0 }))];
 return [
  ...GARLANDS.map(([a, b]) => garland(lanterns[a], lanterns[b])),
  ...lanterns.map((lantern, i) => spiral(lantern, { from: 0.5, to: 2.55, turns: 4.5, radius: 0.14, count: 24, start: i })),
 ];
}

export const signStrings = () => SIGNPOSTS.map((sign) => ({ sign: sign.text, strings: signFrame(sign) }));

import * as THREE from "three";
import { lambert } from "../../../experience/materials";
import { merge, piece, randomFrom } from "../../living/kit/geometry";
import { castOnly, lerp, look, setLights, smooth, timeline } from "./stage";

// Corto 1: flotando entre estanterías sin fin, el astronauta empuja un libro y al otro lado Woody lo caza al vuelo
const CASE = { width: 2, height: 2.4, depth: 0.32, rows: [0.06, 0.64, 1.22, 1.8] };
const SPINES = ["#6b2a22", "#2a4a6b", "#7a6a3a", "#3a5a3a", "#5a3a5a", "#8a7a62", "#2e2a26", "#9a8a6a"];
const WOOD = "#3a2416";
const BOOK = { x: 0.25, row: 2, width: 0.07, height: 0.3, depth: 0.24 };
const FALL = { start: 13.6, gravity: 6, drift: 0.55 };
const CATCH = 18.75;
const JUMP = { start: 18.1, air: 1.3, height: 0.42 };
const DOG = { x: 0.32, z: 1.2 };
const box = (w, h, d) => new THREE.BoxGeometry(w, h, d).translate(0, h / 2, 0);

function createBookcase(random, { detailed, gap = false }) {
 const { width, height, depth, rows } = CASE;
 const frame = [
  ...[-1, 1].map((side) => piece(box(0.05, height, depth), { color: WOOD, position: [(side * (width - 0.05)) / 2, 0, 0] })),
  ...[...rows, height - 0.03].map((y) => piece(box(width, 0.03, depth), { color: WOOD, position: [0, y - 0.03, 0] })),
 ];
 const books = [];
 rows.forEach((y, row) => {
  let x = -width / 2 + 0.06;
  while (x < width / 2 - 0.12) {
   const thick = detailed ? 0.04 + random() * 0.05 : 0.22 + random() * 0.2;
   const tall = 0.22 + random() * 0.12;
   const skip = gap && row === BOOK.row && Math.abs(x + thick / 2 - BOOK.x) < 0.06;
   if (!skip) books.push(piece(box(thick - 0.004, tall, 0.24), { color: SPINES[Math.floor(random() * SPINES.length)], vary: 0.08, seed: row + x, position: [x + thick / 2, y, 0] }));
   x += skip ? BOOK.width : thick;
  }
 });
 return merge([...frame, ...books]);
}

// Las copias del laberinto: la misma estantería repetida en planos que se pierden en la niebla
function latticeItems() {
 const items = [];
 const add = (x, y, z, turn = 0) => items.push(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, turn, 0)), new THREE.Vector3(1, 1, 1)));
 for (let i = -3; i <= 3; i++) for (let j = -2; j <= 2; j++) if (i || j) add(i * 2.6, j * 3, 0);
 for (const z of [-7, -14]) for (let i = -3; i <= 3; i++) for (let j = -2; j <= 2; j++) add(i * 2.6, j * 3, z, Math.PI);
 for (const side of [-1, 1]) for (let k = 1; k <= 5; k++) for (let j = -2; j <= 2; j++) add(side * 3.4, j * 3, -k * 2.4, (-side * Math.PI) / 2);
 return items;
}

function createRoom() {
 return merge([
  piece(box(9, 0.02, 6), { color: "#4a3020", position: [0, -0.02, 3] }),
  piece(box(3.6, 0.01, 2.2), { color: "#6a3a2a", position: [0.4, 0, 1.6] }),
  ...[-1, 1].map((side) => piece(box(4, 3.2, 0.1), { color: "#5a4a3a", position: [side * 3, 0, -CASE.depth / 2] })),
  piece(box(2, 0.8, 0.1), { color: "#5a4a3a", position: [0, CASE.height, -CASE.depth / 2] }),
 ]);
}

const VOID = { background: "#05070f", fog: [6, 26], sky: "#6a7aa0", ambient: 0.9, key: "#b8c8ff", keyFrom: [2, 4, -5], keyPower: 1.6 };
const ROOM = { background: "#120c08", fog: [5, 14], sky: "#ffd8a8", ground: "#3a2818", ambient: 1.2, key: "#ffcf9a", keyFrom: [2, 4, 4], keyPower: 1.8, lamp: 30, lampColor: "#ffd08a", glow: 3, glowColor: "#ffc070" };

export function createLibrary(stage) {
 const random = randomFrom(0.61);
 const material = lambert();
 const near = new THREE.Mesh(createBookcase(random, { detailed: true, gap: true }), material);
 const far = new THREE.InstancedMesh(createBookcase(random, { detailed: false }), material, latticeItems().length);
 latticeItems().forEach((matrix, i) => far.setMatrixAt(i, matrix));
 const room = new THREE.Mesh(createRoom(), material);
 const book = new THREE.Mesh(merge([piece(box(BOOK.width, BOOK.height, BOOK.depth), { color: "#8a2a1e" }), piece(box(BOOK.width + 0.004, 0.02, BOOK.depth + 0.004), { color: "#d8b060", position: [0, 0.22, 0] })]).translate(0, -BOOK.height / 2, 0), material);
 const group = new THREE.Group();
 group.add(near, far, room, book);
 const { astronaut, woody } = stage.cast;
 const { lamp } = stage.lights;
 const hand = new THREE.Vector3(), mouth = new THREE.Vector3(), fallen = new THREE.Vector3();
 const shelfY = CASE.rows[BOOK.row] + BOOK.height / 2;

 const float = (time, z) => {
  astronaut.place(0.15 + Math.sin(time * 0.4) * 0.05, 0.32 + Math.sin(time * 0.9) * 0.06, z, Math.sin(time * 0.3) * 0.08);
  astronaut.pose("Astro_FallLoop", time * 0.3);
 };
 const restBook = (slide) => {
  book.position.set(BOOK.x, shelfY, slide);
  book.rotation.set(0, 0, 0);
 };
 // La caída es una sola aunque la corten dos planos; el último cuarto de segundo se deja guiar hasta la boca
 const fallingBook = (time) => {
  const t = Math.max(0, time - FALL.start);
  const tip = smooth(0, 0.5, t);
  fallen.set(BOOK.x, shelfY - 0.5 * FALL.gravity * t * t, 0.34 + FALL.drift * t);
  if (time > CATCH - 0.3) fallen.lerp(woody.at("SOCKET_mouth", mouth), smooth(CATCH - 0.3, CATCH, time));
  book.position.copy(fallen);
  book.rotation.set(tip * 1.3 + t * 1.6, 0, t * 0.4);
 };
 const held = () => {
  woody.bone("SOCKET_mouth").getWorldPosition(book.position);
  woody.bone("SOCKET_mouth").getWorldQuaternion(book.quaternion);
  book.rotateY(Math.PI / 2);
 };
 const dog = (time) => {
  const u = THREE.MathUtils.clamp((time - JUMP.start) / JUMP.air, 0, 1);
  woody.place(DOG.x, 4 * JUMP.height * u * (1 - u), DOG.z, Math.PI);
  if (time < JUMP.start) woody.pose("Woody_ReactCurious", time - 13);
  else woody.chain([["Woody_JumpUp", 0.35], ["Woody_JumpLoop", JUMP.air - 0.35], ["Woody_Land", 0.53], ["Woody_CarryBall", 1]], time - JUMP.start);
 };
 const roomSide = (visible) => {
  room.visible = visible;
  far.visible = !visible;
  setLights(stage, visible ? ROOM : VOID);
  lamp.position.set(1.2, 3.2, 2.4);
  lamp.target.position.set(0.3, 0.5, 1);
  stage.lights.glow.position.set(0.2, 1.3, 0.5);
 };

 const shots = timeline([
  [7, (s, k) => {
   roomSide(false);
   castOnly(stage, "astronaut");
   float(s, -0.95);
   restBook(0);
   look(stage.camera, [lerp(3.6, 2.2, k), lerp(2.8, 2.0, k), lerp(-9, -6, k)], [0, 1.2, -0.6]);
  }],
  [6, (s, k) => {
   roomSide(false);
   castOnly(stage, "astronaut");
   float(7 + s, lerp(-0.95, -0.72, smooth(0, 0.4, k)));
   const push = smooth(0.45, 0.9, k);
   restBook(push * 0.2);
   hand.set(BOOK.x, shelfY, lerp(-0.34, -0.12 + 0.2, smooth(0.2, 0.9, k)));
   astronaut.reach("R", hand, smooth(0.1, 0.35, k));
   look(stage.camera, [-1.35, 1.5, -1.5], [0.2, 1.3, -0.1]);
  }],
  [4, (s) => {
   roomSide(true);
   castOnly(stage, "woody");
   if (s < 0.6) restBook(0.2 + (s / 0.6) * 0.14);
   else fallingBook(13 + s);
   dog(13 + s);
   look(stage.camera, [1.7, 0.6, 3], [0.1, 1.05, 0.2]);
  }],
  [6, (s, k) => {
   roomSide(true);
   castOnly(stage, "woody");
   dog(17 + s);
   if (17 + s < CATCH) fallingBook(17 + s);
   else held();
   look(stage.camera, [lerp(3.2, 2.9, k), 1, lerp(2.4, 2.6, k)], [0.25, 0.85, 0.8]);
  }],
  [6, (s, k) => {
   roomSide(true);
   castOnly(stage, "woody");
   woody.place(DOG.x, 0, DOG.z, 0.5);
   woody.chain([["Woody_SitDown", 0.8], ["Woody_TailWag_Happy", 1]], s);
   held();
   look(stage.camera, [lerp(1.4, 1.2, k), 0.8, lerp(3.4, 3.1, k)], [0.3, 0.65, 1.2]);
  }],
 ]);

 return {
  id: "biblioteca",
  group,
  length: shots.length,
  tint: "#e6c898",
  light: 0.8,
  frame: shots.run,
  dispose: () => [near.geometry, far.geometry, room.geometry, book.geometry, material].forEach((one) => one.dispose()),
 };
}

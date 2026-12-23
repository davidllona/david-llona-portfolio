import { useEffect, useMemo } from "react";
import * as THREE from "three";
import { CV, cvCard } from "../../../content/cv";
import { useInteractable } from "../../../experience/interact";
import { addWarmSource } from "../../../experience/lightSources";
import { lambert } from "../../../experience/materials";
import { emit } from "../../../experience/state";
import { registerGlow } from "../../../experience/theme";
import { merge, piece } from "../../../kit/geometry";
import { Halos } from "../props/Halos";
import { SignFace } from "../props/Signpost";
import { COLORS, CV_DESK, CV_KIOSK, height } from "../layout";

const WOOD = "#c58a55";
const WOOD_DARK = "#7d5233";
const CREAM = "#f6ead6";
const INK = "#a9a3b6";
const STONE = "#cdbfa6";
const IRON = "#3a3f4a";

const cube = (size, color, position, rotation) => piece(new THREE.BoxGeometry(...size), { color, position, rotation });
const moved = (parts, position, rotation = [0, 0, 0]) => {
 const matrix = new THREE.Matrix4().compose(new THREE.Vector3(...position), new THREE.Quaternion().setFromEuler(new THREE.Euler(...rotation)), new THREE.Vector3(1, 1, 1));
 return parts.map((part) => part.applyMatrix4(matrix));
};

const LINES = [0.7, 0.62, 0.7, 0.5, 0.7, 0.66, 0.38];
const BOOKS = [
 { size: [0.4, 0.08, 0.28], color: "#3f6fb5", turn: 0.12 },
 { size: [0.36, 0.07, 0.26], color: "#c9573c", turn: -0.2 },
 { size: [0.3, 0.06, 0.22], color: "#e8c04a", turn: 0.35 },
];
const BOARD = { at: [-0.12, 1.5, -0.2], tilt: [-0.42, 0, 0] };

// La mesa entera son tres mallas: la madera, los papeles (sin nieve, para que se vea que es un documento escrito) y el suelo
function createDesk() {
 const lampX = CV_DESK.lamp[0], lampZ = CV_DESK.lamp[2];
 return merge([
  cube([2.3, 0.09, 1], WOOD, [0, 0.86, 0]),
  cube([2.06, 0.14, 0.06], WOOD_DARK, [0, 0.76, 0.4]),
  ...[-1, 1].flatMap((side) => [-1, 1].map((deep) => cube([0.12, 0.82, 0.12], WOOD_DARK, [side * 1.02, 0.41, deep * 0.38]))),
  cube([1.3, 0.44, 0.04], WOOD_DARK, [0, 0.5, 0.47]),
  ...moved([cube([1.6, 1.32, 0.06], WOOD), ...[-1, 1].map((side) => cube([0.07, 1.4, 0.09], WOOD_DARK, [side * 0.8, 0, 0])), cube([1.67, 0.08, 0.16], WOOD_DARK, [0, -0.68, 0.05])], BOARD.at, BOARD.tilt),
  cube([0.07, 0.6, 0.07], WOOD_DARK, [-0.12, 1.16, -0.44], [0.5, 0, 0]),
  ...BOOKS.map((book, i) => cube(book.size, book.color, [0.78, 0.945 + i * 0.075, 0.2], [0, book.turn, 0])),
  piece(new THREE.CylinderGeometry(0.07, 0.06, 0.13, 8), { color: "#e8e2d6", position: [-0.86, 0.96, 0.24] }),
  piece(new THREE.CylinderGeometry(0.035, 0.045, 1.2, 6), { color: IRON, position: [lampX, 1.5, lampZ - 0.5] }),
  cube([0.05, 0.05, 0.56], IRON, [lampX, 2.1, lampZ - 0.24]),
  piece(new THREE.ConeGeometry(0.24, 0.24, 8), { color: COLORS.cv, position: [lampX, CV_DESK.lamp[1] + 0.1, lampZ] }),
 ]);
}

function createPapers() {
 const sheet = [
  cube([0.84, 1.14, 0.014], CREAM),
  cube([0.7, 0.11, 0.012], CV.file ? COLORS.cv : INK, [0, 0.43, 0.008]),
  ...LINES.map((wide, i) => cube([wide, 0.045, 0.012], INK, [-0.35 + wide / 2, 0.25 - i * 0.105, 0.008])),
  ...[-0.34, 0.34].map((side) => piece(new THREE.IcosahedronGeometry(0.035, 0), { color: "#d8452f", position: [side, 0.52, 0.02] })),
 ];
 const note = [
  cube([0.42, 0.5, 0.012], "#efe1c6"),
  ...[0.3, 0.24, 0.3].map((wide, i) => cube([wide, 0.04, 0.012], INK, [-0.15 + wide / 2, 0.12 - i * 0.1, 0.008])),
  piece(new THREE.IcosahedronGeometry(0.032, 0), { color: "#3f6fb5", position: [0, 0.2, 0.02] }),
 ];
 return merge(moved([...moved(sheet, [-0.3, 0, 0.036]), ...moved(note, [0.47, 0.22, 0.036], [0, 0, -0.07])], BOARD.at, BOARD.tilt));
}

export function CvDesk() {
 const { x, z } = CV_KIOSK;
 const y = height(x, z);
 const lamp = useMemo(() => ({ x: x + CV_DESK.lamp[0], y: y + CV_DESK.lamp[1], z: z + CV_DESK.lamp[2] }), [x, y, z]);
 const models = useMemo(
  () => ({
   desk: createDesk(),
   papers: createPapers(),
   floor: new THREE.CylinderGeometry(CV_DESK.floor, CV_DESK.floor + 0.1, 0.08, 10),
   wood: lambert(),
   paper: lambert({ userData: { snow: 0 } }),
   stone: lambert({ vertexColors: false, color: STONE, userData: { snow: 0.55 } }),
  }),
  [],
 );
 useEffect(() => () => Object.values(models).forEach((one) => one.dispose()), [models]);
 const bulb = useMemo(() => new THREE.MeshLambertMaterial({ color: "#000000", emissive: "#ffd9a0" }), []);
 useEffect(() => {
  const stop = [registerGlow(bulb, 0.5, 1.3), addWarmSource({ ...lamp, y: lamp.y - 0.2, reach: 7, power: 1.25, flicker: 0.02, color: "#ffcf8f" })];
  return () => {
   stop.forEach((off) => off());
   bulb.dispose();
  };
 }, [bulb, lamp]);
 const click = useInteractable({ position: { x, z: z + 1.2 }, radius: 3, height: 2.9, hint: "Ver el CV", anywhere: true, action: () => emit("open", { ...cvCard(), at: { x, y: 1.5, z, distance: 0.6 } }) });
 return (
  <>
   <group name="mesa del CV" userData={{ rests: 0 }} position={[x, 0, z]} {...click}>
    <mesh position-y={0.04} geometry={models.floor} material={models.stone} receiveShadow />
    <mesh geometry={models.desk} material={models.wood} castShadow />
    <mesh geometry={models.papers} material={models.paper} />
    <SignFace text="CV" icon="cv" width={1.24} position={[0, 0.5, 0.494]} />
    <mesh position={CV_DESK.lamp} material={bulb}>
     <icosahedronGeometry args={[0.085, 0]} />
    </mesh>
   </group>
   <Halos points={[[lamp.x, lamp.y, lamp.z]]} size={1.5} color="#ffcf8f" night={0.5} />
  </>
 );
}

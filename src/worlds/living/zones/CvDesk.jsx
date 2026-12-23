import { useEffect, useMemo } from "react";
import * as THREE from "three";
import { CV, cvCard } from "../../../content/cv";
import { useInteractable } from "../../../experience/interact";
import { addWarmSource } from "../../../experience/lightSources";
import { emit } from "../../../experience/state";
import { registerGlow } from "../../../experience/theme";
import { Halos } from "../props/Halos";
import { SignFace } from "../props/Signpost";
import { COLORS, CV_DESK, CV_KIOSK, height } from "../layout";

const WOOD = "#c58a55";
const WOOD_DARK = "#7d5233";
const CREAM = "#f6ead6";
const INK = "#a9a3b6";
const STONE = "#cdbfa6";
const IRON = "#3a3f4a";

const Flat = ({ color, snow }) => <meshLambertMaterial color={color} flatShading userData={snow === undefined ? undefined : { snow }} />;
const Block = ({ size, color, snow, ...props }) => (
 <mesh castShadow {...props}>
  <boxGeometry args={size} />
  <Flat color={color} snow={snow} />
 </mesh>
);

const LINES = [0.7, 0.62, 0.7, 0.5, 0.7, 0.66, 0.38];
const BOOKS = [
 { size: [0.4, 0.08, 0.28], color: "#3f6fb5", turn: 0.12 },
 { size: [0.36, 0.07, 0.26], color: "#c9573c", turn: -0.2 },
 { size: [0.3, 0.06, 0.22], color: "#e8c04a", turn: 0.35 },
];

// El documento va sin nieve y con sus renglones dibujados: de lejos se tiene que ver que es un papel escrito y no una jardinera más
function Sheet() {
 return (
  <group position-z={0.036}>
   <Block size={[0.84, 1.14, 0.014]} color={CREAM} snow={0} castShadow={false} />
   <Block size={[0.7, 0.11, 0.012]} color={CV.file ? COLORS.cv : INK} snow={0} position={[0, 0.43, 0.008]} castShadow={false} />
   {LINES.map((wide, i) => (
    <Block key={i} size={[wide, 0.045, 0.012]} color={INK} snow={0} position={[-0.35 + wide / 2, 0.25 - i * 0.105, 0.008]} castShadow={false} />
   ))}
   {[-0.34, 0.34].map((side) => (
    <mesh key={side} position={[side, 0.52, 0.02]}>
     <icosahedronGeometry args={[0.035, 0]} />
     <Flat color="#d8452f" snow={0} />
    </mesh>
   ))}
  </group>
 );
}

export function CvDesk() {
 const { x, z } = CV_KIOSK;
 const y = height(x, z);
 const lamp = useMemo(() => ({ x: x + CV_DESK.lamp[0], y: y + CV_DESK.lamp[1], z: z + CV_DESK.lamp[2] }), [x, y, z]);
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
    <mesh position-y={0.04} receiveShadow>
     <cylinderGeometry args={[CV_DESK.floor, CV_DESK.floor + 0.1, 0.08, 10]} />
     <Flat color={STONE} snow={0.55} />
    </mesh>
    <Block size={[2.3, 0.09, 1]} color={WOOD} position={[0, 0.86, 0]} />
    <Block size={[2.06, 0.14, 0.06]} color={WOOD_DARK} position={[0, 0.76, 0.4]} />
    {[-1, 1].flatMap((side) => [-1, 1].map((deep) => <Block key={`${side}${deep}`} size={[0.12, 0.82, 0.12]} color={WOOD_DARK} position={[side * 1.02, 0.41, deep * 0.38]} />))}
    <group position={[0, 0.5, 0.47]}>
     <Block size={[1.3, 0.44, 0.04]} color={WOOD_DARK} castShadow={false} />
     <SignFace text="CV" icon="cv" width={1.24} position-z={0.024} />
    </group>
    <group position={[-0.12, 1.5, -0.2]} rotation-x={-0.42}>
     <Block size={[1.6, 1.32, 0.06]} color={WOOD} />
     {[-1, 1].map((side) => (
      <Block key={side} size={[0.07, 1.4, 0.09]} color={WOOD_DARK} position={[side * 0.8, 0, 0]} />
     ))}
     <Block size={[1.67, 0.08, 0.16]} color={WOOD_DARK} position={[0, -0.68, 0.05]} />
     <group position-x={-0.3}>
      <Sheet />
     </group>
     <group position={[0.47, 0.22, 0.036]} rotation-z={-0.07}>
      <Block size={[0.42, 0.5, 0.012]} color="#efe1c6" snow={0} castShadow={false} />
      {[0.3, 0.24, 0.3].map((wide, i) => (
       <Block key={i} size={[wide, 0.04, 0.012]} color={INK} snow={0} position={[-0.15 + wide / 2, 0.12 - i * 0.1, 0.008]} castShadow={false} />
      ))}
      <mesh position={[0, 0.2, 0.02]}>
       <icosahedronGeometry args={[0.032, 0]} />
       <Flat color="#3f6fb5" snow={0} />
      </mesh>
     </group>
    </group>
    <Block size={[0.07, 0.6, 0.07]} color={WOOD_DARK} position={[-0.12, 1.16, -0.44]} rotation-x={0.5} />
    {BOOKS.map((book, i) => (
     <Block key={i} size={book.size} color={book.color} position={[0.78, 0.945 + i * 0.075, 0.2]} rotation-y={book.turn} />
    ))}
    <mesh position={[-0.86, 0.96, 0.24]} castShadow>
     <cylinderGeometry args={[0.07, 0.06, 0.13, 8]} />
     <Flat color="#e8e2d6" />
    </mesh>
    <mesh position={[CV_DESK.lamp[0], 1.5, CV_DESK.lamp[2] - 0.5]} castShadow>
     <cylinderGeometry args={[0.035, 0.045, 1.2, 6]} />
     <Flat color={IRON} />
    </mesh>
    <Block size={[0.05, 0.05, 0.56]} color={IRON} position={[CV_DESK.lamp[0], 2.1, CV_DESK.lamp[2] - 0.24]} />
    <mesh position={[CV_DESK.lamp[0], CV_DESK.lamp[1] + 0.1, CV_DESK.lamp[2]]} castShadow>
     <coneGeometry args={[0.24, 0.24, 8, 1, true]} />
     <meshLambertMaterial color={COLORS.cv} flatShading side={THREE.DoubleSide} />
    </mesh>
    <mesh position={CV_DESK.lamp} material={bulb}>
     <icosahedronGeometry args={[0.085, 0]} />
    </mesh>
   </group>
   <Halos points={[[lamp.x, lamp.y, lamp.z]]} size={1.5} color="#ffcf8f" night={0.5} />
  </>
 );
}

import { useEffect, useMemo } from "react";
import { withSeeThrough } from "../../../experience/environment/seeThrough";
import * as THREE from "three";
import { lambert } from "../../../experience/materials";
import { createSignTexture } from "../../../experience/textures";
import { registerGlow } from "../../../experience/theme";
import { limb, merge, piece } from "../kit/geometry";
import { ROCK, WOOD } from "../kit/palette";
import { SIGNPOSTS, SIGN_SPAN, height } from "../layout";
import { Halos } from "./Halos";

const BOARD = { width: 2.36, height: 0.8, y: 1.66, tilt: -0.3, depth: 0.08 };
const LAMP = [0, BOARD.y + BOARD.height / 2 + 0.2, 0.36];
const IRON = "#2c2f36";
export const SIGN_RATIO = 1024 / 330;

function createFrame() {
 const tilted = (geometry, options, y, z = 0) => {
  const part = piece(geometry, { ...options, position: [options.position?.[0] ?? 0, y, z] });
  part.translate(0, -BOARD.y, 0).rotateX(BOARD.tilt).translate(0, BOARD.y, 0);
  return part;
 };
 return merge([
  ...[-1, 1].flatMap((side) => [
   piece(limb(0.085, 0.07, 2.18, 6), { bottom: WOOD.dark, top: WOOD.mid, vary: 0.08, position: [side * SIGN_SPAN, 0, -0.05] }),
   piece(new THREE.CylinderGeometry(0.16, 0.22, 0.2, 6), { bottom: ROCK.dark, top: ROCK.light, position: [side * SIGN_SPAN, 0.1, -0.05] }),
  ]),
  tilted(new THREE.BoxGeometry(BOARD.width, BOARD.height, BOARD.depth), { bottom: "#e9d3a6", top: "#f6e7c4", vary: 0.03 }, BOARD.y, 0.05),
  tilted(new THREE.BoxGeometry(BOARD.width + 0.2, 0.09, 0.2), { color: WOOD.dark }, BOARD.y + BOARD.height / 2 + 0.03, 0.05),
  tilted(new THREE.BoxGeometry(BOARD.width + 0.08, 0.06, 0.13), { color: WOOD.dark }, BOARD.y - BOARD.height / 2 - 0.02, 0.05),
  piece(new THREE.BoxGeometry(0.04, 0.04, 0.42), { color: IRON, position: [0, LAMP[1] + 0.06, LAMP[2] - 0.2], rotation: [0.25, 0, 0] }),
  piece(new THREE.ConeGeometry(0.12, 0.13, 6), { color: IRON, position: [LAMP[0], LAMP[1] + 0.03, LAMP[2]], rotation: [-0.5, 0, 0] }),
 ]);
}

export function SignFace({ text, icon, width = BOARD.width - 0.06, night = 0.62, ...props }) {
 const texture = useMemo(() => createSignTexture(text, icon), [text, icon]);
 const material = useMemo(() => withSeeThrough(lambert({ map: texture, emissive: "#ffe2b0", emissiveMap: texture, vertexColors: false, flatShading: false }), { whole: true }), [texture]);
 useEffect(() => {
  const stop = registerGlow(material, 0.12, night);
  return () => {
   stop();
   texture.dispose();
   material.dispose();
  };
 }, [texture, material, night]);
 return (
  <mesh material={material} {...props}>
   <planeGeometry args={[width, width / SIGN_RATIO]} />
  </mesh>
 );
}

export function Signposts() {
 const frame = useMemo(createFrame, []);
 const material = useMemo(() => withSeeThrough(lambert(), { whole: true }), []);
 const glass = useMemo(() => new THREE.MeshLambertMaterial({ color: "#000000", emissive: "#ffc878" }), []);
 useEffect(() => {
  const stop = registerGlow(glass, 0.5, 1.3);
  return () => {
   stop();
   frame.dispose();
   material.dispose();
   glass.dispose();
  };
 }, [frame, material, glass]);
 const lamps = useMemo(
  () =>
   SIGNPOSTS.map((sign) => {
    const at = new THREE.Vector3(...LAMP).multiplyScalar(sign.scale ?? 1).applyAxisAngle(new THREE.Vector3(0, 1, 0), sign.turn);
    return [sign.x + at.x, height(sign.x, sign.z) + at.y, sign.z + at.z];
   }),
  [],
 );
 return (
  <>
   {SIGNPOSTS.map((sign, i) => (
    <group key={i} position={[sign.x, height(sign.x, sign.z), sign.z]} rotation-y={sign.turn} scale={sign.scale ?? 1}>
     <mesh name={`poste de ${sign.text}`} userData={{ rests: 0 }} geometry={frame} material={material} castShadow />
     <group position={[0, BOARD.y, 0]} rotation-x={BOARD.tilt}>
      <SignFace text={sign.text} icon={sign.icon} width={BOARD.width - 0.06} position-z={0.05 + BOARD.depth / 2 + 0.004} />
     </group>
     <mesh position={LAMP} material={glass}>
      <sphereGeometry args={[0.06, 6, 4]} />
     </mesh>
    </group>
   ))}
   <Halos points={lamps} size={0.9} night={0.5} />
  </>
 );
}

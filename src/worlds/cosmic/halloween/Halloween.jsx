import { useEffect, useMemo } from "react";
import * as THREE from "three";
import { STILL } from "../../../experience/effects/billboards";
import { Ghosts } from "../../halloween/Ghosts";
import { HauntSounds } from "../../halloween/HalloweenSounds";
import { Treats } from "../../halloween/Treats";
import { SPOTS, treatColliders } from "../../halloween/spots";
import { PAINT, wardrobe } from "../alien";
import cosmic, { PATHS, ground } from "../layout";
import { glassy, solid } from "../materials";
import { createSpaceSuit } from "./suit";

PAINT.Purple = "#eceef4";
cosmic.colliders.push(...treatColliders("cosmic"));

function SpaceSuit() {
 const model = useMemo(createSpaceSuit, []);
 const material = useMemo(() => ({ suit: solid({ flatShading: false }), strip: solid({ color: "#fff1c9", vertexColors: false, emissive: "#ffdf9a", emissiveIntensity: 0.55 }), bubble: glassy("#d6f6ff", { body: 0.03, rim: 0.34 }) }), []);
 useEffect(() => () => [...Object.values(model), ...Object.values(material)].forEach((one) => one.dispose()), [model, material]);
 return (
  <group name="disfraz de astronauta">
   <mesh geometry={model.suit} material={material.suit} castShadow />
   <mesh geometry={model.strip} material={material.strip} />
   <mesh geometry={model.bubble} material={material.bubble} renderOrder={4} />
  </group>
 );
}
wardrobe.Wears = SpaceSuit;

export default function Halloween() {
 return (
  <>
   <Treats world="cosmic" spots={SPOTS.cosmic} height={ground} />
   {!STILL && (
    <>
     <Ghosts name="fantasmas voladores" routes={PATHS} count={3} height={ground} alien />
     <Ghosts name="fantasmas a pie" routes={PATHS} count={2} height={ground} walks alien />
    </>
   )}
   <HauntSounds />
  </>
 );
}

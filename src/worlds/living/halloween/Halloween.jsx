import { useEffect } from "react";
import * as THREE from "three";
import { uniforms } from "../../../experience/theme";
import { STILL } from "../../../experience/effects/billboards";
import { Ghosts } from "../../halloween/Ghosts";
import { HalloweenSounds } from "../../halloween/HalloweenSounds";
import { PUMPKIN } from "../../halloween/pumpkin";
import { Pumpkins } from "../../halloween/Pumpkins";
import { Restless } from "../../halloween/Restless";
import { restlessColliders } from "../../halloween/furniture";
import { Treats } from "../../halloween/Treats";
import { SPOTS, treatColliders } from "../../halloween/spots";
import { windowLight } from "../buildings/useModel";
import { PATHS, height, living } from "../layout";
import { DOORSTEPS, RESTLESS } from "./places";

const ORANGE = new THREE.Color().setRGB(1.25, 0.4, 0.07);
const CANDLE = { power: 0.4 };

living.colliders.push(...DOORSTEPS.map((one) => ({ x: one.x, z: one.z, r: PUMPKIN.radius * 0.8 * one.scale })), ...treatColliders("living"), ...restlessColliders(RESTLESS));

export default function Halloween() {
 useEffect(() => {
  const before = windowLight.value.clone();
  windowLight.value.copy(ORANGE);
  return () => windowLight.value.copy(before);
 }, []);
 return (
  <>
   <Pumpkins name="calabaza de la puerta" items={DOORSTEPS} level={uniforms.uGlow} light={CANDLE} />
   <Treats world="living" spots={SPOTS.living} height={height} />
   {!STILL && (
    <>
     <Ghosts name="fantasmas voladores" routes={PATHS} count={3} height={height} />
     <Ghosts name="fantasmas a pie" routes={PATHS} count={2} height={height} walks />
     <Restless {...RESTLESS} />
    </>
   )}
   <HalloweenSounds wind={0.05} thunder={0.16} />
  </>
 );
}

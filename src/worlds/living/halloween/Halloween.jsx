import { useEffect } from "react";
import * as THREE from "three";
import { uniforms } from "../../../experience/theme";
import { HalloweenSounds } from "../../halloween/HalloweenSounds";
import { PUMPKIN } from "../../halloween/pumpkin";
import { Pumpkins } from "../../halloween/Pumpkins";
import { Treats } from "../../halloween/Treats";
import { SPOTS, treatColliders } from "../../halloween/spots";
import { windowLight } from "../buildings/useModel";
import { height, living } from "../layout";
import { DOORSTEPS } from "./places";

const ORANGE = new THREE.Color().setRGB(1.25, 0.4, 0.07);
const CANDLE = { power: 0.4 };

living.colliders.push(...DOORSTEPS.map((one) => ({ x: one.x, z: one.z, r: PUMPKIN.radius * 0.8 * one.scale })), ...treatColliders("living"));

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
   <HalloweenSounds wind={0.05} thunder={0.16} />
  </>
 );
}

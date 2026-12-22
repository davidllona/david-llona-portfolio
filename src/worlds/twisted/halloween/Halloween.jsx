import { useEffect } from "react";
import * as THREE from "three";
import { STILL } from "../../../experience/effects/billboards";
import { player } from "../../../experience/state";
import { Ghosts } from "../../halloween/Ghosts";
import { HalloweenSounds } from "../../halloween/HalloweenSounds";
import { PUMPKIN } from "../../halloween/pumpkin";
import { Pumpkins } from "../../halloween/Pumpkins";
import { Restless } from "../../halloween/Restless";
import { restlessColliders } from "../../halloween/furniture";
import { Treats } from "../../halloween/Treats";
import { SPOTS, treatColliders } from "../../halloween/spots";
import { doorway } from "../doorway";
import twisted, { height } from "../layout";
import { mist } from "../mist";
import { HauntedDoor } from "./HauntedDoor";
import { MoonBats } from "./MoonBats";
import { CARVED, RESTLESS, ROUTES } from "./places";

const MIST = { level: 0.95, tint: new THREE.Color("#58966a") };
const WAKE = { near: 5.2, rate: 2.6 };
const CANDLE = { power: 0.5 };

twisted.colliders.push(...CARVED.map((one) => ({ x: one.x, z: one.z, r: PUMPKIN.radius * 0.8 * one.scale })), ...treatColliders("twisted"), ...restlessColliders(RESTLESS));
if (!STILL) doorway.Haunt = HauntedDoor;

const wake = (item, dt) => {
 const near = !player.hidden && Math.hypot(player.position.x - item.x, player.position.z - item.z) < WAKE.near ? 1 : 0;
 const next = item.lit + (near - item.lit) * (1 - Math.exp(-dt * WAKE.rate));
 item.lit = Math.abs(near - next) < 0.004 ? near : next;
};

export default function Halloween() {
 useEffect(() => {
  const before = { level: mist.level.value, tint: mist.tint.value.clone() };
  mist.level.value = MIST.level;
  mist.tint.value.copy(MIST.tint);
  return () => {
   mist.level.value = before.level;
   mist.tint.value.copy(before.tint);
  };
 }, []);
 return (
  <>
   <Pumpkins name="calabaza tallada" items={CARVED} light={CANDLE} onFrame={wake} />
   <Treats world="twisted" spots={SPOTS.twisted} height={height} />
   {!STILL && (
    <>
     <MoonBats />
     <Ghosts name="fantasmas voladores" routes={ROUTES} count={5} height={height} />
     <Ghosts name="fantasmas a pie" routes={ROUTES} count={3} height={height} walks />
     <Restless {...RESTLESS} />
    </>
   )}
   <HalloweenSounds bats={STILL} />
  </>
 );
}

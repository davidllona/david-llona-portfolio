import { Staged } from "../Staged";
import { AlienSky } from "./AlienSky";
import { Arcade } from "./Arcade";
import { Arrival } from "./Arrival";
import { CosmicSounds } from "./CosmicSounds";
import { DriveIn } from "./DriveIn";
import { Geysers } from "./Geysers";
import { Growth } from "./Growth";
import { Helmet } from "./Helmet";
import { LabScene } from "./LabScene";
import cosmic from "./layout";
import { Orbit } from "./Orbit";
import { Terrain } from "./Terrain";
import { Visitor } from "./Visitor";

cosmic.woodyWears = Helmet;
cosmic.woodyPetBack = true;

export default function CosmicScene({ onBuilt }) {
 return (
  <Staged onDone={onBuilt}>
   <AlienSky />
   <Terrain />
   <LabScene />
   <DriveIn />
   <Arcade />
   <Growth />
   <Geysers />
   <Visitor />
   <CosmicSounds />
   <Arrival />
   <Orbit />
  </Staged>
 );
}

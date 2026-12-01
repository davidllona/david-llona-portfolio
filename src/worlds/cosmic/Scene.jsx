import { Staged } from "../Staged";
import { AlienSky } from "./AlienSky";
import { CosmicSounds } from "./CosmicSounds";
import { Growth } from "./Growth";
import { Helmet } from "./Helmet";
import { LabScene } from "./LabScene";
import cosmic from "./layout";
import { Orbit } from "./Orbit";
import { Terrain } from "./Terrain";

cosmic.woodyWears = Helmet;
cosmic.woodyPetBack = true;

export default function CosmicScene({ onBuilt }) {
 return (
  <Staged onDone={onBuilt}>
   <AlienSky />
   <Terrain />
   <LabScene />
   <Growth />
   <CosmicSounds />
   <Orbit />
  </Staged>
 );
}

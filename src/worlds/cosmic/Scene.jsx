import { useEffect, useState } from "react";
import { season } from "../../game/season";
import { Staged } from "../Staged";
import { AlienSky } from "./AlienSky";
import { Arcade } from "./Arcade";
import { Arrival } from "./Arrival";
import { Circuit } from "./circuit/Circuit";
import { ConsoleCorner } from "./ConsoleCorner";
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
import { Winks } from "./winks/Winks";

cosmic.woodyWears = Helmet;
cosmic.woodyPetBack = true;

const festive = season?.worlds.includes("cosmic") ? season.decor.cosmic?.() : null;

export default function CosmicScene({ onBuilt, quality }) {
 const [Decor, setDecor] = useState(null);
 useEffect(() => {
  festive?.then((decor) => setDecor(() => decor.default));
 }, []);
 return (
  <Staged onDone={onBuilt}>
   <AlienSky />
   <Terrain />
   <LabScene />
   <DriveIn quality={quality} />
   <Arcade />
   <Circuit />
   <ConsoleCorner />
   <Growth />
   <Geysers />
   <Visitor />
   <CosmicSounds />
   <Arrival />
   <Orbit />
   <Winks />
   {Decor && <Decor />}
  </Staged>
 );
}

import { useEffect, useRef, useState } from "react";
import { isHalloween, loadDecor } from "../../game/season";
import { Staged } from "../Staged";
import { busy } from "../stagingQueue";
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

// La escafandra no cabe debajo de la sábana de fantasma
cosmic.woodyWears = isHalloween ? null : Helmet;
cosmic.woodyPetBack = true;

const decor = loadDecor("cosmic");

export default function CosmicScene({ onBuilt, quality }) {
 const [layers, setLayers] = useState(null);
 const working = useRef(null);
 useEffect(() => {
  let live = true;
  working.current = busy();
  decor.then((found) => live && setLayers(found));
  return () => {
   live = false;
   working.current();
  };
 }, []);
 useEffect(() => {
  if (layers) working.current?.();
 }, [layers]);
 if (!layers) return null;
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
   {layers.map((Layer, i) => (
    <Layer key={i} quality={quality} />
   ))}
  </Staged>
 );
}

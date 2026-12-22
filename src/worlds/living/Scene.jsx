import { Court } from "./Court";
import { Fauna } from "./Fauna";
import { Flora } from "./Flora";
import { Grass } from "./flora/Grass";
import { Space } from "./Space";
import { Terrain } from "./Terrain";
import { Zones } from "./Zones";
import { useEffect, useRef, useState } from "react";
import { Staged } from "../Staged";
import { breathe, busy } from "../stagingQueue";
import { prepareTerrain } from "./terrainData";
import { loadDecor } from "../../game/season";

const decor = loadDecor("living");

export default function LivingScene({ quality, onBuilt }) {
 const [terrain, setTerrain] = useState(false);
 const [layers, setLayers] = useState([]);
 const working = useRef(null);
 useEffect(() => {
  let live = true;
  working.current = busy();
  // El suelo se pinta después: la estación le cambia el color a la hierba
  decor.then(async (found) => {
   if (!live) return;
   setLayers(found);
   await prepareTerrain(breathe);
   if (live) setTerrain(true);
  });
  return () => {
   live = false;
   working.current();
  };
 }, []);
 useEffect(() => {
  if (terrain) working.current?.();
 }, [terrain]);
 if (!terrain) return null;
 return (
  <Staged onDone={onBuilt}>
   <Terrain />
   <Grass quality={quality} />
   <Flora />
   <Zones />
   <Court />
   <Fauna />
   <Space />
   {layers.map((Layer, i) => (
    <Layer key={i} quality={quality} />
   ))}
  </Staged>
 );
}

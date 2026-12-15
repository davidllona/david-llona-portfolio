import { Court } from "./Court";
import { Fauna } from "./Fauna";
import { Flora } from "./Flora";
import { Grass } from "./flora/Grass";
import { Space } from "./Space";
import { Terrain } from "./Terrain";
import { Zones } from "./Zones";
import { useEffect, useRef, useState } from "react";
import { breathe, busy, Staged } from "../Staged";
import { prepareTerrain } from "./terrainData";
import { season } from "../../game/season";

// Los decorados de temporada (la nieve) cambian los materiales al compilarlos: el módulo tiene que estar cargado antes de que se construya el mundo
const festive = season?.worlds.includes("living") ? season.decor.living?.() : null;

export default function LivingScene({ quality, onBuilt }) {
 const [terrain, setTerrain] = useState(false);
 const [Decor, setDecor] = useState(null);
 const working = useRef(null);
 useEffect(() => {
  let live = true;
  working.current = busy();
  Promise.all([prepareTerrain(breathe), festive]).then(([, decor]) => {
   if (!live) return;
   if (decor) setDecor(() => decor.default);
   setTerrain(true);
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
   {Decor && <Decor quality={quality} />}
  </Staged>
 );
}

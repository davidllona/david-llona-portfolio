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
import { christmas } from "../../game/season";

// La nieve cambia los materiales al compilarlos: el módulo tiene que estar cargado antes de que se construya el mundo
const festive = christmas ? import("./christmas/Christmas") : null;

export default function LivingScene({ quality, onBuilt }) {
 const [terrain, setTerrain] = useState(false);
 const [Christmas, setChristmas] = useState(null);
 const working = useRef(null);
 useEffect(() => {
  let live = true;
  working.current = busy();
  Promise.all([prepareTerrain(breathe), festive]).then(([, season]) => {
   if (!live) return;
   if (season) setChristmas(() => season.default);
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
   {Christmas && <Christmas quality={quality} />}
  </Staged>
 );
}

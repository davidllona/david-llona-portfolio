import { Suspense, lazy, useEffect, useRef, useState } from "react";
import { loadDecor, newYearsEve } from "../../game/season";
import { Fireflies } from "../../experience/effects/Fireflies";
import { Staged } from "../Staged";
import { breathe, busy } from "../stagingQueue";
import { Bench } from "./Bench";
import { Buildings } from "./Buildings";
import { CollarLantern } from "./CollarLantern";
import { Details } from "./Details";
import { FarScene } from "./FarScene";
import { Fixtures } from "./Fixtures";
import { Flora } from "./Flora";
import { prepareGround } from "./ground";
import { House } from "./House";
import { Bats, Leaves, ShootingStars } from "./Life";
import { CanisMajor } from "./CanisMajor";
import { TwistedSounds } from "./TwistedSounds";
import { Drops, Smoke } from "./Details";
import { FIREFLIES, LEVELS, SPRING, WATERFALLS, height } from "./layout";
import twisted from "./layout";
import { Night } from "./Night";
import { Quest } from "./ClockQuest";
import { Space } from "./Space";
import { Midnight } from "./Midnight";
import { RecordPlayer } from "./RecordPlayer";
import { Stops } from "./StopsScene";
import { Structures } from "./Structures";
import { Terrain } from "./Terrain";

twisted.woodyWears = CollarLantern;
const BUBBLING = [[SPRING.x, LEVELS[SPRING.level] - 0.14, SPRING.z]];
const SWARM = FIREFLIES.map((one) => [one.x, height(one.x, one.z) + one.lift, one.z, one.phase]);
const FOAM = WATERFALLS.map((fall) => [fall.x, fall.to + 0.15, fall.z]);
const NewYear = newYearsEve ? lazy(() => import("./newYear/NewYear")) : null;

const decor = loadDecor("twisted");

export default function TwistedScene({ onBuilt, quality }) {
 const [layers, setLayers] = useState([]);
 const [ground, setGround] = useState(false);
 const working = useRef(null);
 useEffect(() => {
  let live = true;
  working.current = busy();
  Promise.all([decor, prepareGround(breathe)]).then(([found]) => {
   if (!live) return;
   setLayers(found);
   setGround(true);
  });
  return () => {
   live = false;
   working.current();
  };
 }, []);
 useEffect(() => {
  if (ground) working.current?.();
 }, [ground]);
 if (!ground) return null;
 return (
  <Staged onDone={onBuilt}>
   <Night />
   <Terrain />
   <FarScene />
   <Structures />
   <Buildings />
   <House />
   <Flora />
   <Fixtures />
   <Details />
   <Fireflies points={SWARM} />
   <Bats />
   <Leaves />
   <ShootingStars />
   <Smoke name="espuma de las cascadas" sources={FOAM} color="#5fe0da" speed={0.5} rise={0.7} size={1.0} opacity={0.34} puffs={9} additive spread={0.6} />
   <Smoke name="niebla de las cascadas" sources={FOAM} color="#8fb4c6" speed={0.16} rise={2.2} size={2.6} opacity={0.2} puffs={6} spread={1.3} />
   <Drops sources={FOAM} />
   <Drops name="borbotones del manantial" sources={BUBBLING} count={7} reach={0.45} jump={0.32} speed={0.7} size={0.07} />
   <Stops />
   <RecordPlayer />
   <Bench />
   <Midnight />
   <CanisMajor />
   <Quest />
   <TwistedSounds />
   {layers.map((Layer, i) => (
    <Layer key={i} quality={quality} />
   ))}
   {NewYear && (
    <Suspense fallback={null}>
     <NewYear />
    </Suspense>
   )}
   <Space />
  </Staged>
 );
}

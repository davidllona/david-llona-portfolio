import { Suspense, useEffect } from "react";
import { SCATTER, living } from "../layout";
import { ChristmasSounds } from "./ChristmasSounds";
import { ChristmasLights } from "./Lights";
import { SantaFlyby } from "./Santa";
import { SledRun } from "./Sled";
import { relight } from "../seasons/look";
import { Snowfall } from "./Snowfall";
import { ChristmasTree } from "./Tree";
import { TREE } from "./places";
import { onTrack } from "./track";
import { uSnow } from "../../../experience/environment/snowCover";
import { WINTER } from "./snow";

relight(WINTER);
const footing = living.surface;
living.surface = (x, z) => {
 const kind = footing(x, z);
 return kind === "wood" || kind === "water" ? kind : "snow";
};
living.colliders.push({ x: TREE.x, z: TREE.z, r: TREE.solid });
const offTrack = (list) => list.filter((item) => !onTrack(item.x, item.z));
for (const key of ["bushes", "shrubs", "ferns", "mushrooms", "clover", "pebbles", "reeds", "flowers"]) SCATTER[key] = offTrack(SCATTER[key]);
SCATTER.tufts.seed = offTrack(SCATTER.tufts.seed);
for (const kind of Object.keys(SCATTER.flowersByKind)) SCATTER.flowersByKind[kind] = offTrack(SCATTER.flowersByKind[kind]);

export default function Christmas({ quality }) {
 useEffect(() => {
  uSnow.value = 1;
  return () => {
   uSnow.value = 0;
  };
 }, []);
 return (
  <>
   <Snowfall quality={quality} />
   <ChristmasSounds />
   <ChristmasLights />
   <Suspense fallback={null}>
    <ChristmasTree />
    <SledRun />
    <SantaFlyby />
   </Suspense>
  </>
 );
}

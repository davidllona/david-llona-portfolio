import { Suspense, useEffect } from "react";
import { SCATTER, SIGN_SPAN, SLED_ROUTE, SLED_SIGN, living } from "../layout";
import { Signposts } from "../props/Signpost";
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
// El trineo solo está en Navidad: su cartel, y el sitio al que lleva Woody desde «Ir a…», se ponen con él
const across = { x: Math.cos(SLED_SIGN.turn) * SIGN_SPAN, z: -Math.sin(SLED_SIGN.turn) * SIGN_SPAN };
living.colliders.push({ x: SLED_SIGN.x - across.x, z: SLED_SIGN.z - across.z, bx: SLED_SIGN.x + across.x, bz: SLED_SIGN.z + across.z, r: 0.16 });
Object.assign(living.guide.nodes, { "llano-norte": [-18.4, -16.4], trineo: [SLED_ROUTE[0][0] + 1.6, SLED_ROUTE[0][1] + 1.7] });
living.guide.links.push(["pie-rampa", "llano-norte"], ["llano-norte", "trineo"]);
living.guide.places.push({ id: "trineo" });
const SIGNS = [SLED_SIGN];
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
    <Signposts signs={SIGNS} />
    <SantaFlyby />
   </Suspense>
  </>
 );
}

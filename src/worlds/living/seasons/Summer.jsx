import { useEffect, useMemo } from "react";
import { Ambient } from "../../../audio/Ambient";
import { Fireflies } from "../../../experience/effects/Fireflies";
import { amount } from "../../../experience/effects/billboards";
import { theme, uniforms } from "../../../experience/theme";
import { tintLawn } from "../groundColor";
import { randomFrom } from "../../../kit/geometry";
import { FALL } from "../life/fall";
import { SCATTER, WATER_LEVEL, height } from "../layout";
import { uGlitter } from "../water/tide";
import { recolor, relight } from "./look";

tintLawn(-0.012, 0.04, 0.012);
recolor({ cherry: [["#4f9a48", "#a9d86c"], ["#5aa64e", "#b8e07a"]] });
Object.assign(FALL.crowns.cherry, { colors: ["#a9d86c", "#c4e58a"], share: 0.6, petal: false });
FALL.calm = 0.2;
relight({
 day: { hemiSky: "#e8f1ff", sun: "#ffdc98", sunPower: 3.25, fog: "#dcecdd", background: "#dcecdd", skyTop: "#3f98e8", skyHorizon: "#e9f1dc", waterShallow: "#4af2dc", waterDeep: "#0798c8", sunFrom: [-0.3, 0.92, 0.3] },
 dusk: { sun: "#ffb04e", sunPower: 3.3, skyHorizon: "#ffb566" },
});

// [sonido: cigarras de día, bucle de 10-20 s]: falta el archivo; al ponerlo en public/sounds/living/ suena solo
const CICADAS = { file: null, loop: undefined };
const SWARM = { count: 260, colour: [1.9, 2.1, 0.5] };

export default function Summer({ quality }) {
 const points = useMemo(() => {
  const random = randomFrom(0.21), roots = [...SCATTER.bushes, ...SCATTER.trees];
  return Array.from({ length: amount(SWARM.count, quality) }, () => {
   const root = roots[Math.floor(random() * roots.length)], angle = random() * Math.PI * 2, reach = 1.5 + random() * 3;
   const x = root.x + Math.cos(angle) * reach, z = root.z + Math.sin(angle) * reach;
   return [x, Math.max(height(x, z), WATER_LEVEL) + 0.5 + random() * 1.7, z, random() * 100];
  });
 }, [quality]);
 useEffect(() => {
  uGlitter.value = 2.3;
  return () => {
   uGlitter.value = 1;
  };
 }, []);
 return (
  <>
   {points.length > 0 && <Fireflies name="luciérnagas de verano" points={points} color={SWARM.colour} shown={uniforms.uGlow} />}
   <Ambient name="cigarras" file={CICADAS.file} loop={CICADAS.loop} volume={0.07} level={() => Math.max(0, 1 - theme.mix - theme.dusk)} />
  </>
 );
}

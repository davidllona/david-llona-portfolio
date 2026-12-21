import { useEffect, useMemo } from "react";
import { sin, smoothstep } from "three/tsl";
import { Ambient } from "../../../audio/Ambient";
import { Drift } from "../../../experience/effects/Drift";
import { amount } from "../../../experience/effects/billboards";
import { uSnow } from "../../../experience/environment/snowCover";
import { uniforms } from "../../../experience/theme";
// La escarcha es el mismo manto de la nieve de Navidad, pero apenas posado
import "../christmas/snow";
import { FOLIAGE } from "../flora/species";
import { tintLawn } from "../groundColor";
import { FALL } from "../life/fall";
import { relight } from "./look";

const FROST = 0.3;
const SHOWER = { every: 150, share: 0.35 };
const WIND = { file: "audio/navidad/viento.mp3", loop: [0.25, 18.25] };

FOLIAGE.bare = true;
FALL.count = 0;
tintLawn(-0.008, -0.1, 0.015);
relight({
 day: { hemiSky: "#e2ebf8", hemiGround: "#93a598", sun: "#ffeccf", sunPower: 2.6, fog: "#d8e4ea", background: "#d8e4ea", skyTop: "#79aedc", skyHorizon: "#e4ecee", sunFrom: [-0.62, 0.56, 0.5] },
 dusk: { hemiSky: "#d6c6e0", sun: "#ffb48a", fog: "#dfa89c", background: "#dfa89c", skyHorizon: "#f0b09a" },
 night: { fog: "#11264e", background: "#11264e" },
});

export default function Winter({ quality }) {
 // Nieva a ratos: un chaparrón corto y luego un buen rato despejado
 const shower = useMemo(() => smoothstep(1 - SHOWER.share * 2, 1 - SHOWER.share, sin(uniforms.uTime.mul((Math.PI * 2) / SHOWER.every).add(0.5))), []);
 useEffect(() => {
  uSnow.value = FROST;
  return () => {
   uSnow.value = 0;
  };
 }, []);
 return (
  <>
   <Drift name="nieve ligera" count={amount(700, quality)} rise={[-0.35, -0.8]} wind={[0.3, 0.1]} size={[0.03, 0.09]} colors={["#ffffff"]} night={[0.78, 0.84, 1]} opacity={0.9} amount={shower} />
   <Ambient name="viento de invierno" file={WIND.file} loop={WIND.loop} volume={0.05} />
  </>
 );
}

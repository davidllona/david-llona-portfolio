import { useEffect } from "react";
import { Ambient } from "../../../audio/Ambient";
import { Drift } from "../../../experience/effects/Drift";
import { amount } from "../../../experience/effects/billboards";
import { stargazing } from "../../../game/moonQuest";
import { uFrost } from "../materials";

const WIND = { file: "audio/navidad/viento.mp3", loop: [0.25, 18.25] };

export default function Winter({ quality }) {
 useEffect(() => {
  uFrost.value = 1;
  return () => {
   uFrost.value = 0;
  };
 }, []);
 return (
  <>
   <Drift name="nieve en espiral" count={amount(1200, quality)} rise={[-0.22, -0.5]} spiral={1.1} size={[0.05, 0.17]} colors={[[0.85, 0.9, 1.1]]} opacity={0.92} still={() => stargazing.on} />
   <Ambient name="viento de invierno" file={WIND.file} loop={WIND.loop} volume={0.045} />
  </>
 );
}

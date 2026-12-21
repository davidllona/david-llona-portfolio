import { useEffect } from "react";
import { Drift } from "../../../experience/effects/Drift";
import { amount } from "../../../experience/effects/billboards";
import { FLORA, uVigor } from "../flora";
import { DOME, pocket } from "../layout";

FLORA.open = true;

export default function Summer({ quality }) {
 useEffect(() => {
  uVigor.value = 1.12;
  return () => {
   uVigor.value = 1;
  };
 }, []);
 return <Drift name="polen" count={amount(700, quality)} rise={[-0.06, 0.1]} wind={[0.34, 0.16]} sway={0.9} size={[0.07, 0.17]} colors={[[1.4, 1.35, 0.5], [1.5, 1.2, 0.7]]} glow opacity={0.75} away={DOME} still={() => pocket.on} />;
}

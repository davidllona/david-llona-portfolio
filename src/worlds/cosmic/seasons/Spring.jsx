import { Drift } from "../../../experience/effects/Drift";
import { amount } from "../../../experience/effects/billboards";
import { FLORA } from "../flora";
import { DOME, pocket } from "../layout";

FLORA.sprouting = true;

export default function Spring({ quality }) {
 return <Drift name="esporas luminosas" count={amount(640, quality)} rise={[0.12, 0.42]} wind={[0.12, 0.05]} sway={0.7} size={[0.09, 0.24]} colors={[[0.35, 1.5, 1.25], [1.1, 1.5, 0.4], [1.5, 0.5, 1.2]]} glow opacity={0.85} away={DOME} still={() => pocket.on} />;
}

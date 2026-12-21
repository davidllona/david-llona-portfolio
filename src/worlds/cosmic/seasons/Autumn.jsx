import { Drift } from "../../../experience/effects/Drift";
import { amount } from "../../../experience/effects/billboards";
import { retint } from "../flora";
import { DOME, FAR, PALMS, PLANTS, SPROUTS, TINTS, pocket } from "../layout";

const AUTUMN = { [TINTS.autocine]: "#ff3f9e", [TINTS.recreativos]: "#ff7a2e", [TINTS.laboratorio]: "#ffb52e" };
const swap = (tint) => AUTUMN[tint] ?? "#ff9a4a";
for (const list of [PLANTS, SPROUTS, FAR.plants.items]) retint(list, swap);
retint(PALMS, () => "#ffb089");

export default function Autumn({ quality }) {
 return <Drift name="cápsulas que caen" count={amount(420, quality)} rise={[-0.16, -0.36]} wind={[0.1, 0.04]} sway={0.6} size={[0.14, 0.3]} colors={["#ff5aa0", "#ffb347", "#ff8a3c"]} opacity={0.95} tumble away={DOME} still={() => pocket.on} />;
}

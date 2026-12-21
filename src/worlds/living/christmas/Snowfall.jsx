import { Drift } from "../../../experience/effects/Drift";
import { ui } from "../../../experience/state";

const flakesFor = (quality) => (quality === "low" ? 380 : ui.touch ? 750 : 1600);

export function Snowfall({ quality }) {
 return <Drift name="nieve que cae" count={flakesFor(quality)} rise={[-0.45, -1.05]} wind={[0.38, 0.12]} size={[0.03, 0.11]} colors={["#ffffff"]} night={[0.78, 0.84, 1]} opacity={0.92} />;
}

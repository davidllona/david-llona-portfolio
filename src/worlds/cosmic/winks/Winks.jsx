import { Donut } from "./Donut";
import { Escape } from "./Escape";
import { Glasses } from "./Glasses";
import { Office } from "./Office";
import { Rift } from "./Rift";
import { Sofa } from "./Sofa";
import { Wheat } from "./Wheat";

// Los guiños del mundo 3: no están en la guía ni estorban el camino
export function Winks() {
 return (
  <group name="guiños">
   <Glasses />
   <Wheat />
   <Office />
   <Escape />
   <Rift />
   <Sofa />
   <Donut />
  </group>
 );
}

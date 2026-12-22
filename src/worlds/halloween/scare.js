import { HAUNT } from "../../content/halloween";
import { emit } from "../../experience/state";
import { haunt } from "./sounds";

export const SCARE = { near: 2.7, time: 1.5, grow: 0.32, again: 9, away: 9, gone: [6, 14] };

let lastBoo = -SCARE.again;
let line = 0;
// Los de las puertas y los sueltos se turnan: dos sustos seguidos cansan
export function boo(time, { x, y, z }) {
 if (time - lastBoo < SCARE.again) return false;
 lastBoo = time;
 line = (line + 1) % HAUNT.boo.length;
 emit("toast", { text: HAUNT.boo[line], at: { x, y, z } });
 emit("woody-react", { clip: "Woody_ReactSurprised" });
 haunt(`fantasma-${1 + (line % 2)}`, { x, z }, { gain: 0.55 });
 return true;
}

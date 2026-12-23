import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import { world } from "../worlds";
import { distanceTo, read } from "./interact";
import { isSpeaking, skipSpeech } from "./speech";
import { emit, input, interactables, setHint, ui } from "./state";

const point = new THREE.Vector3();
const anchor = { x: 0, y: 0, z: 0 };
function onScreen(camera, at) {
 point.set(at.x, world.height(at.x, at.z) + 0.7, at.z).project(camera);
 return point.z < 1 && Math.abs(point.x) < 0.94 && point.y > -0.86 && point.y < 0.9;
}

let helping = null;

export function Interactions({ active }) {
 useFrame(({ camera }) => {
  let best = null;
  let bestScore = Infinity;
  if (active && !ui.open) {
   // Lo que tiene «shy» (Woody, que va siempre al lado) calla en cuanto hay otra cosa que usar a esos metros, aunque aún no se haya llegado a ella
   let crowd = Infinity;
   for (const entry of interactables) {
    if (entry.shy || (entry.enabled && !entry.enabled())) continue;
    crowd = Math.min(crowd, distanceTo(entry));
   }
   for (const entry of interactables) {
    if (entry.enabled && !entry.enabled()) continue;
    if (entry.shy && crowd < entry.shy) continue;
    const distance = distanceTo(entry);
    if (distance > entry.radius) continue;
    if (!onScreen(camera, read(entry.position))) continue;
    const score = distance - (entry.priority ?? 0) * 1000;
    if (score < bestScore) {
     best = entry;
     bestScore = score;
    }
   }
  }
  if (best) {
   const at = read(best.sign) ?? read(best.position);
   anchor.x = at.x;
   anchor.z = at.z;
   anchor.y = at.y !== undefined && best.sign ? at.y : world.height(at.x, at.z) + (best.height ?? 2.3);
   setHint(read(best.hint), anchor);
  } else setHint(null);
  const help = (best && read(best.help)) || null;
  if (help !== helping) {
   helping = help;
   emit("help", { help });
  }
  if (input.actionQueued) {
   input.actionQueued = false;
   if (best) {
    best.action();
    emit("interact", { x: best.sign ? undefined : read(best.position).x, z: best.sign ? undefined : read(best.position).z });
   }
   else if (active && isSpeaking()) skipSpeech();
  }
 });
 return null;
}

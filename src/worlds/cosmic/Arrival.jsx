import { useEffect } from "react";
import { useFrame } from "@react-three/fiber";
import { events, input, player, rig } from "../../experience/state";
import { world } from "../index";

// Al bajar del cohete la cámara se aleja unos segundos: pantalla a la izquierda, neón a la derecha y núcleo al fondo
const SHOT = { focus: { x: -3, y: 1.5, z: -10 }, from: { x: -3, y: 18, z: 28 }, hold: 4.5 };
const across = Math.hypot(SHOT.from.x - SHOT.focus.x, SHOT.from.z - SHOT.focus.z);
const distance = across / 10.41;
const pose = { focus: SHOT.focus, distance, tilt: 0, yaw: Math.atan2(SHOT.from.x - SHOT.focus.x, SHOT.from.z - SHOT.focus.z), lift: (SHOT.from.y - SHOT.focus.y) / (8.43 * distance) };
const shot = { left: 0, previous: null };

const moving = () => Object.values(input.keys).some(Boolean) || Math.hypot(input.stick.x, input.stick.y) > 0.35;
function release() {
 if (rig.focus === SHOT.focus) Object.assign(rig, shot.previous);
 shot.left = 0;
}

export function Arrival() {
 useEffect(() => {
  const start = () => {
   if (rig.focus) return;
   shot.previous = { focus: rig.focus, distance: rig.distance, tilt: rig.tilt, yaw: rig.yaw, lift: rig.lift };
   Object.assign(rig, pose);
   shot.left = SHOT.hold;
  };
  const onVoyage = (event) => event.detail?.phase === "landed" && event.detail.to === world.id && start();
  events.addEventListener("voyage", onVoyage);
  events.addEventListener("arrived", start);
  return () => {
   events.removeEventListener("voyage", onVoyage);
   events.removeEventListener("arrived", start);
   if (shot.left > 0) release();
  };
 }, []);
 useFrame((_, delta) => {
  if (shot.left <= 0) return;
  shot.left -= Math.min(delta, 0.05);
  if (shot.left <= 0 || moving() || player.seated || rig.focus !== SHOT.focus) release();
 });
 return null;
}

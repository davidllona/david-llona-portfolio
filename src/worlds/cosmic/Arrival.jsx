import { useEffect } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { events, input, player, rig } from "../../experience/state";
import { world } from "../index";
import { ARRIVAL_SHOT as SHOT } from "./layout";

// La cámara del jugador se aleja en vertical; aquí se descuenta para que acabe justo en «from»
function poseFor(aspect) {
 const tall = Math.max(1, 1.15 / aspect), from = tall > 1 ? SHOT.tall : SHOT.from;
 const across = Math.hypot(from.x - SHOT.focus.x, from.z - SHOT.focus.z);
 return { focus: SHOT.focus, distance: across / (10.41 * tall), tilt: 0, yaw: Math.atan2(from.x - SHOT.focus.x, from.z - SHOT.focus.z), lift: ((from.y - SHOT.focus.y) * 10.41) / (8.43 * across) };
}
const shot = { left: 0, previous: null };

const moving = () => Object.values(input.keys).some(Boolean) || Math.hypot(input.stick.x, input.stick.y) > 0.35;
function release() {
 if (rig.focus === SHOT.focus) Object.assign(rig, shot.previous);
 shot.left = 0;
}

export function Arrival() {
 const camera = useThree((state) => state.camera);
 useEffect(() => {
  const start = () => {
   if (rig.focus) return;
   shot.previous = { focus: rig.focus, distance: rig.distance, tilt: rig.tilt, yaw: rig.yaw, lift: rig.lift };
   Object.assign(rig, poseFor(camera.aspect));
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
 }, [camera]);
 useFrame((_, delta) => {
  if (shot.left <= 0) return;
  shot.left -= Math.min(delta, 0.05);
  if (shot.left <= 0 || moving() || player.seated || rig.focus !== SHOT.focus) release();
 });
 return null;
}

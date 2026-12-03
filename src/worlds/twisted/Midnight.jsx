import { useFrame } from "@react-three/fiber";
import { emit, player, ui } from "../../experience/state";
import { quest } from "../../game/moonQuest";
import { clockwork } from "./clockwork";
import { BELL } from "./layout";
import { MIDNIGHT, ease, midnight } from "./midnightClock";

const begin = (phase) => Object.assign(midnight, { phase, t: 0 });

export function Midnight() {
 useFrame((_, rawDelta) => {
  const dt = Math.min(rawDelta, 0.05);
  const away = Math.hypot(player.position.x - BELL.x, player.position.z - BELL.z);
  const still = Math.hypot(player.velocity.x, player.velocity.z) < 0.3;
  midnight.t += dt;
  if (midnight.phase === "idle") {
   const ready = quest.running() && clockwork.level >= 1 && !ui.open && !player.hidden;
   midnight.still = ready && away < MIDNIGHT.near && still ? midnight.still + dt : Math.min(midnight.still, 0);
   if (midnight.still >= MIDNIGHT.wait) begin("winding");
  } else if (midnight.phase === "winding") {
   if (away > MIDNIGHT.away || player.hidden) begin("settling");
   else if (midnight.t >= MIDNIGHT.wind) {
    begin("striking");
    emit("midnight");
    emit("secret", { id: "medianoche-magica" });
    emit("woody-react", { clip: "Woody_ReactCurious", sound: "howl" });
   }
  } else if (midnight.phase === "striking") {
   if (midnight.t >= MIDNIGHT.strikes) begin("settling");
  } else if (midnight.t >= MIDNIGHT.settle) {
   begin("idle");
   // Tras el evento hace falta alejarse un rato antes de que pueda repetirse
   midnight.still = -MIDNIGHT.rest;
  }
  const swell = midnight.phase === "striking" ? ease(Math.min(1, midnight.t / 4)) : midnight.phase === "settling" ? midnight.moon * (1 - Math.min(1, dt / 0.6)) : 0;
  midnight.moon = swell;
  if (import.meta.env.DEV) window.__world.midnight = midnight;
 });
 return null;
}

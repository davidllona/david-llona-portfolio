import { useEffect, useRef } from "react";
import { events, player, rig } from "../experience/state";
import { theme } from "../experience/theme";
import { world } from "../worlds";
import { GARDEN } from "../worlds/living/layout";
import { isReady, loadExtra, loadSamples, play, setAmbience, setRunning, settings, startAmbience, startExtraLoop, stats, stopExtraLoop, unlock } from "./engine";

const GARDEN_MUSIC = { japan: { file: "sounds/japan.mp3", ducks: true } };

function surfaceUnderPlayer() {
 const { x, y, z } = player.position;
 if (y < world.waterLevel - 0.02) return "water";
 return world.surface?.(x, z) ?? "path";
}

export function Sounds({ active }) {
 const gardenTrack = useRef(null);
 useEffect(() => {
  if (!active) return;
  let playing = false;
  const timer = window.setInterval(() => {
   const distance = Math.hypot(player.position.x - GARDEN.x, player.position.z - GARDEN.z);
   const canPlay = world.id === "living" && !player.hidden && !document.hidden && rig.intro === 0;
   if (playing && (!canPlay || distance > 8.2)) {
    stopExtraLoop("japan", 1.5);
    playing = false;
   }
   if (!canPlay || playing || distance > 7 || settings.muted || !isReady()) return;
   gardenTrack.current ??= loadExtra(GARDEN_MUSIC);
   playing = startExtraLoop("japan", 0.23, 2.5);
  }, 140);
  return () => {
   window.clearInterval(timer);
   stopExtraLoop("japan", 0.25);
  };
 }, [active]);

 useEffect(() => {
  let frame = 0;
  const start = () => {
   unlock();
   startAmbience();
   loadSamples();
   setRunning(!document.hidden);
  };
  if (active) {
   if (isReady()) start();
   else frame = requestAnimationFrame(() => (frame = requestAnimationFrame(start)));
  } else setRunning(false);
  const onVisibility = () => setRunning(active && !document.hidden);
  document.addEventListener("visibilitychange", onVisibility);
  return () => {
   cancelAnimationFrame(frame);
   document.removeEventListener("visibilitychange", onVisibility);
  };
 }, [active]);

 useEffect(() => {
  if (import.meta.env.DEV) window.__world.audio = stats;
  const at = (event) => event.detail ?? {};
  let lastStep = 0;
  const handlers = {
   anim: (event) => {
    const { who, name } = at(event);
    if (who !== "astro") return;
    if (name.startsWith("footstep")) {
     const running = Math.hypot(player.velocity.x, player.velocity.z) > 4.4;
     const time = performance.now();
     if (time - lastStep < (running ? 110 : 140)) return;
     lastStep = time;
     play(`step-${surfaceUnderPlayer()}`, { strength: running ? 1 : 0.55 });
    } else if (name === "jump_takeoff") play("jump");
    else if (name === "land" || name === "land_hard") play(surfaceUnderPlayer() === "water" ? "splash" : "land", { strength: name === "land_hard" ? 1 : 0.6 });
   },
   sound: (event) => play(at(event).id, at(event)),
   score: () => {
    play("ball-net");
    play("score");
   },
   open: () => play("ui-open"),
   close: () => play("ui-close"),
   theme: () => play("ui-toggle"),
   pet: () => play("pet"),
   guide: (event) => at(event).to && play("bark"),
   gust: (event) => {
    const { x, z, strength = 1, quiet } = at(event);
    if (!quiet) play("chime", { x, z });
    play("gust", { strength });
   },
   birds: () => play("flutter"),
   flash: () => play("explosion"),
   ship: (event) => play(at(event).phase === "launch" ? "rocket-launch" : "rocket-land"),
   achievement: () => play("achievement"),
  };
  for (const [type, handler] of Object.entries(handlers)) events.addEventListener(type, handler);
  const onClick = (event) => event.target.closest?.("button, a, [role='button']") && play("ui-pop");
  document.addEventListener("click", onClick, true);

  let ticks = 0;
  const timer = window.setInterval(() => {
   const { x, z } = player.position;
   const hidden = player.hidden;
   const night = theme.mix, evening = theme.dusk * (1 - theme.dawn * 0.7);
   const outside = hidden ? 0.25 : 1;
   const own = world.ownAmbience ? 0 : 1;
   setAmbience({
    wind: hidden ? 0.2 : 0.6 + night * 0.3,
    birds: Math.max(0, 1 - night - evening * 0.45) * outside * own,
    crickets: Math.min(1, night + evening * 0.5) * outside * own,
    sources: hidden ? {} : (world.soundSources?.(x, z) ?? {}),
   });
   if (hidden || (ticks++ % 3) || stats.loopsReady?.()) return;
   const angle = Math.random() * Math.PI * 2;
   const spot = { x: x + Math.cos(angle) * 9, z: z + Math.sin(angle) * 9 };
   if (night < 0.4 && Math.random() < 0.09) play("chirp", spot);
   if (night > 0.6 && Math.random() < 0.3) play("cricket", spot);
  }, 140);

  return () => {
   for (const [type, handler] of Object.entries(handlers)) events.removeEventListener(type, handler);
   document.removeEventListener("click", onClick, true);
   window.clearInterval(timer);
  };
 }, []);

 return null;
}

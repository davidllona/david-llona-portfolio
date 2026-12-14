import { useEffect } from "react";
import { hushed, isReady, loadExtra, setExtraVolume, setStepSound, startExtraLoop, stopExtraLoop } from "../../../audio/engine";
import { events, player } from "../../../experience/state";
import { GARDEN } from "../layout";
import soundData from "./soundData.json";

const WIND_VOLUME = 0.11;
const STEP_LEVEL = 0.36;
const MUSIC = { volume: 0.18, fadeIn: 5, fade: 1.2 };
// El jardín japonés tiene su propia música desde 7 m: la de Navidad ya se ha ido antes de que empiece
const GARDEN_QUIET = { near: 9, far: 15 };

function musicVolume() {
 if (hushed() || player.hidden) return 0;
 const distance = Math.hypot(player.position.x - GARDEN.x, player.position.z - GARDEN.z);
 const away = Math.min(1, Math.max(0, (distance - GARDEN_QUIET.near) / (GARDEN_QUIET.far - GARDEN_QUIET.near)));
 return MUSIC.volume * away;
}

export function ChristmasSounds() {
 useEffect(() => {
  let live = true, started = false, playing = false, volume = 0;
  const play = (fadeIn) => {
   startExtraLoop("viento", WIND_VOLUME, fadeIn);
   volume = musicVolume();
   playing = startExtraLoop("musica", volume, fadeIn);
  };
  const begin = () => {
   started = true;
   loadExtra(soundData).then(() => {
    if (!live) return;
    setStepSound("step-snow", "pasos-nieve", STEP_LEVEL);
    play(MUSIC.fadeIn);
   });
  };
  const timer = window.setInterval(() => {
   if (!started && isReady()) begin();
   if (!playing) return;
   const next = musicVolume();
   if (Math.abs(next - volume) < 0.005) return;
   volume = next;
   setExtraVolume("musica", volume, MUSIC.fade);
  }, 300);
  const onVoyage = (event) => {
   if (event.detail?.phase === "failed" && started) play(2);
   if (event.detail?.phase !== "leaving") return;
   playing = false;
   stopExtraLoop("viento", 2);
   stopExtraLoop("musica", 2);
  };
  events.addEventListener("voyage", onVoyage);
  return () => {
   live = false;
   window.clearInterval(timer);
   events.removeEventListener("voyage", onVoyage);
   stopExtraLoop("viento", 1);
   stopExtraLoop("musica", 1);
   setStepSound("step-snow", null);
  };
 }, []);
 return null;
}

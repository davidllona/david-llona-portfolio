import { useEffect } from "react";
import { isReady, loadExtra, setStepSound, startExtraLoop, stopExtraLoop } from "../../../audio/engine";
import { events } from "../../../experience/state";
import soundData from "./soundData.json";

const WIND_VOLUME = 0.11;
const STEP_LEVEL = 0.4;

export function ChristmasSounds() {
 useEffect(() => {
  let live = true, started = false;
  const begin = () => {
   started = true;
   loadExtra(soundData).then(() => {
    if (!live) return;
    startExtraLoop("viento", WIND_VOLUME, 4);
    setStepSound("step-snow", "pasos-nieve", STEP_LEVEL);
   });
  };
  const timer = window.setInterval(() => !started && isReady() && begin(), 300);
  const onVoyage = (event) => event.detail?.phase === "leaving" && stopExtraLoop("viento", 2);
  events.addEventListener("voyage", onVoyage);
  return () => {
   live = false;
   window.clearInterval(timer);
   events.removeEventListener("voyage", onVoyage);
   stopExtraLoop("viento", 1);
   setStepSound("step-snow", null);
  };
 }, []);
 return null;
}

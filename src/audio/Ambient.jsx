import { useEffect, useRef } from "react";
import { events, player } from "../experience/state";
import { hushed, isReady, loadExtra, setExtraVolume, startExtraLoop, stopExtraLoop } from "./engine";

// Un sonido de fondo en bucle; «level» (de 0 a 1) dice cuánto se oye en cada momento. Sin archivo todavía («file: null») no pide ni suena nada
export function Ambient({ name, file, loop, volume, level }) {
 const wanted = useRef(level);
 useEffect(() => {
  wanted.current = level;
 }, [level]);
 useEffect(() => {
  if (!file) return undefined;
  let live = true, asked = false, playing = false, leaving = false, current = 0;
  const target = () => (hushed() || leaving ? 0 : volume * (player.hidden ? 0.4 : 1) * (wanted.current?.() ?? 1));
  const timer = window.setInterval(() => {
   if (!asked && isReady()) {
    asked = true;
    loadExtra({ [name]: { file, loop } }).then(() => {
     if (live) playing = startExtraLoop(name, (current = target()), 4);
    });
   }
   if (!playing) return;
   const next = target();
   if (Math.abs(next - current) < 0.004) return;
   current = next;
   setExtraVolume(name, current, 0.8);
  }, 300);
  const onVoyage = (event) => {
   leaving = event.detail?.phase === "leaving" || (leaving && event.detail?.phase !== "failed");
  };
  events.addEventListener("voyage", onVoyage);
  return () => {
   live = false;
   window.clearInterval(timer);
   events.removeEventListener("voyage", onVoyage);
   stopExtraLoop(name, 1);
  };
 }, [name, file, loop, volume]);
 return null;
}

import { useEffect } from "react";
import { player, voyage } from "../experience/state";
import { isReady, loadExtra, playSample } from "./engine";

// Un sonido suelto que se oye de vez en cuando, cada vez un poco distinto y por un lado. Sin archivo todavía («files» vacío) no pide ni suena nada
export function Occasional({ name, files, every: [least, most], gain }) {
 useEffect(() => {
  if (!files.length) return undefined;
  let live = true, ready = false, asked = false;
  const wait = () => performance.now() + (least + Math.random() * (most - least)) * 1000;
  let next = wait();
  const timer = window.setInterval(() => {
   if (!asked && isReady()) {
    asked = true;
    loadExtra(Object.fromEntries(files.map((file, i) => [`${name}-${i}`, { file }]))).then(() => (ready = live));
   }
   if (!ready || performance.now() < next || player.hidden || voyage.phase !== "idle") return;
   next = wait();
   playSample(`${name}-${Math.floor(Math.random() * files.length)}`, { gain: gain * (0.7 + Math.random() * 0.5), rate: 0.92 + Math.random() * 0.14, pan: Math.random() * 1.2 - 0.6 });
  }, 500);
  return () => {
   live = false;
   window.clearInterval(timer);
  };
 }, [name, files, least, most, gain]);
 return null;
}

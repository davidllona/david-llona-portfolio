import { useEffect, useState } from "react";
import { ui, ui3d } from "../experience/state";
import { BY_ID } from "../achievements/list";

const LIFE = 4200;

// El aviso del mundo se pinta en la escena y una carta abierta lo tapa: mientras haya una, sale aquí, por encima
export function AchievementNotice() {
 const [name, setName] = useState(null);
 useEffect(() => {
  let until = 0;
  const timer = window.setInterval(() => {
   const now = performance.now();
   if (until && now > until) {
    until = 0;
    setName(null);
   }
   if (!ui.open || until) return;
   const shown = ui3d.achievement;
   const next = shown ? shown.name : BY_ID[ui3d.medals.shift()]?.name;
   if (!next) return;
   until = now + LIFE;
   ui3d.achievement = null;
   setName(next);
  }, 120);
  return () => window.clearInterval(timer);
 }, []);
 if (!name) return null;
 return (
  <div className="medal-notice" role="status" key={name}>
   <svg className="medal-notice__seal" viewBox="0 0 48 48" aria-hidden="true">
    <path d={Array.from({ length: 16 }, (_, i) => `${i ? "L" : "M"}${(24 + Math.cos((i / 16) * Math.PI * 2) * (i % 2 ? 18.5 : 23)).toFixed(1)} ${(24 + Math.sin((i / 16) * Math.PI * 2) * (i % 2 ? 18.5 : 23)).toFixed(1)}`).join("") + "Z"} />
    <polyline points="15.5,24.5 22,31 33,17.5" />
   </svg>
   <p>
    <small>Logro conseguido</small>
    <b>{name}</b>
   </p>
  </div>
 );
}

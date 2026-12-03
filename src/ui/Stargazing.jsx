import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { emit, events } from "../experience/state";
import { useDialog } from "./useDialog";

const CANIS_MAJOR = [
 { name: "Mirzam", x: 30, y: 36, size: 2.4 },
 { name: "Sirio", x: 48, y: 30, size: 3.6 },
 { name: "Muliphein", x: 58, y: 17, size: 2 },
 { name: "Wezen", x: 56, y: 58, size: 2.6 },
 { name: "Aludra", x: 74, y: 66, size: 2.2 },
 { name: "Adhara", x: 46, y: 74, size: 2.8 },
];
const OPEN_GUARD = 450;
const SKY = Array.from({ length: 70 }, (_, i) => ({ x: (i * 37.7) % 100, y: (i * 61.3) % 100, size: 0.4 + ((i * 7) % 5) * 0.18 }));

export function Stargazing() {
 const [open, setOpen] = useState(false);
 const then = useRef(null);
 useEffect(() => {
  const onAsk = (event) => {
   then.current = event.detail?.then ?? null;
   setOpen(true);
  };
  events.addEventListener("stargaze", onAsk);
  return () => events.removeEventListener("stargaze", onAsk);
 }, []);
 const close = useCallback(() => {
  const next = then.current;
  then.current = null;
  setOpen(false);
  next?.();
 }, []);
 return open ? <Sky onClose={close} /> : null;
}

function Sky({ onClose }) {
 const [found, setFound] = useState(0);
 const [miss, setMiss] = useState(false);
 const sheet = useRef(null);
 const openedAt = useRef(performance.now());
 useDialog(sheet, onClose);
 // En táctil, el mismo toque que abre el cielo suelta después un clic sobre el fondo: ese no debe cerrarlo
 const outside = () => {
  if (performance.now() - openedAt.current > OPEN_GUARD) onClose();
 };
 const done = found === CANIS_MAJOR.length;
 const lines = useMemo(() => CANIS_MAJOR.slice(1, Math.max(1, found)).map((star, i) => [CANIS_MAJOR[i], star]), [found]);
 const pick = (i) => {
  if (done) return;
  if (i !== found) {
   setMiss(true);
   window.setTimeout(() => setMiss(false), 320);
   return;
  }
  setFound(found + 1);
  if (found + 1 === CANIS_MAJOR.length) {
   emit("secret", { id: "mitologo" });
   emit("woody-react", { clip: "Woody_ReactCurious", sound: "howl" });
  }
 };
 return (
  <div className="stargaze" role="dialog" aria-modal="true" aria-label="El cielo por el telescopio" onClick={outside}>
   <div ref={sheet} className="stargaze__frame" onClick={(event) => event.stopPropagation()}>
    <div className={`stargaze__lens${done ? " stargaze__lens--done" : ""}${miss ? " stargaze__lens--miss" : ""}`}>
     <svg className="stargaze__sky" viewBox="0 0 100 100" aria-hidden="true">
      {SKY.map((star, i) => (
       <circle key={i} cx={star.x} cy={star.y} r={star.size * 0.35} />
      ))}
      {lines.map(([a, b]) => (
       <line key={b.name} x1={a.x} y1={a.y} x2={b.x} y2={b.y} />
      ))}
     </svg>
     {CANIS_MAJOR.map((star, i) => (
      <button
       key={star.name}
       type="button"
       className={`stargaze__star${i < found ? " stargaze__star--on" : ""}${i === found && !done ? " stargaze__star--next" : ""}`}
       style={{ left: `${star.x}%`, top: `${star.y}%`, "--size": `${star.size * 6}px` }}
       aria-label={i < found ? star.name : i === found ? "La estrella que parpadea" : "Una estrella"}
       onClick={() => pick(i)}
      />
     ))}
     <p className="stargaze__caption" aria-live="polite">
      {done ? "El Can Mayor: el perro del cielo." : "Una estrella parpadea más que las demás."}
     </p>
    </div>
    <button type="button" className="stargaze__close" aria-label="Dejar de mirar" onClick={onClose}>
     ×
    </button>
   </div>
  </div>
 );
}

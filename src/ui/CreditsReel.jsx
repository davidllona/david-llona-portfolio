import { useCallback, useEffect, useRef, useState } from "react";
import { hushAmbience, loadExtra, startExtraLoop, stopExtraLoop } from "../audio/engine";
import { CREDITS } from "../content/credits";
import { events } from "../experience/state";
import { world } from "../worlds";
import { cinema } from "../worlds/cosmic/cinema";
import { piano } from "../worlds/cosmic/soundData.json";
import { useDialog } from "./useDialog";

const HUSH = 0.25;
const PIANO = 0.34;
const STILL = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

// Con «Fin» ya conseguido, los créditos se piden desde el panel de logros: en The Cosmic Lab se proyectan en el autocine
// y en cualquier otro sitio (o si no hay forma de sentarse en un coche) salen encima de la escena, con el mismo piano
export function CreditsReel() {
 const [open, setOpen] = useState(false);
 const close = useCallback(() => setOpen(false), []);
 useEffect(() => {
  const onAsk = () => {
   if (world.id === "cosmic" && cinema.watch?.()) return;
   setOpen(true);
  };
  events.addEventListener("credits-request", onAsk);
  return () => events.removeEventListener("credits-request", onAsk);
 }, []);
 return open ? <Reel onClose={close} /> : null;
}

function Reel({ onClose }) {
 const card = useRef(null), roll = useRef(null), end = useRef(null);
 const [leaving, setLeaving] = useState(false);
 useDialog(card, onClose);

 useEffect(() => {
  hushAmbience(HUSH);
  loadExtra({ "piano-creditos": piano }).then(() => startExtraLoop("piano-creditos", PIANO, 2));
  return () => {
   stopExtraLoop("piano-creditos", 1.5);
   hushAmbience(1);
  };
 }, []);

 // El rollo sale de debajo de la pantalla y sube hasta dejar el «Fin» en el centro, donde se queda hasta fundirse
 useEffect(() => {
  if (STILL) return undefined;
  const { length, start, hold, fade } = CREDITS.timing;
  const middle = end.current.offsetTop + end.current.offsetHeight / 2;
  const travel = roll.current.animate([{ transform: "translateY(0)" }, { transform: `translateY(${-(window.innerHeight / 2 + middle)}px)` }], {
   duration: (length - start - hold) * 1000,
   delay: start * 1000,
   fill: "forwards",
  });
  const timers = [window.setTimeout(() => setLeaving(true), (length - fade) * 1000), window.setTimeout(onClose, length * 1000)];
  return () => {
   travel.cancel();
   timers.forEach((one) => window.clearTimeout(one));
  };
 }, [onClose]);

 return (
  <div ref={card} className={`credits${STILL ? " credits--still" : ""}${leaving ? " credits--leaving" : ""}`} role="dialog" aria-modal="true" aria-label="Créditos">
   <button type="button" className="credits__close" onClick={onClose}>
    {CREDITS.close}
   </button>
   <div ref={roll} className="credits__roll">
    {CREDITS.roll.map((block, i) => (
     <section key={i} className={block.end ? "credits__end" : "credits__block"} ref={block.end ? end : null}>
      {block.over && <p className="credits__over">{block.over}</p>}
      {block.title && (block.end ? <p className="credits__fin">{block.title}</p> : <h2 className="credits__title">{block.title}</h2>)}
      {block.names?.map((name) => (
       <p key={name} className="credits__name">
        {name}
       </p>
      ))}
      {block.under && <p className="credits__under">{block.under}</p>}
     </section>
    ))}
   </div>
  </div>
 );
}

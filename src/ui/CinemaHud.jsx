import { useEffect, useState } from "react";
import { CINEMA } from "../content/cosmic";
import { events } from "../experience/state";
import { cinema } from "../worlds/cosmic/cinema";

// Sentado en el coche solo hace falta poder bajarse: los cortos van solos
export function CinemaHud({ touch }) {
 const [seated, setSeated] = useState(false);
 useEffect(() => {
  const onCinema = (event) => setSeated(event.detail.car !== null);
  events.addEventListener("cine", onCinema);
  return () => events.removeEventListener("cine", onCinema);
 }, []);
 useEffect(() => {
  if (!seated) return;
  const onKey = (event) => {
   if (event.code !== "KeyE") return;
   event.preventDefault();
   cinema.leave?.();
  };
  window.addEventListener("keydown", onKey);
  return () => window.removeEventListener("keydown", onKey);
 }, [seated]);

 if (!seated) return null;
 return (
  <div className="cinema" role="group" aria-label="Autocine">
   <div className="cinema__bar">
    <button type="button" className="cinema__button cinema__button--leave" onClick={() => cinema.leave?.()}>
     {CINEMA.leave}
     {!touch && <kbd>E</kbd>}
    </button>
   </div>
  </div>
 );
}

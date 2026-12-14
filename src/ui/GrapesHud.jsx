import { useEffect, useState } from "react";
import { events } from "../experience/state";

const COUNT = 12;

export function GrapesHud() {
 const [view, setView] = useState(null);
 useEffect(() => {
  const onGrapes = (event) => {
   const { phase, eaten = 0, year } = event.detail ?? {};
   setView(phase === "end" ? null : (now) => ({ eaten, year: year ?? now?.year }));
  };
  events.addEventListener("uvas", onGrapes);
  return () => events.removeEventListener("uvas", onGrapes);
 }, []);

 if (!view) return null;
 return (
  <div className="grapes">
   <div className="grapes__bar" role="status" aria-label={`${view.eaten} de ${COUNT} uvas`}>
    <span>Campanadas</span>
    <i>
     {Array.from({ length: COUNT }, (_, i) => (
      <u key={i} data-on={i < view.eaten ? "1" : "0"} />
     ))}
    </i>
   </div>
   {view.year && (
    <p className="grapes__cheers" aria-live="assertive">
     ¡Feliz {view.year}!
    </p>
   )}
  </div>
 );
}

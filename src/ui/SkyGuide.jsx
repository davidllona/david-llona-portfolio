import { useCallback, useEffect, useRef, useState } from "react";
import { emit, events } from "../experience/state";
import { useDialog } from "./useDialog";

export function SkyGuide() {
 const [guide, setGuide] = useState(null);
 useEffect(() => {
  const onGuide = (event) => setGuide(event.detail);
  events.addEventListener("sky-guide", onGuide);
  return () => events.removeEventListener("sky-guide", onGuide);
 }, []);
 return guide ? <Guide guide={guide} /> : null;
}

function Guide({ guide }) {
 const panel = useRef(null);
 const close = useCallback(() => emit("sky-guide-close"), []);
 useDialog(panel, close);
 return (
  <div ref={panel} className="sky-guide" role="dialog" aria-label="El cielo sobre la torre">
   <p className="sky-guide__caption" aria-live="polite">
    {guide.caption}
   </p>
   <p className="sky-guide__count">
    {guide.found}/{guide.total} estrellas
   </p>
   <button type="button" className="sky-guide__close" onClick={close}>
    Dejar de mirar
   </button>
  </div>
 );
}

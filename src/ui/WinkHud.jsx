import { useEffect, useState } from "react";
import { events } from "../experience/state";

// Un velo negro a pantalla completa para los cambios de sitio de los guiños
export function WinkHud() {
 const [veil, setVeil] = useState({ to: 0, seconds: 0.6 });
 useEffect(() => {
  const onVeil = (event) => setVeil(event.detail);
  events.addEventListener("velo", onVeil);
  return () => events.removeEventListener("velo", onVeil);
 }, []);
 return <div className="veil" aria-hidden="true" style={{ opacity: veil.to, transitionDuration: `${veil.seconds}s` }} />;
}

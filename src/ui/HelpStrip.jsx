import { useEffect, useState } from "react";
import { events } from "../experience/state";

// Las instrucciones largas de lo que se tiene a mano van aquí abajo; el aviso de la E solo dice qué hace
export function HelpStrip({ touch }) {
 const [help, setHelp] = useState(null);
 useEffect(() => {
  const onHelp = (event) => setHelp(event.detail.help);
  events.addEventListener("help", onHelp);
  return () => events.removeEventListener("help", onHelp);
 }, []);
 const text = typeof help === "string" ? help : touch ? help?.touch : help?.keys;
 if (!text) return null;
 return (
  <p className="help-pill help-strip" role="status">
   {text}
  </p>
 );
}

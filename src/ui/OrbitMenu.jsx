import { useEffect, useState } from "react";
import { emit, queueAction, ui, voyage } from "../experience/state";
import { WORLD_NAMES, world } from "../worlds";
import { requestVoyage } from "../worlds/travel";

const ORBIT_HELP = "Elige un mundo";

export function OrbitMenu({ touch }) {
 const [shown, setShown] = useState(false);
 useEffect(() => {
  const timer = window.setInterval(() => setShown(voyage.canLeave && !ui.open), 150);
  return () => window.clearInterval(timer);
 }, []);
 useEffect(() => {
  if (!shown) return undefined;
  emit("help", { help: ORBIT_HELP });
  return () => emit("help", { help: null });
 }, [shown]);
 if (!shown) return null;
 const destinations = Object.keys(WORLD_NAMES).filter((id) => id !== world.id);
 return (
  <nav className="orbit-menu" aria-label="Viajar a otro mundo">
   <p className="orbit-menu__title">
    <span className="orbit-menu__status">En órbita</span>
    Viajar a
   </p>
   <ul className="orbit-menu__list">
    {destinations.map((id) => (
     <li key={id}>
      <button type="button" onClick={() => requestVoyage(id)} aria-keyshortcuts={!touch && voyage.keys?.[id] ? voyage.keys[id] : undefined}>
       {WORLD_NAMES[id].name}
       <span>{WORLD_NAMES[id].motto}</span>
       {!touch && voyage.keys?.[id] && (
        <kbd className="orbit-menu__key" aria-hidden="true">
         {voyage.keys[id]}
        </kbd>
       )}
      </button>
     </li>
    ))}
    {touch && (
     <li>
      <button type="button" className="orbit-menu__land" onClick={queueAction}>
       Aterrizar
       <span>{WORLD_NAMES[world.id].name}</span>
      </button>
     </li>
    )}
   </ul>
  </nav>
 );
}

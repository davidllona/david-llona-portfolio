import { useEffect, useState } from "react";
import { queueAction, ui, voyage } from "../experience/state";
import { WORLD_NAMES, world } from "../worlds";
import { requestVoyage } from "../worlds/travel";

export function OrbitMenu({ touch }) {
 const [shown, setShown] = useState(false);
 useEffect(() => {
  const timer = window.setInterval(() => setShown(voyage.canLeave && !ui.open), 150);
  return () => window.clearInterval(timer);
 }, []);
 if (!shown) return null;
 const destinations = Object.keys(WORLD_NAMES).filter((id) => id !== world.id);
 return (
  <nav className="orbit-menu" aria-label="Viajar a otro mundo">
   <p className="orbit-menu__title">Viajar a</p>
   <ul className="orbit-menu__list">
    {destinations.map((id) => (
     <li key={id}>
      <button type="button" onClick={() => requestVoyage(id)}>
       {WORLD_NAMES[id].name}
       <span>{WORLD_NAMES[id].motto}</span>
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

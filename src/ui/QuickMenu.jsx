import { useEffect, useRef, useState } from "react";
import { contactCard } from "../content/contact";
import { SECTIONS, TRAVEL_OFFER } from "../content/sections";
import { LAB } from "../content/cosmic";
import { CLOCK } from "../content/twisted";
import { emit, events } from "../experience/state";
import { lab } from "../game/labQuest";
import { quest } from "../game/moonQuest";
import { world } from "../worlds";
import { AboutPanel } from "./AboutPanel";
import { AchievementsButton } from "./Achievements";

export function QuickMenu({ touch, onAchievements }) {
 const [, refresh] = useState(0);
 const [about, setAbout] = useState(false);
 useEffect(() => {
  const onAbout = () => setAbout(true);
  events.addEventListener("about", onAbout);
  return () => events.removeEventListener("about", onAbout);
 }, []);
 useEffect(() => {
  const onWorld = () => refresh((value) => value + 1);
  events.addEventListener("world", onWorld);
  events.addEventListener("quest", onWorld);
  events.addEventListener("lab", onWorld);
  return () => {
   events.removeEventListener("world", onWorld);
   events.removeEventListener("quest", onWorld);
   events.removeEventListener("lab", onWorld);
  };
 }, []);
 const here = (section) => section.world === world.id;
 const go = (event, section) => {
  event?.currentTarget?.blur();
  if (section.direct) emit("open", contactCard(world.id));
  else if (section.id === "sobre-mi" && here(section)) setAbout(true);
  else if (here(section)) emit("guide", { to: section.place, asked: true });
  else emit("open", { kind: "travel", eyebrow: section.label, ...TRAVEL_OFFER[section.world], voyage: section.world });
 };
 const act = useRef(go);
 act.current = go;
 useEffect(() => {
  const onSection = (event) => {
   const section = SECTIONS.find((one) => one.id === event.detail?.id || one.label === event.detail?.label);
   if (section) act.current(null, section);
  };
  events.addEventListener("section", onSection);
  if (import.meta.env.DEV) window.__world.section = (label) => emit("section", { label });
  return () => events.removeEventListener("section", onSection);
 }, []);
 if (about) return <AboutPanel onClose={() => setAbout(false)} onWalk={world.id === "twisted" ? () => (setAbout(false), emit("guide", { to: "casa-tronco", asked: true })) : null} />;
 return (
  <nav className="quick" aria-label="Logros y progreso">
   {world.id === "twisted" && (
    <span className={`quick__gears${quest.running() ? " quick__gears--done" : ""}`} title="Engranajes del reloj de la torre" aria-label={`${CLOCK.counter}: ${quest.count()} de ${quest.total}`}>
     <svg viewBox="0 0 24 24" aria-hidden="true">
      <circle cx="12" cy="12" r="5" />
      <path d="M12 2.5v4M12 17.5v4M2.5 12h4M17.5 12h4M5.3 5.3l2.8 2.8M15.9 15.9l2.8 2.8M18.7 5.3l-2.8 2.8M8.1 15.9l-2.8 2.8" />
     </svg>
     {CLOCK.counter}{" "}
     <b>
      {quest.count()}/{quest.total}
     </b>
    </span>
   )}
   {world.id === "cosmic" && (
    <span className="quick__gears quick__energy" title="Máquinas encendidas del laboratorio" aria-label={`${LAB.counter}: ${lab.count()} de ${lab.total}`}>
     <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M13 2.5 5.5 13.5H11L10 21.5 18.5 10H13z" />
     </svg>
     {LAB.counter}{" "}
     <b>
      {lab.count()}/{lab.total}
     </b>
    </span>
   )}
   <AchievementsButton touch={touch} onOpen={onAchievements} />
  </nav>
 );
}

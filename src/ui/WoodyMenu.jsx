import { useEffect, useRef, useState } from "react";
import { cvCard } from "../content/cv";
import { PHOTO } from "../content/photo";
import { MENU, MENU_BUTTON, MENU_CV, MENU_FOLLOW, MENU_MUTE, MENU_TITLE, MENU_UNMUTE } from "../content/woody";
import { setTips } from "../experience/speech";
import { emit, events, woody } from "../experience/state";
import { world } from "../worlds";
import { useMenuKeys } from "./useMenuKeys";

export function WoodyMenu({ touch }) {
 const [open, setOpen] = useState(false);
 const [, refresh] = useState(0);
 const button = useRef(null);
 const list = useRef(null);
 useMenuKeys(list, { active: open, modal: false });

 useEffect(() => {
  const onChange = () => refresh((value) => value + 1);
  const onKey = (event) => {
   if (event.code === "KeyG" && !event.repeat && !event.metaKey && !event.ctrlKey) setOpen((value) => !value);
   if (event.key === "Escape") setOpen(false);
  };
  events.addEventListener("woody", onChange);
  window.addEventListener("keydown", onKey);
  return () => {
   events.removeEventListener("woody", onChange);
   window.removeEventListener("keydown", onKey);
  };
 }, []);

 const guide = (to) => {
  emit("guide", { to, asked: true });
  setOpen(false);
  button.current?.blur();
 };

 const openCv = () => {
  emit("open", cvCard());
  setOpen(false);
  button.current?.blur();
 };

 const takePhotos = () => {
  setOpen(false);
  button.current?.blur();
  emit("photo-request");
 };

 const toggleTips = () => {
  setTips(!woody.tips);
  refresh((value) => value + 1);
 };

 const known = new Set((world.guide?.places ?? []).map((place) => place.id));
 const places = MENU.filter((entry) => known.has(entry.place));

 return (
  <div className="woody-menu">
   <button
    ref={button}
    type="button"
    className="woody-menu__button"
    aria-expanded={open}
    aria-controls="woody-menu-list"
    aria-label={`${MENU_TITLE}: abrir el menú`}
    title={`${MENU_TITLE} (G)`}
    onClick={() => setOpen((value) => !value)}
   >
    <svg viewBox="0 0 24 24" aria-hidden="true">
     <ellipse cx="12" cy="15.5" rx="4.6" ry="3.8" />
     <ellipse cx="5.6" cy="10.6" rx="1.9" ry="2.5" />
     <ellipse cx="9.6" cy="6.6" rx="1.9" ry="2.6" />
     <ellipse cx="14.4" cy="6.6" rx="1.9" ry="2.6" />
     <ellipse cx="18.4" cy="10.6" rx="1.9" ry="2.5" />
    </svg>
    {MENU_BUTTON}
    {!touch && <kbd className="woody-menu__key">G</kbd>}
    <svg className="woody-menu__chevron" viewBox="0 0 24 24" aria-hidden="true">
     <path d="M7 10l5 5 5-5" />
    </svg>
   </button>

   {open && (
    <ul ref={list} id="woody-menu-list" className="woody-menu__list" aria-label={MENU_TITLE}>
     <li className="woody-menu__title" aria-hidden="true">
      {MENU_TITLE}
     </li>
     <li>
      <button type="button" onClick={openCv}>
       {MENU_CV}
      </button>
     </li>
     {places.map((entry) => (
      <li key={entry.place}>
       <button type="button" onClick={() => guide(entry.place)} aria-current={woody.guideTo === entry.place}>
        {entry.ask}
       </button>
      </li>
     ))}
     <li>
      <button type="button" onClick={() => guide(null)} disabled={!woody.guideTo}>
       {MENU_FOLLOW}
      </button>
     </li>
     <li>
      <button type="button" onClick={takePhotos}>
       {PHOTO.menu}
       {!touch && <kbd className="woody-menu__key">P</kbd>}
      </button>
     </li>
     <li>
      <button type="button" onClick={toggleTips} aria-pressed={!woody.tips}>
       {woody.tips ? MENU_MUTE : MENU_UNMUTE}
      </button>
     </li>
    </ul>
   )}
  </div>
 );
}

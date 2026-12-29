import { useEffect, useRef, useState } from "react";
import { Badge } from "../achievements/Badge";
import { ACHIEVEMENTS, SEASONAL } from "../achievements/list";
import { isUnlocked, progressOf, startOver, unlockedCount } from "../achievements/store";
import { WINKS } from "../content/guinos";
import { CREDITS } from "../content/credits";
import { events } from "../experience/state";
import { season } from "../game/season";
import { askForCredits } from "./creditsRequest";
import { useDialog } from "./useDialog";

const seasonal = SEASONAL.filter((achievement) => achievement.season === season?.id);
const listed = ACHIEVEMENTS.filter((achievement) => !achievement.wink);
const winks = ACHIEVEMENTS.filter((achievement) => achievement.wink);

function useProgress() {
 const [, refresh] = useState(0);
 useEffect(() => {
  const onChange = () => refresh((value) => value + 1);
  events.addEventListener("achievement", onChange);
  events.addEventListener("achievement-progress", onChange);
  return () => {
   events.removeEventListener("achievement", onChange);
   events.removeEventListener("achievement-progress", onChange);
  };
 }, []);
}

function Entry({ achievement }) {
 const unlocked = isUnlocked(achievement.id);
 const progress = progressOf(achievement.id);
 const hidden = achievement.secret && !unlocked;
 return (
  <li className={`achievement${unlocked ? " achievement--unlocked" : ""}${hidden ? " achievement--secret" : ""}`}>
   <Badge achievement={achievement} locked={!unlocked} hidden={hidden} size={64} />
   <div>
    <p className="achievement__group">{achievement.group}</p>
    <h3 className="achievement__name">{hidden ? "???" : achievement.name}</h3>
    <p className="achievement__text">{hidden ? achievement.hint : achievement.description}</p>
    {unlocked ? (
     <p className="achievement__state achievement__state--done">Conseguido</p>
    ) : achievement.goal ? (
     <p className="achievement__state">
      {progress} de {achievement.goal}
      <progress value={progress} max={achievement.goal} aria-label={`Progreso de ${achievement.name}`} />
     </p>
    ) : (
     <p className="achievement__state">{hidden ? "Secreto" : "Sin conseguir"}</p>
    )}
   </div>
  </li>
 );
}

function Winks() {
 const found = winks.filter((achievement) => isUnlocked(achievement.id));
 return (
  <section aria-label={WINKS.title}>
   <h2 className="achievements__season achievements__season--winks">
    {WINKS.title}{" "}
    <span>
     {found.length}/{winks.length}
    </span>
   </h2>
   <p className="achievements__note">{WINKS.found(found.length, winks.length)}</p>
   {found.length > 0 && (
    <ul className="achievements achievements--season">
     {found.map((achievement) => (
      <Entry key={achievement.id} achievement={achievement} />
     ))}
    </ul>
   )}
  </section>
 );
}

export function AchievementsButton({ touch, onOpen }) {
 useProgress();
 return (
  <button type="button" className="quick__trophy" onClick={(event) => (event.currentTarget.blur(), onOpen())}>
   Logros{" "}
   <span>
    {unlockedCount()}/{ACHIEVEMENTS.length}
   </span>
   {!touch && <kbd className="woody-menu__key">L</kbd>}
  </button>
 );
}

export function AchievementsPanel({ onClose }) {
 const card = useRef(null);
 const [confirming, setConfirming] = useState(false);
 useDialog(card, onClose, { focus: ".sheet__scroll" });
 useProgress();

 return (
  <div className="sheet" role="dialog" aria-modal="true" aria-label="Logros" onClick={onClose}>
   <div ref={card} className="sheet__card sheet__card--narrow" onClick={(event) => event.stopPropagation()}>
    <header className="sheet__bar">
     <p className="sheet__name">
      Logros{" "}
      <span>
       {unlockedCount()}/{ACHIEVEMENTS.length}
      </span>
     </p>
     <button type="button" className="modal__close sheet__close" aria-label="Cerrar" onClick={onClose}>
      ×
     </button>
    </header>
    <div className="sheet__scroll" tabIndex={-1}>
     <ul className="achievements">
      {listed.map((achievement) => (
       <Entry key={achievement.id} achievement={achievement} />
      ))}
     </ul>
     <Winks />
     {seasonal.length > 0 && (
      <section aria-label={season.name}>
       <h2 className="achievements__season">{season.name}</h2>
       <ul className="achievements achievements--season">
        {seasonal.map((achievement) => (
         <Entry key={achievement.id} achievement={achievement} />
        ))}
       </ul>
      </section>
     )}
     {isUnlocked("fin") && (
      <p className="achievements__credits">
       <button
        type="button"
        onClick={() => {
         onClose();
         askForCredits();
        }}
       >
        {CREDITS.replay}
       </button>
      </p>
     )}
     <p className="achievements__note">¿Te falta algún secreto? Acaricia a Woody y te dará una pista.</p>
     <p className="achievements__note">El progreso se guarda solo en este navegador.</p>
     {confirming ? (
      <p className="achievements__reset">
       ¿Empezar de cero? Se borran los logros, las misiones y los récords de este navegador.{" "}
       <button type="button" onClick={startOver}>
        Sí, empezar de cero
       </button>
       <button type="button" onClick={() => setConfirming(false)}>
        Cancelar
       </button>
      </p>
     ) : (
      <p className="achievements__reset">
       <button type="button" onClick={() => setConfirming(true)}>
        Reiniciar progreso
       </button>
      </p>
     )}
    </div>
   </div>
  </div>
 );
}

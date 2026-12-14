import { useEffect, useRef } from "react";
import { invite } from "../experience/state";

const Key = ({ children, wide }) => <kbd className={`key${wide ? " key--wide" : ""}`}>{children}</kbd>;

const MoveKeys = () => (
 <span className="keys-cluster">
  <Key>W</Key>
  <span className="keys-cluster__row">
   <Key>A</Key>
   <Key>S</Key>
   <Key>D</Key>
  </span>
 </span>
);

const Icon = ({ children, box = 64 }) => (
 <svg className="control__icon" viewBox={`0 0 ${box} ${box}`} aria-hidden="true">
  {children}
 </svg>
);

const WheelIcon = () => (
 <Icon>
  <rect x="19" y="6" width="26" height="46" rx="13" />
  <rect className="control__fill" x="29.5" y="13" width="5" height="11" rx="2.5" />
  <path d="M32 31v15m-5-5 5 5 5-5" />
 </Icon>
);

const StickIcon = ({ pushed }) => (
 <Icon>
  <circle cx="32" cy="32" r="24" />
  <circle className="control__fill" cx={pushed ? 47 : 32} cy={pushed ? 17 : 32} r="10" />
 </Icon>
);

const TapIcon = () => (
 <Icon box={24}>
  <path d="M9 11V5.5a1.5 1.5 0 0 1 3 0V11m0-1.5a1.5 1.5 0 0 1 3 0V11m0-.5a1.5 1.5 0 0 1 3 0V15a6 6 0 0 1-6 6h-.5a6 6 0 0 1-4.6-2.2L4 15.2a1.6 1.6 0 0 1 2.4-2L9 15" />
 </Icon>
);

const JumpIcon = () => (
 <Icon>
  <circle cx="32" cy="32" r="24" />
  <path d="M32 43V21m-9 9 9-9 9 9" />
 </Icon>
);

const PinchIcon = () => (
 <Icon>
  <path d="M10 54l16-16m0 11V38H15M54 10 38 26m0-11v11h11" />
 </Icon>
);

const KEY_CONTROLS = [
 { action: "Moverte", detail: "o las flechas", art: <MoveKeys /> },
 { action: "Saltar", art: <Key wide>Espacio</Key> },
 { action: "Correr", detail: "mantén pulsado", art: <Key wide>Shift</Key> },
 { action: "Usar", detail: "o clic encima", art: <Key>E</Key> },
 { action: "Zoom", detail: "rueda del ratón", art: <WheelIcon /> },
 { action: "Pausa", art: <Key wide>Esc</Key> },
];

const TOUCH_CONTROLS = [
 { action: "Moverte", detail: "pulgar izquierdo", art: <StickIcon /> },
 { action: "Correr", detail: "lleva el pulgar al borde", art: <StickIcon pushed /> },
 { action: "Saltar", detail: "botón de la derecha", art: <JumpIcon /> },
 { action: "Usar", detail: "toca el objeto", art: <TapIcon /> },
 { action: "Zoom", detail: "pellizca", art: <PinchIcon /> },
];

const hover = (on) => () => (invite.hover = on);
const waves = { onPointerEnter: hover(true), onPointerLeave: hover(false), onFocus: hover(true), onBlur: hover(false) };

const Controls = ({ touch }) => (
 <ul className="controls" aria-label="Controles">
  {(touch ? TOUCH_CONTROLS : KEY_CONTROLS).map((control) => (
   <li key={control.action} className="control">
    <span className="control__art">{control.art}</span>
    <span className="control__label">{control.action}</span>
    {control.detail && <span className="control__detail">{control.detail}</span>}
   </li>
  ))}
 </ul>
);

export function StartOverlay({ visible, intro, ready, touch, onPointerDown, onEnter }) {
 const shown = useRef(intro);
 if (visible) shown.current = intro;
 useEffect(() => {
  if (!visible) return undefined;
  const onKey = (event) => {
   if (event.key !== "Enter" || event.repeat || event.target.closest?.("button, a")) return;
   event.preventDefault();
   onEnter();
  };
  window.addEventListener("keydown", onKey);
  return () => window.removeEventListener("keydown", onKey);
 }, [visible, onEnter]);
 if (shown.current) {
  return (
   <div className={`overlay overlay--intro${visible ? "" : " overlay--hidden"}`} aria-hidden={!visible} onPointerDown={onPointerDown}>
    <header className="intro__title">
     <p className="overlay__eyebrow">Desarrollador frontend</p>
     <h1 className="overlay__title">
      David <span>Llona</span>
     </h1>
     <p className="overlay__lead">Un planeta pequeño para recorrer con Woody, mi perro. Cada rincón guarda una parte de mi trabajo.</p>
     <div className="intro__hint">
      <button type="button" className={`overlay__enter landing${ready ? "" : " landing--waiting"}`} tabIndex={visible ? 0 : -1} disabled={!ready} onClick={onEnter} {...waves}>
       <span className="landing__text">{ready ? "Aterrizar" : "Preparando el planeta…"}</span>
       {ready && (
        <svg className="landing__icon" viewBox="0 0 24 24" aria-hidden="true">
         <path d="M12 4v14m-6-6 6 6 6-6M5 21h14" />
        </svg>
       )}
      </button>
      {ready && !touch && (
       <p className="landing__alt">
        o pulsa <kbd className="key">Intro</kbd>
       </p>
      )}
     </div>
    </header>

    {ready && visible && (
     <button type="button" className="intro__bubble" tabIndex={-1} aria-hidden="true" onClick={onEnter} {...waves}>
      ¡Hola! ¿Bajas a explorar conmigo?
     </button>
    )}

    <footer className="intro__foot">
     <p className="intro__foot-title">Cómo moverte</p>
     <Controls touch={touch} />
    </footer>
   </div>
  );
 }

 return (
  <div className={`overlay${visible ? "" : " overlay--hidden"}`} aria-hidden={!visible} onPointerDown={onPointerDown} onClick={onEnter}>
   <div className="overlay__panel">
    <p className="overlay__eyebrow">En pausa</p>
    <h1 className="overlay__title">
     David <span>Llona</span>
    </h1>
    <p className="overlay__lead">El planeta te espera donde lo dejaste.</p>

    <button type="button" className="overlay__enter" tabIndex={visible ? 0 : -1} disabled={!ready}>
     Seguir explorando
     <span aria-hidden="true">→</span>
    </button>

    <Controls touch={touch} />
    {!touch && <p className="overlay__note">Más atajos: N cambia entre día y noche, M silencia el sonido y G abre el menú de Woody.</p>}
   </div>
  </div>
 );
}

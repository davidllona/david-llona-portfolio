import { useCallback, useEffect, useRef, useState } from "react";
import { invite } from "../experience/state";
import { useMenuKeys } from "./useMenuKeys";
import { ShipConsole } from "./ShipConsole";
import { readSaved, writeSaved } from "../game/saved";

const SEEN = "consola-nave";

const Key = ({ children, wide, accent, press }) => (
 <kbd className={`key${wide ? " key--wide" : ""}${accent ? " key--accent" : ""}`} style={press === undefined ? undefined : { "--press": press }}>
  {children}
 </kbd>
);

const MoveKeys = () => (
 <span className="keys-cluster">
  <Key press={0}>W</Key>
  <span className="keys-cluster__row">
   <Key press={1}>A</Key>
   <Key press={2}>S</Key>
   <Key press={3}>D</Key>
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

const PauseIcon = () => (
 <Icon>
  <circle cx="32" cy="32" r="24" />
  <path d="M27 23v18m10-18v18" />
 </Icon>
);

const KeyboardIcon = () => (
 <svg className="intro__toggle-icon" viewBox="0 0 24 24" aria-hidden="true">
  <rect x="2.5" y="6" width="19" height="12" rx="2.5" />
  <path d="M6.5 10h1m3 0h1m3 0h1m3 0h.5M7.5 14h9" />
 </svg>
);

const HandIcon = () => (
 <svg className="intro__toggle-icon" viewBox="0 0 24 24" aria-hidden="true">
  <path d="M9 11V5.5a1.5 1.5 0 0 1 3 0V11m0-1.5a1.5 1.5 0 0 1 3 0V11m0-.5a1.5 1.5 0 0 1 3 0V15a6 6 0 0 1-6 6h-.5a6 6 0 0 1-4.6-2.2L4 15.2a1.6 1.6 0 0 1 2.4-2L9 15" />
 </svg>
);

const BallIcon = () => (
 <Icon box={24}>
  <circle cx="12" cy="12" r="8.5" />
  <path d="M5.6 6.4c3.4 2.4 3.4 8.8 0 11.2M18.4 6.4c-3.4 2.4-3.4 8.8 0 11.2" />
 </Icon>
);

const KEY_CONTROLS = [
 { action: "Moverte", detail: "o las flechas", art: <MoveKeys /> },
 { action: "Saltar", art: <Key wide>Espacio</Key> },
 { action: "Correr", detail: "mantén pulsado", art: <Key wide>Shift</Key> },
 { action: "Usar", detail: "o clic encima", art: <Key accent>E</Key> },
 { action: "Pelota", detail: "Woody la trae", art: <Key>F</Key> },
 { action: "Zoom", detail: "rueda del ratón", art: <WheelIcon /> },
 { action: "Pausa", art: <Key wide>Esc</Key> },
];

const TOUCH_CONTROLS = [
 { action: "Moverte", detail: "pulgar izquierdo", art: <StickIcon /> },
 { action: "Correr", detail: "lleva el pulgar al borde", art: <StickIcon pushed /> },
 { action: "Saltar", detail: "botón de la derecha", art: <JumpIcon /> },
 { action: "Usar", detail: "toca el objeto", art: <TapIcon /> },
 { action: "Pelota", detail: "Woody la trae", art: <BallIcon /> },
 { action: "Zoom", detail: "pellizca", art: <PinchIcon /> },
 { action: "Pausa", detail: "botón de arriba", art: <PauseIcon /> },
];

const hover = (on) => () => (invite.hover = on);
const waves = { onPointerEnter: hover(true), onPointerLeave: hover(false), onFocus: hover(true), onBlur: hover(false) };

const IntroControls = ({ touch }) => (
 <section id="intro-controles" className="console console--controls" aria-label="Controles">
  <div className="console__bar" aria-hidden="true">
   <span className="console__dots" />
   <span className="console__name">controles</span>
  </div>
  <ul className="intro__controls">
   {(touch ? TOUCH_CONTROLS : KEY_CONTROLS).map((control, i) => (
    <li key={control.action} className="intro__control" style={{ "--i": i }}>
     <span className="control__art">{control.art}</span>
     <span className="control__label">{control.action}</span>
     {control.detail && <span className="control__detail">{control.detail}</span>}
    </li>
   ))}
  </ul>
 </section>
);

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
 // Quien ya estuvo aquí no espera a que la consola se escriba otra vez
 const [typed, setTyped] = useState(() => readSaved(SEEN) === true);
 const finish = useCallback(() => {
  setTyped(true);
  writeSaved(SEEN, true);
 }, []);
 const [controls, setControls] = useState(false);
 const writing = visible && ready && shown.current && !typed;
 useEffect(() => {
  if (!writing) return undefined;
  window.addEventListener("pointerdown", finish);
  return () => window.removeEventListener("pointerdown", finish);
 }, [writing, finish]);
 useEffect(() => {
  if (!visible) return undefined;
  const onKey = (event) => {
   if (event.repeat || event.metaKey || event.ctrlKey || event.altKey) return;
   if (writing) finish();
   if (event.key !== "Enter" || event.target.closest?.("button, a")) return;
   event.preventDefault();
   onEnter();
  };
  window.addEventListener("keydown", onKey);
  return () => window.removeEventListener("keydown", onKey);
 }, [visible, writing, finish, onEnter]);
 const panel = useRef(null);
 useMenuKeys(panel, { active: visible, focus: !intro });
 if (shown.current) {
  const focusable = visible ? 0 : -1;
  return (
   <div ref={panel} className={`overlay overlay--intro${visible ? "" : " overlay--hidden"}`} aria-hidden={!visible} onPointerDown={onPointerDown}>
    <div className="intro__column">
     <header className="intro__head">
      <p className="intro__eyebrow">Desarrollador frontend</p>
      <h1 className="intro__name">
       David <span>Llona</span>
      </h1>
     </header>
     <ShipConsole running={ready && visible} complete={typed} onDone={finish} />
     {controls && <IntroControls touch={touch} />}
     <div className="intro__actions">
      <button type="button" className={`overlay__enter intro__land${typed ? " intro__land--shown" : ""}`} tabIndex={focusable} disabled={!ready} onClick={onEnter} {...waves}>
       aterrizar
      </button>
      <button type="button" className="intro__toggle" tabIndex={focusable} aria-expanded={controls} aria-controls="intro-controles" onClick={() => setControls((open) => !open)}>
       {touch ? <HandIcon /> : <KeyboardIcon />}
       {controls ? "Ocultar controles" : "Ver controles"}
      </button>
     </div>
     {!touch && (
      <p className={`intro__hint${typed ? " intro__hint--shown" : ""}`} aria-hidden="true">
       o pulsa <kbd>Enter</kbd>
      </p>
     )}
     <a className="intro__quick" href="/cv" tabIndex={focusable}>
      Versión rápida (sin 3D)
     </a>
    </div>

    {ready && visible && (
     <button type="button" className="intro__bubble" tabIndex={-1} aria-hidden="true" onClick={onEnter} {...waves}>
      ¡Hola! ¿Bajas a explorar conmigo?
     </button>
    )}
   </div>
  );
 }

 return (
  <div ref={panel} className={`overlay${visible ? "" : " overlay--hidden"}`} aria-hidden={!visible} onPointerDown={onPointerDown} onClick={onEnter}>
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
    {!touch && <p className="overlay__note">Más atajos: Esc o Intro para seguir, N cambia entre día y noche, M silencia el sonido, G abre el menú de Woody, L los logros, P las fotos y + y − acercan y alejan.</p>}
   </div>
  </div>
 );
}

import { useEffect, useRef, useState } from "react";
import * as world from "../experience/state";

const { input, queueAction, releaseMovement, ui3d } = world;

const STICK_RADIUS = 60; // px que hay que arrastrar para empujar a fondo
const DEAD = 0.1; // un toque mínimo no mueve
// Lo que dice el botón de usar: lo mismo que el aviso de la escena, sin la letra pequeña (lo que va tras los dos puntos).
const short = (text) => text.split(":")[0].trim();

// Controles táctiles (rehechos en el objetivo 29): joystick flotante en la
// mitad izquierda —aparece donde se apoya el pulgar; empujado casi a fondo,
// corre—, botón de salto y, cuando hay algo que usar cerca, un botón de acción
// que dice QUÉ hace («Sentarse en el banco», «Coger el balón»…), como el aviso
// de la escena. El resto de la pantalla queda libre para tocar los objetos.
// Escriben en `input`, igual que el teclado. El joystick se mueve por ref, sin
// renders en cada gesto.
export function TouchControls({ onPause }) {
 const base = useRef(null);
 const knob = useRef(null);
 const finger = useRef(null); // { id, x, y } del dedo que lleva el joystick

 useEffect(() => releaseMovement, []);

 // El botón de acción solo aparece cuando hay algo que usar cerca: se mira el aviso de la escena.
 // (Antes leía un dato que ya no existía y el botón no salía nunca: en móvil no se podía usar nada.)
 const [hint, setHint] = useState(ui3d.hint?.text ?? null);
 const [covered, setCovered] = useState(false); // hay una carta abierta: los controles se retiran
 useEffect(() => {
  // (Con una carta abierta no hay nada que usar: el botón se va.)
  const timer = window.setInterval(() => {
   setHint(world.ui.open ? null : (ui3d.hint?.text ?? null));
   setCovered(world.ui.open > 0);
  }, 120);
  return () => window.clearInterval(timer);
 }, []);

 const setKnob = (x, y) => {
  knob.current.style.transform = `translate(${x}px, ${y}px)`;
 };

 const onPointerDown = (event) => {
  if (finger.current) return;
  event.currentTarget.setPointerCapture(event.pointerId);
  finger.current = { id: event.pointerId, x: event.clientX, y: event.clientY };
  // El joystick aparece donde se apoya el pulgar.
  base.current.style.left = `${event.clientX}px`;
  base.current.style.top = `${event.clientY}px`;
  base.current.classList.add("touch__stick--active");
 };

 const onPointerMove = (event) => {
  if (finger.current?.id !== event.pointerId) return;
  let dx = event.clientX - finger.current.x;
  let dy = event.clientY - finger.current.y;
  const length = Math.hypot(dx, dy);
  if (length > STICK_RADIUS) {
   dx = (dx / length) * STICK_RADIUS;
   dy = (dy / length) * STICK_RADIUS;
  }
  setKnob(dx, dy);
  const push = Math.min(1, length / STICK_RADIUS);
  input.stick.x = push < DEAD ? 0 : dx / STICK_RADIUS;
  input.stick.y = push < DEAD ? 0 : dy / STICK_RADIUS;
  // (A fondo se corre: el aro se enciende.)
  base.current.classList.toggle("touch__stick--run", push > 0.82);
 };

 const onPointerEnd = (event) => {
  if (finger.current?.id !== event.pointerId) return;
  finger.current = null;
  input.stick.x = input.stick.y = 0;
  setKnob(0, 0);
  base.current.style.left = "";
  base.current.style.top = "";
  base.current.classList.remove("touch__stick--active", "touch__stick--run");
 };

 return (
  <div className={`touch${covered ? " touch--covered" : ""}`} onContextMenu={(event) => event.preventDefault()}>
   <div
    className="touch__zone"
    onPointerDown={onPointerDown}
    onPointerMove={onPointerMove}
    onPointerUp={onPointerEnd}
    onPointerCancel={onPointerEnd}
   />
   <div ref={base} className="touch__stick" aria-hidden="true">
    <div ref={knob} className="touch__knob" />
   </div>

   <button
    type="button"
    className="touch__button touch__jump"
    aria-label="Saltar"
    onPointerDown={() => {
     input.jumpQueued = true;
    }}
   >
    <svg viewBox="0 0 24 24" aria-hidden="true">
     <path d="M12 19V6M6 11l6-6 6 6" />
    </svg>
    <span>Saltar</span>
   </button>

   {hint && (
    <button type="button" className="touch__button touch__action" onPointerDown={queueAction}>
     <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M9 11V5.5a1.5 1.5 0 0 1 3 0V11m0-1.5a1.5 1.5 0 0 1 3 0V11m0-.5a1.5 1.5 0 0 1 3 0V15a6 6 0 0 1-6 6h-.5a6 6 0 0 1-4.6-2.2L4 15.2a1.6 1.6 0 0 1 2.4-2L9 15" />
     </svg>
     <span>{short(hint)}</span>
    </button>
   )}

   <button type="button" className="touch__button touch__pause" aria-label="Pausa" onClick={onPause}>
    <span aria-hidden="true">II</span>
   </button>
  </div>
 );
}

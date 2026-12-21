import { useCallback, useEffect, useRef, useState } from "react";
import { itemsOf } from "../achievements/store";
import { emit, events } from "../experience/state";
import { useDialog } from "./useDialog";

const SKY_WIDTH = 300;
const VIEW = 100;
const STEP = 34;
const OPEN_GUARD = 450;
const MENU_KEYS = { sideways: false };
const BIG_DIPPER = [
 { x: 186, y: 36 },
 { x: 199, y: 31 },
 { x: 210, y: 35 },
 { x: 222, y: 40 },
 { x: 224, y: 55 },
 { x: 241, y: 57 },
 { x: 243, y: 43 },
];
const TARGETS = [
 { id: "luna", x: 52, y: 42, r: 15, label: "La luna", text: "La luna, con sus cráteres. En The Twisted Moon se ve mucho más cerca." },
 { id: "twisted", x: 132, y: 30, r: 11, label: "The Twisted Moon", text: "The Twisted Moon: una luna torcida donde siempre es de noche. El cohete te lleva." },
 { id: "cosmic", x: 272, y: 40, r: 12, label: "The Cosmic Lab", text: "The Cosmic Lab: lo que le apasiona a David, del cine a sus apps. También se llega en cohete." },
];
const GOAL = [...TARGETS.map((one) => one.id), "osa"];
const STARS = Array.from({ length: 150 }, (_, i) => ({ x: (i * 53.3) % SKY_WIDTH, y: (i * 61.7) % VIEW, size: 0.25 + ((i * 7) % 5) * 0.14 }));
const CRATERS = [[-5, -4, 3.2], [4, 3, 2.4], [-2, 7, 1.8], [6, -6, 1.6], [-8, 4, 1.3]];

export function Telescope() {
 const [open, setOpen] = useState(false);
 useEffect(() => {
  const onAsk = () => setOpen(true);
  events.addEventListener("telescope", onAsk);
  return () => events.removeEventListener("telescope", onAsk);
 }, []);
 const close = useCallback(() => setOpen(false), []);
 return open ? <Eyepiece onClose={close} /> : null;
}

function Eyepiece({ onClose }) {
 const [pan, setPan] = useState(0);
 const [seen, setSeen] = useState(() => itemsOf("astronomo"));
 const [caption, setCaption] = useState("Arrastra para recorrer el cielo y toca lo que te llame la atención.");
 const [dipper, setDipper] = useState(0);
 const sheet = useRef(null);
 const lens = useRef(null);
 const drag = useRef(null);
 const slid = useRef(false);
 const openedAt = useRef(performance.now());
 useDialog(sheet, onClose, MENU_KEYS);
 const move = useCallback((by) => setPan((now) => Math.min(SKY_WIDTH - VIEW, Math.max(0, now + by))), []);
 useEffect(() => {
  const onKey = (event) => {
   if (event.key === "ArrowLeft" || event.code === "KeyA") move(-STEP);
   if (event.key === "ArrowRight" || event.code === "KeyD") move(STEP);
  };
  window.addEventListener("keydown", onKey);
  return () => window.removeEventListener("keydown", onKey);
 }, [move]);
 const discover = (id, text) => {
  setCaption(text);
  if (seen.includes(id)) return;
  setSeen([...seen, id]);
  emit("sky", { id });
 };
 const pickStar = (i) => {
  if (dipper === BIG_DIPPER.length || i !== dipper) return;
  setDipper(i + 1);
  if (i + 1 === BIG_DIPPER.length) discover("osa", "La Osa Mayor: siete estrellas que dibujan un cazo.");
  else setCaption("Sigue la estrella que parpadea.");
 };
 // En táctil, el mismo toque que abre el telescopio suelta luego un clic sobre el fondo: ese no lo cierra
 const outside = () => {
  if (performance.now() - openedAt.current > OPEN_GUARD) onClose();
 };
 const onPointerDown = (event) => {
  drag.current = { x: event.clientX, pan };
  slid.current = false;
 };
 const onPointerMove = (event) => {
  if (!drag.current) return;
  const width = lens.current.getBoundingClientRect().width;
  const dx = event.clientX - drag.current.x;
  if (Math.abs(dx) > 6) slid.current = true;
  setPan(Math.min(SKY_WIDTH - VIEW, Math.max(0, drag.current.pan - (dx / width) * VIEW)));
 };
 const onPointerUp = () => {
  drag.current = null;
 };
 const tapped = (action) => () => {
  if (!slid.current) action();
 };
 const at = (x) => `${((x - pan) / VIEW) * 100}%`;
 const inView = (x) => x > pan && x < pan + VIEW;
 const lines = BIG_DIPPER.slice(1, Math.max(1, dipper)).map((star, i) => [BIG_DIPPER[i], star]);

 return (
  <div className="stargaze" role="dialog" aria-modal="true" aria-label="El cielo por el telescopio" onClick={outside}>
   <div ref={sheet} className="stargaze__frame" onClick={(event) => event.stopPropagation()}>
    <div ref={lens} className="stargaze__lens telescope__lens" onPointerDown={onPointerDown} onPointerMove={onPointerMove} onPointerUp={onPointerUp} onPointerCancel={onPointerUp}>
     <svg className="stargaze__sky" viewBox={`${pan} 0 ${VIEW} ${VIEW}`} aria-hidden="true">
      <defs>
       <radialGradient id="telescopio-luna" cx="40%" cy="38%">
        <stop offset="0" stopColor="#f6f1e4" />
        <stop offset="1" stopColor="#a9a4b6" />
       </radialGradient>
       <radialGradient id="telescopio-twisted" cx="38%" cy="35%">
        <stop offset="0" stopColor="#b48cff" />
        <stop offset="1" stopColor="#3b2370" />
       </radialGradient>
       <radialGradient id="telescopio-cosmic" cx="38%" cy="35%">
        <stop offset="0" stopColor="#8ff0ff" />
        <stop offset="1" stopColor="#1d4f8f" />
       </radialGradient>
      </defs>
      {STARS.map((star, i) => (
       <circle key={i} cx={star.x} cy={star.y} r={star.size * 0.35} />
      ))}
      <circle cx="272" cy="40" r="22" className="telescope__nebula" />
      <circle cx="52" cy="42" r="15" className="telescope__body" style={{ fill: "url(#telescopio-luna)" }} />
      {CRATERS.map(([dx, dy, r], i) => (
       <circle key={i} cx={52 + dx} cy={42 + dy} r={r} className="telescope__crater" />
      ))}
      <ellipse cx="132" cy="30" rx="19" ry="4.5" className="telescope__ring telescope__ring--back" />
      <circle cx="132" cy="30" r="11" className="telescope__body" style={{ fill: "url(#telescopio-twisted)" }} />
      <path d="M113 30a19 4.5 0 0 0 38 0" className="telescope__ring" />
      <circle cx="150" cy="17" r="2.4" className="telescope__body" style={{ fill: "#ffb056" }} />
      <circle cx="272" cy="40" r="12" className="telescope__body" style={{ fill: "url(#telescopio-cosmic)" }} />
      <ellipse cx="272" cy="40" rx="12" ry="3" className="telescope__band" transform="rotate(-18 272 40)" />
      {lines.map(([a, b]) => (
       <line key={b.x} x1={a.x} y1={a.y} x2={b.x} y2={b.y} />
      ))}
     </svg>
     {TARGETS.map((target) => (
      <button
       key={target.id}
       type="button"
       className={`telescope__target${seen.includes(target.id) ? " telescope__target--seen" : ""}`}
       style={{ left: at(target.x), top: `${target.y}%`, "--r": `${(target.r / VIEW) * 200}%` }}
       aria-label={target.label}
       tabIndex={inView(target.x) ? 0 : -1}
       onClick={tapped(() => discover(target.id, target.text))}
      />
     ))}
     {BIG_DIPPER.map((star, i) => (
      <button
       key={star.x}
       type="button"
       className={`stargaze__star${i < dipper ? " stargaze__star--on" : ""}${i === dipper ? " stargaze__star--next" : ""}`}
       style={{ left: at(star.x), top: `${star.y}%`, "--size": `${i === dipper ? 10 : 7}px` }}
       aria-label={i < dipper ? "Estrella de la Osa Mayor" : i === dipper ? "La estrella que parpadea" : "Una estrella"}
       tabIndex={inView(star.x) ? 0 : -1}
       onClick={tapped(() => pickStar(i))}
      />
     ))}
     <p className="stargaze__caption" aria-live="polite">
      {caption}
     </p>
    </div>
    <div className="telescope__pan">
     <button type="button" className="telescope__arrow" aria-label="Mirar a la izquierda" disabled={pan <= 0} onClick={() => move(-STEP)}>
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7" /></svg>
     </button>
     <span className="telescope__found">
      {seen.length}/{GOAL.length} encontrados
     </span>
     <button type="button" className="telescope__arrow" aria-label="Mirar a la derecha" disabled={pan >= SKY_WIDTH - VIEW} onClick={() => move(STEP)}>
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5l7 7-7 7" /></svg>
     </button>
    </div>
    <button type="button" className="stargaze__close" aria-label="Dejar de mirar" onClick={onClose}>
     ×
    </button>
   </div>
  </div>
 );
}

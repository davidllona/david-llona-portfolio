import { useEffect, useState } from "react";

const LINES = [
 ["destino", "the-living-world"],
 ["tripulación", "david, woody"],
 ["estado", "listo para aterrizar"],
];
const LENGTHS = LINES.map(([key, value]) => key.length + 1 + value.length);
const STARTS = LENGTHS.map((_, i) => LENGTHS.slice(0, i).reduce((sum, length) => sum + length, 0));
const TOTAL = STARTS.at(-1) + LENGTHS.at(-1);
const TYPING = { pause: 700, step: 34 };

const reducedMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

function useTyping(running, complete) {
 const [typed, setTyped] = useState(() => (reducedMotion() ? TOTAL : 0));
 useEffect(() => {
  if (!running || complete || reducedMotion()) return undefined;
  const start = performance.now() + TYPING.pause;
  const timer = window.setInterval(() => {
   const count = Math.min(TOTAL, Math.max(0, Math.floor((performance.now() - start) / TYPING.step)));
   setTyped(count);
   if (count === TOTAL) window.clearInterval(timer);
  }, TYPING.step);
  return () => window.clearInterval(timer);
 }, [running, complete]);
 return complete ? TOTAL : typed;
}

function Line({ index, typed, active }) {
 const done = typed === TOTAL;
 const [key, value] = LINES[index];
 const shown = Math.max(0, typed - STARTS[index]);
 return (
  <p className="console__line">
   <span className="visually-hidden">
    {key} {value}
   </span>
   {index <= active && (
    <span aria-hidden="true">
     <span className="console__prompt">&gt; </span>
     <span className="console__key">{key.slice(0, shown)}</span>
     {shown > key.length && " "}
     <span className="console__value">{value.slice(0, Math.max(0, shown - key.length - 1))}</span>
     {index === active && <span className={`console__cursor${done ? " console__cursor--idle" : ""}`} />}
    </span>
   )}
  </p>
 );
}

export function ShipConsole({ running, complete, onDone }) {
 const typed = useTyping(running, complete);
 useEffect(() => {
  if (typed === TOTAL) onDone();
 }, [typed, onDone]);
 const next = STARTS.findIndex((start, i) => typed < start + LENGTHS[i]);
 const active = next === -1 ? LINES.length - 1 : next;
 return (
  <section className="console" aria-label="Consola de la nave">
   <div className="console__bar" aria-hidden="true">
    <span className="console__dots" />
    <span className="console__name">nave · d/ll</span>
   </div>
   <div className="console__body" aria-live="polite">
    {LINES.map((_, i) => (
     <Line key={i} index={i} typed={typed} active={active} />
    ))}
   </div>
  </section>
 );
}

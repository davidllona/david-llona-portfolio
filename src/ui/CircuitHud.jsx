import { Suspense, lazy, useEffect, useRef, useState } from "react";
import { CIRCUIT } from "../content/circuito";
import { RADIO } from "../content/radio";
import { events } from "../experience/state";
import { circuitBoard, lapTime } from "../game/scores";
import { race } from "../worlds/cosmic/circuit/state";
import { useMenuKeys } from "./useMenuKeys";
import { ScoreForm, TopTen } from "./cards/Scores";

const clock = (seconds) => lapTime(Math.max(0, Math.round(seconds * 1000)));
const STEER_REACH = 70;
const Tuner = import.meta.env.DEV && new URLSearchParams(window.location.search).get("debug") === "coche" ? lazy(() => import("./CarTuner")) : null;
// Las líneas de velocidad asoman a partir de 95 km/h y no pasan de un velo suave
const LINES = { from: 95, span: 110, most: 0.55 };
// Milisegundos que aguanta la tira de controles a la vista una vez dada la salida
const KEYS_STAY = 6000;

// El volante deslizante: se arrastra a los lados desde donde se apoyó el dedo
function Wheel() {
 const start = useRef(null), knob = useRef(null);
 const set = (value) => {
  race.touch.steer = value;
  if (!knob.current) return;
  // En vertical el carril es más corto que el recorrido del dedo: el pomo no se sale de él
  const rail = knob.current.parentElement, slide = Math.min(STEER_REACH, (rail.clientWidth - knob.current.offsetWidth) / 2 - 4);
  knob.current.style.transform = `translateX(${value * slide}px) rotate(${value * 90}deg)`;
 };
 return (
  <div
   className="circuit__wheel"
   onPointerDown={(event) => {
    event.currentTarget.setPointerCapture(event.pointerId);
    start.current = event.clientX;
   }}
   onPointerMove={(event) => start.current !== null && set(Math.max(-1, Math.min(1, (event.clientX - start.current) / STEER_REACH)))}
   onPointerUp={() => {
    start.current = null;
    set(0);
   }}
   onPointerCancel={() => {
    start.current = null;
    set(0);
   }}
  >
   <span ref={knob} className="circuit__knob" />
  </div>
 );
}

function Pedal({ name, label, wide }) {
 const press = (on) => () => (race.touch[name] = on);
 return (
  <button type="button" className={`circuit__pedal circuit__pedal--${name}${wide ? " circuit__pedal--wide" : ""}`} onPointerDown={press(true)} onPointerUp={press(false)} onPointerCancel={press(false)} onPointerLeave={press(false)}>
   {label}
  </button>
 );
}

const TALL = window.matchMedia("(orientation: portrait)");
function useTall() {
 const [tall, setTall] = useState(TALL.matches);
 useEffect(() => {
  const onTurn = () => setTall(TALL.matches);
  TALL.addEventListener("change", onTurn);
  return () => TALL.removeEventListener("change", onTurn);
 }, []);
 return tall;
}

// En el móvil se conduce en horizontal: en vertical la carrera se queda parada detrás de este aviso
function Rotate() {
 return (
  <div className="circuit__rotate" role="alertdialog" aria-modal="true" aria-labelledby="circuit-rotate-title">
   <svg className="circuit__phone" viewBox="0 0 64 64" aria-hidden="true">
    <rect x="19" y="7" width="26" height="50" rx="6" />
    <path d="M28 49h8" />
   </svg>
   <h2 id="circuit-rotate-title">{CIRCUIT.rotate}</h2>
   <button type="button" className="cinema__button" onClick={() => race.exit?.()}>
    {CIRCUIT.pause.leave}
   </button>
  </div>
 );
}

function useLive(stage) {
 const fields = useRef({});
 useEffect(() => {
  if (stage === "off") return;
  let frame = 0;
  const tick = () => {
   const hud = race.hud, put = (key, text) => fields.current[key] && fields.current[key].textContent !== text && (fields.current[key].textContent = text);
   put("lap", CIRCUIT.lap(Math.min(hud.lap, hud.laps), hud.laps));
   put("time", clock(hud.time));
   put("lapTime", clock(hud.lapTime));
   put("best", hud.best === null ? "—" : clock(hud.best));
   put("speed", String(Math.round(hud.speed)));
   put("drift", String(hud.drift + hud.chain));
   put("combo", hud.chain ? `×${hud.combo}` : "");
   if (fields.current.lights) fields.current.lights.dataset.lights = hud.lights;
   if (fields.current.lines) fields.current.lines.style.opacity = String(Math.min(LINES.most, Math.max(0, (hud.speed - LINES.from) / LINES.span)));
   frame = requestAnimationFrame(tick);
  };
  tick();
  return () => cancelAnimationFrame(frame);
 }, [stage]);
 return (key) => (node) => (fields.current[key] = node);
}

// Los controles, por grupos y con las teclas dibujadas; se recogen solos al poco de salir y un botón los vuelve a sacar
function Keys({ open, onToggle }) {
 if (!open) {
  return (
   <button type="button" className="circuit__help circuit__help--recogida" aria-expanded="false" onClick={(event) => (event.currentTarget.blur(), onToggle())}>
    {CIRCUIT.controls}
   </button>
  );
 }
 return (
  <ul className="circuit__help" aria-label={CIRCUIT.controls}>
   {CIRCUIT.keys.map(({ keys, label, detail }) => (
    <li key={label}>
     <span className="circuit__caps">
      {keys.map((key) => (
       <kbd key={key} className={`key${key.length > 3 ? " key--wide" : ""}`}>
        {key}
       </kbd>
      ))}
     </span>
     <span className="circuit__does">
      {label}
      {detail && <small>{detail}</small>}
     </span>
    </li>
   ))}
  </ul>
 );
}

// La pausa propia de la carrera: Esc o el botón la abren y la cierran; el porfolio sigue debajo, sin su pausa
function PauseMenu({ touch }) {
 const panel = useRef(null);
 useMenuKeys(panel);
 return (
  <div ref={panel} className="circuit__pause" role="dialog" aria-modal="true" aria-labelledby="circuit-pause-title">
   <h2 id="circuit-pause-title">{CIRCUIT.pause.title}</h2>
   <button type="button" className="cinema__button" onClick={() => race.resume?.()}>
    {CIRCUIT.pause.resume}
    {!touch && <kbd>Esc</kbd>}
   </button>
   <button type="button" className="cinema__button" onClick={() => race.restart?.()}>
    {CIRCUIT.pause.restart}
   </button>
   <button type="button" className="cinema__button cinema__button--leave" onClick={() => race.exit?.()}>
    {CIRCUIT.pause.leave}
   </button>
   {!touch && <p className="circuit__keys">{CIRCUIT.pause.keys}</p>}
  </div>
 );
}

function Result({ laps, game, record, touch }) {
 const panel = useRef(null);
 const [saved, setSaved] = useState(false);
 // Al guardar desaparece el botón que tenía el foco: vuelve a «Otra vez»
 useMenuKeys(panel, { focus: ".circuit__again", guard: true, step: saved });
 useEffect(() => {
  const onSaved = (event) => event.detail?.type === "saved" && setSaved(true);
  events.addEventListener(circuitBoard.channel, onSaved);
  return () => events.removeEventListener(circuitBoard.channel, onSaved);
 }, []);
 const fastest = Math.min(...laps), total = laps.reduce((sum, one) => sum + one, 0), mine = circuitBoard.myBest();
 return (
  <div ref={panel} className="circuit__result" role="dialog" aria-modal="true" aria-labelledby="circuit-result-title">
   <section className="circuit__run">
    <h2 id="circuit-result-title">{CIRCUIT.finish}</h2>
    <p className="circuit__total">
     <b aria-label={`${CIRCUIT.total} ${clock(total)}`}>{clock(total)}</b>
     {record ? <span className="is-record">{CIRCUIT.newBest}</span> : mine && <span>{CIRCUIT.yourBest(lapTime(mine.score))}</span>}
    </p>
    <ol className="circuit__laps">
     {laps.map((one, i) => (
      <li key={i} className={one === fastest ? "is-best" : undefined}>
       <span>{CIRCUIT.lapName(i + 1)}</span>
       {clock(one)}
      </li>
     ))}
    </ol>
    <ScoreForm score={Math.round(total * 1000)} game={game} board={circuitBoard} plain />
   </section>
   <section className="circuit__table">
    <h3>{CIRCUIT.board.card}</h3>
    <TopTen board={circuitBoard} empty={CIRCUIT.board.empty.join(" ")} plain />
   </section>
   <div className="circuit__actions">
    {!touch && <p className="circuit__keys">{CIRCUIT.pause.keys}</p>}
    <button type="button" className="cinema__button circuit__again" onClick={() => race.restart?.()}>
     {CIRCUIT.again}
    </button>
    <button type="button" className="cinema__button cinema__button--leave" onClick={() => race.exit?.()}>
     {CIRCUIT.leave}
     {!touch && <kbd>Esc</kbd>}
    </button>
   </div>
  </div>
 );
}

function Station({ now, touch }) {
 return (
  <div className={`circuit__radio${now ? "" : " is-off"}`} role="status" aria-live="polite">
   <button type="button" className="circuit__dial" aria-label={RADIO.change} onClick={(event) => (event.currentTarget.blur(), race.nextStation?.())}>
    {touch ? CIRCUIT.touch.radio : <kbd>Q</kbd>}
   </button>
   {now ? (
    <span>
     <b>{now.station}</b>
     <em className={now.dj ? "is-dj" : undefined}>{now.title}</em>
    </span>
   ) : (
    <span>
     <em>{RADIO.off}</em>
    </span>
   )}
  </div>
 );
}

export function CircuitHud({ touch }) {
 const [stage, setStage] = useState("off");
 const [paused, setPaused] = useState(false);
 const [now, setNow] = useState(null);
 const [laps, setLaps] = useState([]);
 const [won, setWon] = useState(false);
 const [toast, setToast] = useState(null);
 const [dip, setDip] = useState(0);
 const [heat, setHeat] = useState(0);
 const [flash, setFlash] = useState(0);
 const [count, setCount] = useState(null);
 const [keys, setKeys] = useState(true);
 const field = useLive(stage);
 useEffect(() => {
  race.handheld = Boolean(touch);
  return () => (race.handheld = false);
 }, [touch]);
 useEffect(() => {
  let timer = 0, tidy = 0;
  const say = (text) => {
   setToast(text);
   clearTimeout(timer);
   timer = setTimeout(() => setToast(null), 1800);
  };
  const onCircuit = (event) => {
   const { type, time, record, finish, metres, clean, left } = event.detail ?? {};
   // Subir al coche, volver a empezar o reaparecer cambian de plano de golpe: se abre desde negro
   if (["enter", "lights", "respawn"].includes(type)) setDip((count) => count + 1);
   if (type === "enter" || type === "lights") {
    setStage("lights");
    setLaps([]);
    setHeat((count) => count + 1);
    clearTimeout(tidy);
    setKeys(true);
   } else if (type === "count") setCount(left);
   else if (type === "go") {
    setStage("racing");
    setCount(null);
    say(CIRCUIT.go);
    clearTimeout(tidy);
    tidy = setTimeout(() => setKeys(false), KEYS_STAY);
   } else if (type === "lap") {
    setLaps((list) => [...list, time]);
    if (finish !== null) {
     setStage("done");
     setWon(record);
    }
    say(record ? `${CIRCUIT.newBest} ${clock(finish)}` : clock(time));
   } else if (type === "leap") say([clean && CIRCUIT.clean, CIRCUIT.leap(metres), record && CIRCUIT.newBest].filter(Boolean).join(" · "));
   else if (type === "turbo") setFlash((count) => count + 1);
   else if (type === "exit") setStage("off");
   if (type === "pause") setPaused(true);
   else if (["resume", "lights", "exit"].includes(type)) setPaused(false);
  };
  const onRadio = (event) => setNow(event.detail);
  events.addEventListener("circuit", onCircuit);
  events.addEventListener("radio", onRadio);
  return () => {
   clearTimeout(timer);
   clearTimeout(tidy);
   events.removeEventListener("circuit", onCircuit);
   events.removeEventListener("radio", onRadio);
  };
 }, []);

 const tall = useTall(), driving = stage !== "off", upright = Boolean(touch) && tall && driving && stage !== "done";
 const waited = useRef(false);
 useEffect(() => {
  if (upright) {
   waited.current = true;
   race.pause?.();
  } else if (waited.current) {
   waited.current = false;
   // Si aún no se había dado la salida, la cuenta atrás empieza al girar; a media carrera queda la pausa, que se quita a mano
   if (race.hud.stage === "lights") race.restart?.();
  }
 }, [upright]);
 useEffect(() => {
  if (!touch || !driving) return undefined;
  // Fuera de pantalla completa casi ningún navegador deja fijar la orientación: si se niega, queda el aviso
  try {
   window.screen.orientation?.lock?.("landscape")?.catch?.(() => {});
  } catch {
   return undefined;
  }
  return () => {
   try {
    window.screen.orientation?.unlock?.();
   } catch {
    // Sin la API no hay nada que soltar
   }
  };
 }, [touch, driving]);

 if (stage === "off") return null;
 return (
  <div className={`circuit${touch ? " circuit--touch" : ""}`} role="group" aria-label={CIRCUIT.title}>
   <i ref={field("lines")} className="circuit__lines" aria-hidden="true" />
   {Tuner && (
    <Suspense fallback={null}>
     <Tuner />
    </Suspense>
   )}
   {dip > 0 && <i key={dip} className="circuit__dip" aria-hidden="true" />}
   {flash > 0 && <i key={`turbo-${flash}`} className="circuit__flash" aria-hidden="true" />}
   <div className="circuit__board">
    <b ref={field("lap")} />
    <span>
     {CIRCUIT.time} <em ref={field("time")} />
    </span>
    <span>
     {CIRCUIT.best} <em ref={field("best")} />
    </span>
   </div>
   <div className="circuit__gauge">
    <b ref={field("speed")} />
    <small>{CIRCUIT.speed}</small>
    <span className="circuit__drift">
     {CIRCUIT.drift} <em ref={field("drift")} /> <i ref={field("combo")} />
    </span>
   </div>
   <Station now={now} touch={touch} />
   {paused && <PauseMenu touch={touch} />}
   {stage === "lights" && <div ref={field("lights")} className="circuit__lights" aria-hidden="true"><i /><i /><i /><i /></div>}
   {stage === "lights" && count !== null && (
    <p className="circuit__count" role="status" aria-label={CIRCUIT.count(count)}>
     <b key={count} aria-hidden="true">
      {count}
     </b>
    </p>
   )}
   {toast && (
    <p className="circuit__toast" role="status">
     {toast}
    </p>
   )}
   {stage === "done" && <Result laps={laps} game={`carrera-${heat}`} record={won} touch={touch} />}
   {!touch && stage !== "done" && !paused && <Keys open={keys} onToggle={() => setKeys(true)} />}
   {upright && <Rotate />}
   {touch && stage !== "done" && !paused && (
    <>
     <div className="circuit__top">
      <button type="button" className="cinema__button" onClick={() => race.respawn?.()}>
       {CIRCUIT.touch.reset}
      </button>
      <button type="button" className="cinema__button" onClick={() => race.pause?.()}>
       {CIRCUIT.touch.pause}
      </button>
     </div>
     <Wheel />
     <div className="circuit__pedals">
      <Pedal name="handbrake" label={CIRCUIT.touch.handbrake} />
      <Pedal name="brake" label={CIRCUIT.touch.brake} />
      <Pedal name="throttle" label={CIRCUIT.touch.throttle} wide />
     </div>
    </>
   )}
  </div>
 );
}

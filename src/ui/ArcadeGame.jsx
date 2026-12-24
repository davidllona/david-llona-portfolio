import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { loadExtra, playSample } from "../audio/engine";
import { MACHINE } from "../content/recreativos";
import { emit, events, ui } from "../experience/state";
import { GAMES } from "../game/arcade";
import soundData from "../worlds/cosmic/soundData.json";
import { useMenuKeys } from "./useMenuKeys";
import { ScoreForm, TopTen } from "./cards/Scores";

const KEYS = { ArrowLeft: "left", KeyA: "left", ArrowRight: "right", KeyD: "right", ArrowUp: "up", KeyW: "up", ArrowDown: "down", KeyS: "down", KeyJ: "a", KeyZ: "a", Space: "a", KeyK: "b", KeyX: "b", KeyL: "c", KeyC: "c" };
const NAMES = ["a", "b", "c", "up", "down", "left", "right"];
const PAD = [["up", "▲"], ["left", "◀"], ["right", "▶"], ["down", "▼"]];
// Tras el último golpe se deja ver un momento el final antes de pasar a la puntuación
const AFTER = 1.4;
const typing = (event) => ["INPUT", "TEXTAREA"].includes(event.target?.tagName);
const clip = (name) => `8bit-${name}`;

// Teclado y táctil escriben en el mismo sitio; «pressed» solo dura hasta la siguiente lectura
function createControls() {
 const held = new Set(), fresh = new Set();
 return {
  down: (name) => {
   if (!held.has(name)) fresh.add(name);
   held.add(name);
  },
  up: (name) => held.delete(name),
  clear: () => {
   held.clear();
   fresh.clear();
  },
  read: () => {
   const input = { x: Number(held.has("right")) - Number(held.has("left")), y: Number(held.has("down")) - Number(held.has("up")), held: { a: held.has("a"), b: held.has("b"), c: held.has("c") }, pressed: Object.fromEntries(NAMES.map((name) => [name, fresh.has(name)])) };
   fresh.clear();
   return input;
  },
 };
}

function fit(canvas, field) {
 const rect = canvas.getBoundingClientRect(), ratio = Math.min(2, window.devicePixelRatio || 1);
 const width = Math.round(rect.width * ratio), height = Math.round(rect.height * ratio);
 if (canvas.width !== width || canvas.height !== height) Object.assign(canvas, { width, height });
 const unit = Math.min(width / field.width, height / field.height);
 const ctx = canvas.getContext("2d");
 ctx.setTransform(1, 0, 0, 1, 0, 0);
 ctx.fillStyle = "#000000";
 ctx.fillRect(0, 0, width, height);
 ctx.setTransform(unit, 0, 0, unit, (width - field.width * unit) / 2, (height - field.height * unit) / 2);
 return ctx;
}

// La pantalla: juega la partida o, mientras tanto, la máquina se juega sola
function Screen({ game, live, round, controls, onEnd }) {
 const canvas = useRef(null);
 useEffect(() => {
  let state = game.createGame(), frame, last = performance.now(), after = 0;
  const started = performance.now();
  const tick = (now) => {
   const dt = Math.min(0.05, (now - last) / 1000), time = (now - started) / 1000;
   last = now;
   if (!live) {
    if (state.over) state = game.createGame();
    game.step(state, dt, game.autoplay(state, time));
   } else if (after > 0) {
    after -= dt;
    if (after <= 0) return onEnd(state.score);
   } else {
    const happened = game.step(state, dt, controls.read());
    for (const name of happened) if (game.GAME.sounds[name]) playSample(clip(game.GAME.sounds[name]), { gain: 0.45 });
    if (happened.includes("fin")) after = AFTER;
   }
   const ctx = fit(canvas.current, game.GAME.field);
   // Los puntos de la partida que la máquina juega sola no son de nadie: el marcador espera a cero
   const points = state.score;
   if (!live) state.score = 0;
   game.draw(ctx, state, time);
   state.score = points;
   frame = requestAnimationFrame(tick);
  };
  frame = requestAnimationFrame(tick);
  if (import.meta.env.DEV) window.__world.arcadeGame = { get state() { return state; }, get shown() { return live ? state.score : 0; }, live };
  return () => cancelAnimationFrame(frame);
 }, [game, live, round, controls, onEnd]);
 return <canvas ref={canvas} className="arcade__canvas" aria-label={game.GAME.title} />;
}

function useHold(controls) {
 return (name) => ({
  onPointerDown: (event) => {
   event.preventDefault();
   event.currentTarget.setPointerCapture?.(event.pointerId);
   controls.down(name);
  },
  onPointerUp: () => controls.up(name),
  onPointerCancel: () => controls.up(name),
  onLostPointerCapture: () => controls.up(name),
 });
}

function Cross({ controls }) {
 const hold = useHold(controls);
 return (
  <div className="arcade__cross" role="group" aria-label={MACHINE.pad}>
   {PAD.map(([name, mark]) => (
    <button key={name} type="button" className={`arcade__dir arcade__dir--${name}`} aria-label={name} {...hold(name)}>
     {mark}
    </button>
   ))}
  </div>
 );
}

function Buttons({ game, controls }) {
 const hold = useHold(controls);
 return (
  <div className="arcade__buttons">
   {game.GAME.buttons.map((button) => (
    <button key={button.id} type="button" className="arcade__button" {...hold(button.id)}>
     {button.label}
    </button>
   ))}
  </div>
 );
}

function best(game) {
 const top = game.board.peekTop()?.rows[0]?.score ?? 0;
 return Math.max(top, game.board.myBest()?.score ?? 0);
}

export function ArcadeGame({ touch }) {
 const [id, setId] = useState(null);
 const [phase, setPhase] = useState("start");
 const [round, setRound] = useState(0);
 const [score, setScore] = useState(0);
 const controls = useMemo(createControls, []);
 const game = id ? GAMES[id] : null;
 const end = useRef(null);
 const cabinet = useRef(null);
 useMenuKeys(cabinet, { active: Boolean(game) && phase !== "play", focus: ".arcade__action", step: phase, guard: phase === "end" });
 end.current = (points) => {
  const record = points > 0 && points > (game.board.myBest()?.score ?? 0);
  game.board.noteResult(points);
  setScore(points);
  setPhase("end");
  emit("arcade", { type: "end", id, score: points, record });
 };
 const [onEnd] = useState(() => (points) => end.current(points));

 useEffect(() => {
  const onArcade = (event) => {
   if (event.detail?.type !== "open" || !GAMES[event.detail.id]) return;
   setId(event.detail.id);
   setPhase("start");
  };
  events.addEventListener("arcade", onArcade);
  return () => events.removeEventListener("arcade", onArcade);
 }, []);

 useEffect(() => {
  if (!game) return;
  ui.open += 1;
  const names = [...new Set(Object.values(game.GAME.sounds))].map(clip);
  loadExtra(Object.fromEntries(names.map((name) => [name, soundData[name]])));
  game.board.loadTop();
  return () => {
   ui.open -= 1;
   controls.clear();
   emit("arcade", { type: "close", id: game.GAME.id });
  };
 }, [game, controls]);

 const play = useCallback(() => {
  controls.clear();
  setRound((n) => n + 1);
  setPhase("play");
 }, [controls]);
 const close = () => setId(null);

 useEffect(() => {
  if (!game) return;
  const onKey = (event) => {
   if (event.key === "Escape") return setId(null);
   if (typing(event)) return;
   const name = KEYS[event.code];
   if (event.type === "keyup") return name && controls.up(name);
   if (event.code === "KeyE" && phase !== "play" && phase !== "board") {
    event.preventDefault();
    return play();
   }
   if (!name || phase !== "play") return;
   event.preventDefault();
   controls.down(name);
  };
  window.addEventListener("keydown", onKey);
  window.addEventListener("keyup", onKey);
  return () => {
   window.removeEventListener("keydown", onKey);
   window.removeEventListener("keyup", onKey);
  };
 }, [game, phase, controls, play]);

 if (!game) return null;
 const { GAME } = game;
 const record = best(game);
 return (
  <div className="arcade" role="dialog" aria-modal="true" aria-label={GAME.title}>
   <div ref={cabinet} className="arcade__cabinet">
    <p className="arcade__marquee">{GAME.title}</p>
    <div className="arcade__deck">
     {touch && phase === "play" && <Cross controls={controls} />}
     <div className="arcade__screen">
     <Screen game={game} live={phase === "play"} round={round} controls={controls} onEnd={onEnd} />
     {phase !== "play" && (
      <div className="arcade__overlay" data-phase={phase}>
       <div className="arcade__panel">
       {phase === "start" && (
        <>
         <p className="arcade__title">{GAME.title}</p>
         {!touch && <p className="arcade__press">{MACHINE.press}</p>}
         <p className="arcade__help">{touch ? GAME.help.touch : GAME.help.keys}</p>
         {record > 0 && <p className="arcade__record">{MACHINE.record(record)}</p>}
        </>
       )}
       {phase === "end" && (
        <>
         <p className="arcade__result">{MACHINE.result(score)}</p>
         {score > 0 && <ScoreForm score={score} game={round} board={game.board} />}
        </>
       )}
       {phase === "board" && <TopTen board={game.board} idle={MACHINE.idle} />}
       <div className="arcade__actions">
        {phase !== "board" && (
         <button type="button" className="arcade__action" onClick={play}>
          {phase === "start" ? MACHINE.start : MACHINE.again}
          {!touch && <kbd>E</kbd>}
         </button>
        )}
        <button type="button" className="arcade__action arcade__action--ghost" onClick={() => setPhase(phase === "board" ? "start" : "board")}>
         {phase === "board" ? MACHINE.back : MACHINE.top}
        </button>
       </div>
       </div>
      </div>
     )}
     </div>
     {touch && phase === "play" && <Buttons game={game} controls={controls} />}
    </div>
    <button type="button" className="arcade__exit" onClick={close}>
     {MACHINE.leave}
     {!touch && <kbd>Esc</kbd>}
    </button>
   </div>
  </div>
 );
}

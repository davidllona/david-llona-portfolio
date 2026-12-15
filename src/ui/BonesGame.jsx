import { useEffect, useRef, useState } from "react";
import { HUESOS } from "../content/recreativos";
import { emit, events, ui } from "../experience/state";
import { BONES, advance, createRound } from "../game/bones";
import { huesosBoard } from "../game/scores";
import { ScoreForm, TopTen } from "./cards/Scores";

const KEYS = { ArrowLeft: [-1, 0], KeyA: [-1, 0], ArrowRight: [1, 0], KeyD: [1, 0], ArrowUp: [0, -1], KeyW: [0, -1], ArrowDown: [0, 1], KeyS: [0, 1] };
const COUNT = 3;
const STARS = Array.from({ length: 70 }, (_, i) => ({ x: (i * 7.31) % BONES.field.width, y: (i * 3.77) % BONES.field.height, size: (i % 3) * 0.02 + 0.02 }));

function drawBone(ctx, x, y, turn, scale) {
 ctx.save();
 ctx.translate(x, y);
 ctx.rotate(turn);
 ctx.fillStyle = "#fff6dc";
 ctx.fillRect(-0.32 * scale, -0.08 * scale, 0.64 * scale, 0.16 * scale);
 for (const [dx, dy] of [[-0.32, -0.1], [-0.32, 0.1], [0.32, -0.1], [0.32, 0.1]]) {
  ctx.beginPath();
  ctx.arc(dx * scale, dy * scale, 0.12 * scale, 0, Math.PI * 2);
  ctx.fill();
 }
 ctx.restore();
}

function drawWoody(ctx, woody, blink) {
 ctx.save();
 ctx.translate(woody.x, woody.y);
 ctx.scale(woody.turn < 0 ? -1 : 1, 1);
 ctx.globalAlpha = blink ? 0.35 : 1;
 ctx.fillStyle = "#3b2416";
 ctx.beginPath();
 ctx.ellipse(-0.1, 0.32, 0.42, 0.26, 0, 0, Math.PI * 2);
 ctx.fill();
 ctx.fillStyle = "#5b3a22";
 ctx.beginPath();
 ctx.ellipse(0.12, -0.02, 0.28, 0.24, 0, 0, Math.PI * 2);
 ctx.fill();
 ctx.beginPath();
 ctx.ellipse(0.36, 0.06, 0.14, 0.1, 0, 0, Math.PI * 2);
 ctx.fill();
 ctx.fillStyle = "#1a0f08";
 ctx.beginPath();
 ctx.ellipse(-0.06, -0.12, 0.09, 0.2, -0.4, 0, Math.PI * 2);
 ctx.fill();
 ctx.fillStyle = "#ffffff";
 ctx.beginPath();
 ctx.arc(0.2, -0.08, 0.04, 0, Math.PI * 2);
 ctx.fill();
 // El casco: una burbuja de cristal con un brillo, como el que lleva en el planeta
 ctx.strokeStyle = "rgba(190, 250, 255, 0.9)";
 ctx.lineWidth = 0.05;
 ctx.fillStyle = "rgba(160, 235, 255, 0.16)";
 ctx.beginPath();
 ctx.arc(0.12, -0.02, 0.46, 0, Math.PI * 2);
 ctx.fill();
 ctx.stroke();
 ctx.strokeStyle = "rgba(255, 255, 255, 0.7)";
 ctx.beginPath();
 ctx.arc(0.12, -0.02, 0.36, -2.4, -1.6);
 ctx.stroke();
 ctx.restore();
}

function drawRock(ctx, rock) {
 const trail = ctx.createLinearGradient(rock.x, rock.y, rock.x - rock.vx * 0.35, rock.y - rock.vy * 0.35);
 trail.addColorStop(0, "rgba(255, 140, 60, 0.85)");
 trail.addColorStop(1, "rgba(255, 60, 160, 0)");
 ctx.strokeStyle = trail;
 ctx.lineWidth = rock.size * 1.4;
 ctx.lineCap = "round";
 ctx.beginPath();
 ctx.moveTo(rock.x, rock.y);
 ctx.lineTo(rock.x - rock.vx * 0.35, rock.y - rock.vy * 0.35);
 ctx.stroke();
 ctx.save();
 ctx.translate(rock.x, rock.y);
 ctx.rotate(rock.spin);
 ctx.fillStyle = "#6c5a7c";
 ctx.beginPath();
 for (let i = 0; i < 7; i++) {
  const a = (i / 7) * Math.PI * 2, r = rock.size * (0.8 + ((i * 37) % 5) * 0.06);
  ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
 }
 ctx.fill();
 ctx.restore();
}

function draw(ctx, round, size) {
 const { width, height } = BONES.field;
 const unit = Math.min(size.width / width, size.height / height);
 ctx.setTransform(1, 0, 0, 1, 0, 0);
 ctx.fillStyle = "#07051a";
 ctx.fillRect(0, 0, size.width, size.height);
 ctx.setTransform(unit, 0, 0, unit, (size.width - width * unit) / 2, (size.height - height * unit) / 2);
 const sky = ctx.createLinearGradient(0, 0, 0, height);
 sky.addColorStop(0, "#120a30");
 sky.addColorStop(1, "#2a0d3a");
 ctx.fillStyle = sky;
 ctx.fillRect(0, 0, width, height);
 ctx.fillStyle = "rgba(255, 255, 255, 0.7)";
 for (const star of STARS) ctx.fillRect(star.x, star.y, star.size, star.size);
 ctx.strokeStyle = "rgba(255, 79, 200, 0.6)";
 ctx.lineWidth = 0.06;
 ctx.strokeRect(0.03, 0.03, width - 0.06, height - 0.06);
 for (const bone of round.bones) drawBone(ctx, bone.x, bone.y + Math.sin(bone.spin) * 0.1, Math.sin(bone.spin * 0.7) * 0.6, 1);
 for (const rock of round.meteors) drawRock(ctx, rock);
 drawWoody(ctx, round.woody, round.shield > 0 && Math.floor(round.shield * 10) % 2 === 0);
}

const pointerMove = (pointer, round, rect) => {
 if (!pointer.on) return null;
 const { width, height } = BONES.field;
 const unit = Math.min(rect.width / width, rect.height / height);
 const x = (pointer.x - rect.left - (rect.width - width * unit) / 2) / unit, y = (pointer.y - rect.top - (rect.height - height * unit) / 2) / unit;
 const dx = x - round.woody.x, dy = y - round.woody.y, far = Math.hypot(dx, dy);
 return far < 0.15 ? { x: 0, y: 0 } : { x: dx / Math.max(far, 0.6), y: dy / Math.max(far, 0.6) };
};

function Field({ onEnd }) {
 const canvas = useRef(null);
 const hud = useRef(null);
 useEffect(() => {
  const round = createRound();
  const held = new Set();
  const pointer = { on: false, x: 0, y: 0 };
  let count = COUNT, last = performance.now(), frame;
  const onKey = (event) => {
   if (!KEYS[event.code]) return;
   event.preventDefault();
   if (event.type === "keydown") held.add(event.code);
   else held.delete(event.code);
  };
  const press = (event) => Object.assign(pointer, { on: true, x: event.clientX, y: event.clientY });
  const drag = (event) => pointer.on && Object.assign(pointer, { x: event.clientX, y: event.clientY });
  const lift = () => (pointer.on = false);
  const area = canvas.current;
  area.addEventListener("pointerdown", press);
  window.addEventListener("pointermove", drag);
  window.addEventListener("pointerup", lift);
  window.addEventListener("keydown", onKey);
  window.addEventListener("keyup", onKey);
  const tick = (now) => {
   const dt = Math.min(0.05, (now - last) / 1000);
   last = now;
   const rect = area.getBoundingClientRect();
   const ratio = Math.min(2, window.devicePixelRatio || 1);
   if (area.width !== Math.round(rect.width * ratio)) Object.assign(area, { width: Math.round(rect.width * ratio), height: Math.round(rect.height * ratio) });
   if (count > 0) count = Math.max(0, count - dt);
   else {
    const keys = [...held].reduce((sum, code) => ({ x: sum.x + KEYS[code][0], y: sum.y + KEYS[code][1] }), { x: 0, y: 0 });
    const move = pointerMove(pointer, round, rect) ?? keys;
    if (advance(round, dt, move).includes("fin")) return onEnd(round.score);
   }
   draw(area.getContext("2d"), round, { width: area.width, height: area.height });
   hud.current.dataset.count = count > 0 ? Math.ceil(count) : "";
   hud.current.querySelector("[data-time]").textContent = Math.ceil(round.time);
   hud.current.querySelector("[data-score]").textContent = round.score;
   hud.current.querySelector("[data-lives]").textContent = "●".repeat(Math.max(0, round.lives)) + "○".repeat(BONES.lives - Math.max(0, round.lives));
   frame = requestAnimationFrame(tick);
  };
  frame = requestAnimationFrame(tick);
  if (import.meta.env.DEV) window.__world.bones = round;
  return () => {
   cancelAnimationFrame(frame);
   area.removeEventListener("pointerdown", press);
   window.removeEventListener("pointermove", drag);
   window.removeEventListener("pointerup", lift);
   window.removeEventListener("keydown", onKey);
   window.removeEventListener("keyup", onKey);
  };
 }, [onEnd]);
 return (
  <div className="bones__field">
   <canvas ref={canvas} className="bones__canvas" aria-label={HUESOS.title} />
   <div ref={hud} className="bones__hud" data-count={COUNT}>
    <span>
     {HUESOS.time} <b data-time>{BONES.seconds}</b>
    </span>
    <span>
     {HUESOS.bones} <b data-score>0</b>
    </span>
    <span aria-label={HUESOS.lives} data-lives />
   </div>
  </div>
 );
}

export function BonesGame({ touch }) {
 const [phase, setPhase] = useState(null);
 const [score, setScore] = useState(0);
 const [game, setGame] = useState(0);
 useEffect(() => {
  const onBones = (event) => event.detail?.type === "open" && setPhase("intro");
  events.addEventListener("huesos", onBones);
  return () => events.removeEventListener("huesos", onBones);
 }, []);
 const open = phase !== null;
 useEffect(() => {
  if (!open) return;
  ui.open += 1;
  const onKey = (event) => event.key === "Escape" && setPhase(null);
  window.addEventListener("keydown", onKey);
  return () => {
   ui.open -= 1;
   window.removeEventListener("keydown", onKey);
   emit("huesos", { type: "close" });
  };
 }, [open]);
 const end = useRef(null);
 end.current = (points) => {
  const best = huesosBoard.myBest();
  huesosBoard.noteResult(points);
  setScore(points);
  setPhase("end");
  emit("huesos", { type: "end", score: points, record: points > 0 && (!best || points > best.score) });
 };
 const [onEnd] = useState(() => (points) => end.current(points));
 if (!open) return null;
 const play = () => {
  setGame((n) => n + 1);
  setPhase("play");
 };
 return (
  <div className="bones" role="dialog" aria-modal="true" aria-label={HUESOS.title}>
   <div className="bones__cabinet">
    <p className="bones__marquee">{HUESOS.title}</p>
    {phase === "play" ? (
     <Field key={game} onEnd={onEnd} />
    ) : (
     <div className="bones__screen">
      {phase === "intro" && (
       <>
        <p className="bones__lead">{HUESOS.intro}</p>
        <p className="bones__help">{touch ? HUESOS.touch : HUESOS.keys}</p>
       </>
      )}
      {phase === "end" && (
       <>
        <p className="bones__result">{HUESOS.result(score)}</p>
        <ScoreForm score={score} game={game} board={huesosBoard} />
       </>
      )}
      {phase === "board" && <TopTen board={huesosBoard} idle={HUESOS.idle} />}
      <div className="bones__actions">
       <button type="button" className="modal__link" onClick={play}>
        {phase === "intro" ? HUESOS.play : HUESOS.again}
       </button>
       <button type="button" className="modal__link modal__link--ghost" onClick={() => setPhase(phase === "board" ? "intro" : "board")}>
        {phase === "board" ? HUESOS.back : HUESOS.top}
       </button>
       <button type="button" className="modal__link modal__link--ghost" onClick={() => setPhase(null)}>
        {HUESOS.leave}
       </button>
      </div>
     </div>
    )}
   </div>
  </div>
 );
}

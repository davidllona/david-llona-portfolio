import * as THREE from "three";
import { CINE, FILMS, QUESTIONS } from "../../content/cine";
import { emit } from "../../experience/state";
import { season } from "../../game/season";

export const ROUNDS = 5;
export const SCREEN_SIZE = { width: 1024, height: 576 };
export const cinema = { car: null, film: 0, quiz: null, leave: null };

const announce = () => emit("cine", { car: cinema.car, film: cinema.film, quiz: cinema.quiz });
export const quizReady = () => QUESTIONS.length > 0;
const premiere = () => season?.id === "estreno";

export function sitIn(car) {
 cinema.car = car;
 cinema.film = 0;
 cinema.quiz = null;
 announce();
}
export function standUp() {
 cinema.car = null;
 cinema.quiz = null;
 announce();
}
export function step(by) {
 if (cinema.quiz || !FILMS.length) return;
 cinema.film = (cinema.film + by + FILMS.length) % FILMS.length;
 announce();
}

const shuffled = (list) => {
 const out = [...list];
 for (let i = out.length - 1; i > 0; i--) {
  const k = Math.floor(Math.random() * (i + 1));
  [out[i], out[k]] = [out[k], out[i]];
 }
 return out;
};
export function startQuiz() {
 if (!quizReady()) return;
 const rounds = shuffled(QUESTIONS).slice(0, ROUNDS).map((one) => ({ ...one, options: shuffled([one.answer, ...one.wrong]) }));
 cinema.quiz = { rounds, round: 0, hits: 0, picked: null, done: false };
 announce();
}
export function pick(index) {
 const quiz = cinema.quiz;
 if (!quiz || quiz.done || quiz.picked !== null) return null;
 const round = quiz.rounds[quiz.round];
 quiz.picked = index;
 const right = round.options[index] === round.answer;
 if (right) quiz.hits += 1;
 announce();
 return right;
}
export function nextRound() {
 const quiz = cinema.quiz;
 if (!quiz || quiz.picked === null) return;
 if (quiz.round + 1 >= quiz.rounds.length) {
  quiz.done = true;
  if (perfect(quiz)) emit("secret", { id: "cinefilo" });
 } else {
  quiz.round += 1;
  quiz.picked = null;
 }
 announce();
}
export const endQuiz = () => {
 cinema.quiz = null;
 announce();
};
export const perfect = (quiz) => quiz.done && quiz.rounds.length === ROUNDS && quiz.hits === ROUNDS;

function seeded(text) {
 let state = [...text].reduce((sum, letter) => (sum * 31 + letter.charCodeAt(0)) | 0, 7);
 return () => {
  state = (state * 1103515245 + 12345) | 0;
  return ((state >>> 8) & 0xffff) / 0xffff;
 };
}
const PALETTES = [["#1b1040", "#ff4fb0", "#ffd27a"], ["#06222e", "#3ff2dc", "#f6f1ff"], ["#2a0e1c", "#ff7a3c", "#ffe9a8"], ["#10183a", "#8a7bff", "#c8ff4a"], ["#22122e", "#c13fd0", "#7ff6ff"]];

// Un cartel inventado por código: formas y colores a partir del título, nunca el póster de verdad
function poster(ctx, film, x, y, w, h) {
 const random = seeded(film.title);
 const [back, main, light] = PALETTES[Math.floor(random() * PALETTES.length)];
 const sky = ctx.createLinearGradient(0, y, 0, y + h);
 sky.addColorStop(0, back);
 sky.addColorStop(1, main);
 ctx.fillStyle = sky;
 ctx.fillRect(x, y, w, h);
 ctx.fillStyle = light;
 ctx.globalAlpha = 0.85;
 ctx.beginPath();
 ctx.arc(x + w * (0.3 + random() * 0.4), y + h * (0.25 + random() * 0.2), w * (0.14 + random() * 0.12), 0, Math.PI * 2);
 ctx.fill();
 ctx.globalAlpha = 1;
 ctx.fillStyle = back;
 for (let layer = 0; layer < 2; layer++) {
  ctx.globalAlpha = layer ? 1 : 0.6;
  ctx.beginPath();
  ctx.moveTo(x, y + h);
  for (let i = 0; i <= 6; i++) ctx.lineTo(x + (w * i) / 6, y + h * (0.6 + layer * 0.12 + random() * 0.16));
  ctx.lineTo(x + w, y + h);
  ctx.fill();
 }
 ctx.globalAlpha = 1;
 ctx.strokeStyle = light;
 ctx.lineWidth = 6;
 ctx.strokeRect(x + 10, y + 10, w - 20, h - 20);
}

function lines(ctx, text, x, y, width, height) {
 const words = text.split(" ");
 let line = "", row = 0;
 for (const word of words) {
  const next = line ? `${line} ${word}` : word;
  if (ctx.measureText(next).width > width && line) {
   ctx.fillText(line, x, y + row * height);
   line = word;
   row += 1;
  } else line = next;
 }
 if (line) ctx.fillText(line, x, y + row * height);
 return row + 1;
}

function backdrop(ctx) {
 const { width, height } = SCREEN_SIZE;
 const glow = ctx.createLinearGradient(0, 0, width, height);
 glow.addColorStop(0, "#160c2c");
 glow.addColorStop(1, "#0b1a2e");
 ctx.fillStyle = glow;
 ctx.fillRect(0, 0, width, height);
}

const FONT = '"Bricolage Grotesque", system-ui, sans-serif';
export function drawScreen(ctx) {
 const { width, height } = SCREEN_SIZE;
 backdrop(ctx);
 ctx.textBaseline = "top";
 const quiz = cinema.quiz;
 if (quiz) return drawQuiz(ctx, quiz);
 if (!FILMS.length) {
  ctx.textAlign = "center";
  if (premiere()) {
   ctx.fillStyle = "#ff8fd0";
   ctx.font = `600 52px ${FONT}`;
   ctx.fillText(CINE.nominees, width / 2, 110);
  }
  ctx.fillStyle = "#ffe9a8";
  ctx.font = `700 112px ${FONT}`;
  ctx.fillText(CINE.soon, width / 2, height / 2 - 40);
  ctx.textAlign = "left";
  return;
 }
 const film = FILMS[cinema.film];
 poster(ctx, film, 48, 48, 300, height - 96);
 ctx.fillStyle = "#ff8fd0";
 ctx.font = `600 30px ${FONT}`;
 ctx.fillText(`${premiere() ? CINE.nominees : CINE.board} · ${cinema.film + 1}/${FILMS.length}`, 396, 60);
 ctx.fillStyle = "#ffffff";
 ctx.font = `700 64px ${FONT}`;
 const rows = lines(ctx, film.title, 396, 108, width - 440, 70);
 ctx.fillStyle = "#9fe9ff";
 ctx.font = `500 32px ${FONT}`;
 const meta = [film.year, film.director].filter(Boolean).join(" · ");
 if (meta) ctx.fillText(meta, 396, 120 + rows * 70);
 if (film.why) {
  ctx.fillStyle = "#f2ecff";
  ctx.font = `400 34px ${FONT}`;
  lines(ctx, film.why, 396, 186 + rows * 70, width - 440, 44);
 }
}

function drawQuiz(ctx, quiz) {
 const { width, height } = SCREEN_SIZE;
 ctx.textAlign = "center";
 if (quiz.done) {
  ctx.fillStyle = "#ffe9a8";
  ctx.font = `700 120px ${FONT}`;
  ctx.fillText(CINE.result(quiz.hits, quiz.rounds.length), width / 2, height / 2 - 110);
  if (perfect(quiz)) {
   ctx.fillStyle = "#c8ff4a";
   ctx.font = `700 60px ${FONT}`;
   ctx.fillText(CINE.perfect, width / 2, height / 2 + 40);
  }
  ctx.textAlign = "left";
  return;
 }
 const round = quiz.rounds[quiz.round];
 ctx.fillStyle = "#ff8fd0";
 ctx.font = `600 32px ${FONT}`;
 ctx.fillText(`${CINE.quiz} · ${CINE.round(quiz.round + 1, quiz.rounds.length)}`, width / 2, 36);
 const icons = ["#3ff2dc", "#ff4fb0", "#c8ff4a"];
 round.clues.slice(0, 3).forEach((clue, i) => {
  const x = 60 + i * 310;
  ctx.fillStyle = "rgba(255,255,255,0.08)";
  ctx.fillRect(x, 100, 284, 300);
  ctx.fillStyle = icons[i];
  ctx.beginPath();
  ctx.arc(x + 142, 160, 34, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#14102a";
  ctx.font = `700 40px ${FONT}`;
  ctx.fillText(String(i + 1), x + 142, 138);
  ctx.fillStyle = "#ffffff";
  ctx.font = `500 30px ${FONT}`;
  lines(ctx, clue, x + 142, 220, 250, 38);
 });
 if (quiz.picked !== null) {
  const right = round.options[quiz.picked] === round.answer;
  ctx.fillStyle = right ? "#c8ff4a" : "#ff6a8a";
  ctx.font = `700 54px ${FONT}`;
  ctx.fillText(right ? CINE.right : CINE.wrong(round.answer), width / 2, 440);
 }
 ctx.textAlign = "left";
}

export function createScreenTexture() {
 const canvas = Object.assign(document.createElement("canvas"), SCREEN_SIZE);
 const texture = new THREE.CanvasTexture(canvas);
 texture.colorSpace = THREE.SRGBColorSpace;
 texture.anisotropy = 4;
 const redraw = () => {
  drawScreen(canvas.getContext("2d"));
  texture.needsUpdate = true;
 };
 redraw();
 return { texture, redraw };
}

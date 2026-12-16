import { BONES, advance, createRound } from "../bones.js";

export const GAME = {
 id: "huesos",
 title: "Huesos en órbita",
 field: BONES.field,
 max: BONES.max,
 buttons: [],
 help: { keys: "Flechas o WASD para mover a Woody: recoge huesos 60 segundos sin que te den tres meteoritos.", touch: "Usa la cruceta para mover a Woody: recoge huesos 60 segundos sin que te den tres meteoritos." },
 sounds: { hueso: "come", golpe: "golpe", fin: "fin" },
};

const COUNT = 3;
const FONT = '"Bricolage Grotesque", sans-serif';
const { width: WIDTH, height: HEIGHT } = BONES.field;
const STARS = Array.from({ length: 70 }, (_, i) => ({ x: (i * 7.31) % WIDTH, y: (i * 3.77) % HEIGHT, size: (i % 3) * 0.02 + 0.02 }));

export function createGame(random = Math.random) {
 return { ...createRound(random), count: COUNT };
}

// Antes de empezar, tres segundos de cuenta atrás
export function step(state, dt, input) {
 if (state.count > 0) {
  state.count = Math.max(0, state.count - dt);
  return [];
 }
 return advance(state, dt, input);
}

// Va al hueso más cercano y se aparta de los meteoritos que se le echan encima
export function autoplay(state) {
 const { woody } = state;
 const bone = state.bones.reduce((best, one) => (Math.hypot(one.x - woody.x, one.y - woody.y) < Math.hypot(best.x - woody.x, best.y - woody.y) ? one : best));
 let x = bone.x - woody.x, y = bone.y - woody.y;
 for (const rock of state.meteors) {
  const dx = woody.x - rock.x, dy = woody.y - rock.y, far = Math.hypot(dx, dy);
  if (far < 2.2) {
   x += (dx / far) * (2.2 - far) * 3;
   y += (dy / far) * (2.2 - far) * 3;
  }
 }
 const length = Math.hypot(x, y) || 1;
 return { x: x / length, y: y / length, held: { a: false, b: false, c: false }, pressed: { a: false, b: false, c: false, up: false, down: false, left: false, right: false } };
}

function drawBone(ctx, x, y, turn) {
 ctx.save();
 ctx.translate(x, y);
 ctx.rotate(turn);
 ctx.fillStyle = "#fff6dc";
 ctx.fillRect(-0.32, -0.08, 0.64, 0.16);
 for (const [dx, dy] of [[-0.32, -0.1], [-0.32, 0.1], [0.32, -0.1], [0.32, 0.1]]) {
  ctx.beginPath();
  ctx.arc(dx, dy, 0.12, 0, Math.PI * 2);
  ctx.fill();
 }
 ctx.restore();
}

function oval(ctx, color, x, y, rx, ry, turn = 0) {
 ctx.fillStyle = color;
 ctx.beginPath();
 ctx.ellipse(x, y, rx, ry, turn, 0, Math.PI * 2);
 ctx.fill();
}

// Woody con su casco: una burbuja de cristal con un brillo, como el que lleva en el planeta
function drawWoody(ctx, woody, blink) {
 ctx.save();
 ctx.translate(woody.x, woody.y);
 ctx.scale(woody.turn < 0 ? -1 : 1, 1);
 ctx.globalAlpha = blink ? 0.35 : 1;
 oval(ctx, "#3b2416", -0.1, 0.32, 0.42, 0.26);
 oval(ctx, "#5b3a22", 0.12, -0.02, 0.28, 0.24);
 oval(ctx, "#5b3a22", 0.36, 0.06, 0.14, 0.1);
 oval(ctx, "#1a0f08", -0.06, -0.12, 0.09, 0.2, -0.4);
 oval(ctx, "#ffffff", 0.2, -0.08, 0.04, 0.04);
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

function write(ctx, text, x, y, size, color, align) {
 ctx.font = `800 ${size}px ${FONT}`;
 ctx.textAlign = align;
 ctx.textBaseline = "middle";
 ctx.fillStyle = color;
 ctx.fillText(text, x, y);
}

function drawHud(ctx, state) {
 write(ctx, `TIEMPO ${Math.ceil(state.time)}`, 0.4, 0.45, 0.42, "#f4eeff", "left");
 write(ctx, `HUESOS ${state.score}`, WIDTH / 2, 0.45, 0.42, "#ffe27a", "center");
 write(ctx, "●".repeat(Math.max(0, state.lives)) + "○".repeat(BONES.lives - Math.max(0, state.lives)), WIDTH - 0.4, 0.45, 0.42, "#3ff2dc", "right");
 if (state.count > 0) write(ctx, String(Math.ceil(state.count)), WIDTH / 2, HEIGHT / 2, 2.4, "#ffe27a", "center");
}

export function draw(ctx, state) {
 const sky = ctx.createLinearGradient(0, 0, 0, HEIGHT);
 sky.addColorStop(0, "#120a30");
 sky.addColorStop(1, "#2a0d3a");
 ctx.fillStyle = sky;
 ctx.fillRect(0, 0, WIDTH, HEIGHT);
 ctx.fillStyle = "rgba(255, 255, 255, 0.7)";
 for (const star of STARS) ctx.fillRect(star.x, star.y, star.size, star.size);
 ctx.strokeStyle = "rgba(255, 79, 200, 0.6)";
 ctx.lineWidth = 0.06;
 ctx.strokeRect(0.03, 0.03, WIDTH - 0.06, HEIGHT - 0.06);
 for (const bone of state.bones) drawBone(ctx, bone.x, bone.y + Math.sin(bone.spin) * 0.1, Math.sin(bone.spin * 0.7) * 0.6);
 for (const rock of state.meteors) drawRock(ctx, rock);
 drawWoody(ctx, state.woody, state.shield > 0 && Math.floor(state.shield * 10) % 2 === 0);
 drawHud(ctx, state);
}

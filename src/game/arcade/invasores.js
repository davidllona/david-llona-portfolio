export const GAME = {
 id: "invasores",
 title: "Invasores",
 field: { width: 16, height: 9 },
 max: 99999,
 buttons: [{ id: "a", label: "Disparo" }],
 help: { keys: "Flechas o A/D para moverte; J, Z o Espacio para disparar.", touch: "Mueve el cohete con la cruceta y pulsa Disparo para atacar." },
 sounds: { disparo: "disparo", invasor: "patada", escudo: "escudo", vida: "explosion", bonus: "mejora", oleada: "asalto", fin: "fin" },
};

const { width: WIDTH, height: HEIGHT } = GAME.field;
const TAU = Math.PI * 2;
const ROWS = 5, COLS = 8, GAP = { x: 1.1, y: 0.8 }, STRIDE = 0.25, DROP = 0.3;
const ROW_POINTS = [50, 40, 30, 20, 10];
const LOOKS = [0, 1, 1, 2, 2];
const ALIEN = { half: 0.36, top: 0.42, bottom: 0.34 };
const ROCKET = { y: 8.2, speed: 7, reload: 0.3, shots: 2, safe: 2, respawn: 1.2 };
const SHOT_SPEED = 13;
const SAUCER = { y: 0.98, speed: 3 };
const BLOCK = 0.18, SHIELD_TOP = 6.55;
const SHIELD = [".######.", "########", "########", "###..###", "##....##"];
const STARS = Array.from({ length: 60 }, (_, i) => ({ x: (i * 7.31) % WIDTH, y: 0.8 + ((i * 3.77) % (HEIGHT - 0.8)), size: 0.03 + (i % 3) * 0.02, phase: i * 1.7 }));

const clamp = (value, low, high) => Math.min(high, Math.max(low, value));
const spot = (troop, alien) => ({ x: troop.x + alien.col * GAP.x, y: troop.y + alien.row * GAP.y });
const addScore = (state, points) => (state.score = Math.min(GAME.max, state.score + points));
const boom = (state, x, y, color) => state.blasts.push({ x, y, color, age: 0 });

function buildShields() {
 const blocks = [];
 for (let i = 1; i <= 4; i++) {
  const left = (WIDTH * i) / 5 - (SHIELD[0].length * BLOCK) / 2;
  SHIELD.forEach((line, row) => [...line].forEach((cell, col) => cell === "#" && blocks.push({ x: left + col * BLOCK, y: SHIELD_TOP + row * BLOCK, alive: true })));
 }
 return blocks;
}

function startWave(state) {
 state.aliens = [];
 for (let row = 0; row < ROWS; row++) for (let col = 0; col < COLS; col++) state.aliens.push({ row, col, alive: true });
 state.troop = { x: (WIDTH - (COLS - 1) * GAP.x) / 2, y: 1.7 + Math.min(state.wave - 1, 3) * 0.2, dir: 1, wait: 0.6, frame: 0 };
 state.shields = buildShields();
 state.fire = 1.2;
 state.banner = 1.8;
}

export function createGame(random = Math.random) {
 const state = { random, score: 0, lives: 3, wave: 1, over: false, rocket: { x: WIDTH / 2, moving: false, safe: 0, down: 0 }, reload: 0, shots: [], bombs: [], blasts: [], popups: [], saucer: null, saucerIn: 14, pause: 0 };
 startWave(state);
 return state;
}

function end(state, events) {
 state.over = true;
 events.add("fin");
}

function moveRocket(state, dt, input, events) {
 const { rocket } = state;
 rocket.safe = Math.max(0, rocket.safe - dt);
 state.reload = Math.max(0, state.reload - dt);
 if (rocket.down > 0) {
  rocket.down = Math.max(0, rocket.down - dt);
  if (rocket.down === 0) rocket.safe = ROCKET.safe;
  return;
 }
 const push = clamp(input.x || 0, -1, 1);
 rocket.moving = Math.abs(push) > 0.1;
 rocket.x = clamp(rocket.x + push * ROCKET.speed * dt, 0.6, WIDTH - 0.6);
 if (!(input.held.a || input.pressed.a) || state.reload > 0 || state.shots.length >= ROCKET.shots || state.pause > 0) return;
 state.shots.push({ x: rocket.x, y: ROCKET.y - 0.5 });
 state.reload = ROCKET.reload;
 events.add("disparo");
}

function crush(state, alive, events) {
 for (const alien of alive) {
  const { x, y } = spot(state.troop, alien);
  for (const block of state.shields) {
   if (!block.alive || block.x + BLOCK < x - ALIEN.half || block.x > x + ALIEN.half || block.y + BLOCK < y - ALIEN.top || block.y > y + ALIEN.bottom) continue;
   block.alive = false;
   events.add("escudo");
  }
 }
}

function march(state, events) {
 const { troop } = state, alive = state.aliens.filter((alien) => alien.alive);
 const columns = alive.map((alien) => troop.x + alien.col * GAP.x);
 const edge = troop.dir > 0 ? Math.max(...columns) + ALIEN.half + STRIDE > WIDTH - 0.15 : Math.min(...columns) - ALIEN.half - STRIDE < 0.15;
 if (edge) {
  troop.y += DROP;
  troop.dir = -troop.dir;
 } else troop.x += troop.dir * STRIDE;
 troop.frame = 1 - troop.frame;
 // Cuantos menos quedan, más rápido marchan, como en las recreativas de siempre
 troop.wait = (0.05 + (0.6 * alive.length) / (ROWS * COLS)) * Math.max(0.55, 1 - (state.wave - 1) * 0.08);
 const lowest = troop.y + Math.max(...alive.map((alien) => alien.row)) * GAP.y + ALIEN.bottom;
 if (lowest > SHIELD_TOP) crush(state, alive, events);
 if (lowest < ROCKET.y - 0.45) return;
 state.lives = 0;
 boom(state, state.rocket.x, ROCKET.y, "#ff9a3c");
 events.add("vida");
 end(state, events);
}

function aliensFire(state, dt) {
 state.fire -= dt;
 if (state.fire > 0 || state.bombs.length >= Math.min(2 + Math.floor(state.wave / 2), 5)) return;
 const front = new Map();
 for (const alien of state.aliens) if (alien.alive) front.set(alien.col, alien);
 const shooters = [...front.values()];
 const gap = (alien) => Math.abs(spot(state.troop, alien).x - state.rocket.x);
 const aimed = shooters.reduce((best, alien) => (gap(alien) < gap(best) ? alien : best));
 const shooter = state.random() < 0.3 ? aimed : shooters[Math.floor(state.random() * shooters.length)];
 const { x, y } = spot(state.troop, shooter);
 state.bombs.push({ x, y: y + ALIEN.bottom, zigzag: shooter.row % 2 === 0 });
 state.fire = (0.45 + state.random() * 0.9) * Math.max(0.5, 1 - (state.wave - 1) * 0.08);
}

function leaveSaucer(state) {
 state.saucer = null;
 state.saucerIn = 12 + state.random() * 10;
}

function flySaucer(state, dt) {
 if (!state.saucer) {
  state.saucerIn -= dt;
  if (state.saucerIn > 0) return;
  const dir = state.random() < 0.5 ? 1 : -1;
  state.saucer = { x: dir > 0 ? -0.6 : WIDTH + 0.6, dir, worth: 100 * (1 + Math.floor(state.random() * 3)) };
  return;
 }
 state.saucer.x += state.saucer.dir * SAUCER.speed * dt;
 if (state.saucer.x < -0.8 || state.saucer.x > WIDTH + 0.8) leaveSaucer(state);
}

function hitShield(state, x, top, bottom, fromAbove, events) {
 let hit = null;
 for (const block of state.shields) {
  if (!block.alive || x < block.x - 0.04 || x > block.x + BLOCK + 0.04 || block.y > bottom || block.y + BLOCK < top) continue;
  if (!hit || (fromAbove ? block.y < hit.y : block.y > hit.y)) hit = block;
 }
 if (!hit) return false;
 hit.alive = false;
 events.add("escudo");
 return true;
}

function clearWave(state) {
 addScore(state, 100 * state.wave);
 state.wave += 1;
 state.pause = 1.2;
 for (const bomb of state.bombs) bomb.gone = true;
 if (state.saucer) leaveSaucer(state);
}

function hitAlien(state, shot, from, events) {
 const alien = state.aliens.find((one) => {
  if (!one.alive) return false;
  const { x, y } = spot(state.troop, one);
  return Math.abs(x - shot.x) < ALIEN.half && shot.y - 0.18 < y + ALIEN.bottom && from > y - ALIEN.top;
 });
 if (!alien) return false;
 const { x, y } = spot(state.troop, alien);
 alien.alive = false;
 addScore(state, ROW_POINTS[alien.row]);
 boom(state, x, y, "#86d95b");
 events.add("invasor");
 if (!state.aliens.some((one) => one.alive)) clearWave(state);
 return true;
}

function hitBomb(state, shot) {
 const bomb = state.bombs.find((one) => !one.gone && Math.abs(one.x - shot.x) < 0.2 && Math.abs(one.y - shot.y) < 0.35);
 if (!bomb) return false;
 bomb.gone = true;
 boom(state, bomb.x, bomb.y, "#ff4fc8");
 return true;
}

function hitSaucer(state, shot, events) {
 const { saucer } = state;
 if (!saucer || Math.abs(saucer.x - shot.x) > 0.5 || Math.abs(SAUCER.y - shot.y) > 0.3) return false;
 addScore(state, saucer.worth);
 boom(state, saucer.x, SAUCER.y, "#ffe27a");
 state.popups.push({ x: saucer.x, y: SAUCER.y + 0.5, text: `+${saucer.worth}`, age: 0 });
 events.add("bonus");
 leaveSaucer(state);
 return true;
}

function moveShots(state, dt, events) {
 for (const shot of state.shots) {
  const from = shot.y;
  shot.y -= SHOT_SPEED * dt;
  shot.gone = shot.y < 0.8 || hitShield(state, shot.x, shot.y - 0.18, from, false, events) || hitAlien(state, shot, from, events) || hitBomb(state, shot) || hitSaucer(state, shot, events);
 }
 state.shots = state.shots.filter((shot) => !shot.gone);
}

function hitRocket(state, events) {
 state.lives -= 1;
 state.rocket.down = ROCKET.respawn;
 for (const bomb of state.bombs) bomb.gone = true;
 boom(state, state.rocket.x, ROCKET.y, "#ff9a3c");
 events.add("vida");
 if (state.lives <= 0) end(state, events);
}

function moveBombs(state, dt, events) {
 const { rocket } = state, speed = 3.6 + Math.min(state.wave, 6) * 0.3;
 for (const bomb of state.bombs) {
  if (bomb.gone) continue;
  const from = bomb.y;
  bomb.y += speed * dt;
  if (bomb.y > HEIGHT - 0.1 || hitShield(state, bomb.x, from - 0.15, bomb.y + 0.15, true, events)) bomb.gone = true;
  else if (rocket.down === 0 && rocket.safe === 0 && Math.abs(bomb.x - rocket.x) < 0.32 && bomb.y + 0.15 > ROCKET.y - 0.35 && bomb.y - 0.15 < ROCKET.y + 0.4) hitRocket(state, events);
 }
 state.bombs = state.bombs.filter((bomb) => !bomb.gone);
}

function age(state, dt) {
 for (const blast of state.blasts) blast.age += dt;
 for (const popup of state.popups) popup.age += dt;
 state.blasts = state.blasts.filter((blast) => blast.age < 0.45);
 state.popups = state.popups.filter((popup) => popup.age < 1);
}

export function step(state, dt, input) {
 if (state.over) return [];
 const events = new Set();
 state.banner = Math.max(0, state.banner - dt);
 age(state, dt);
 moveRocket(state, dt, input, events);
 if (state.pause > 0) {
  state.pause -= dt;
  if (state.pause <= 0) {
   startWave(state);
   events.add("oleada");
  }
 } else if (state.rocket.down === 0) {
  state.troop.wait -= dt;
  if (state.troop.wait <= 0) march(state, events);
  aliensFire(state, dt);
  flySaucer(state, dt);
 }
 if (!state.over) {
  moveShots(state, dt, events);
  moveBombs(state, dt, events);
 }
 return [...events];
}

export function autoplay(state, time) {
 const { rocket } = state;
 const danger = state.bombs.find((bomb) => bomb.y > 5.2 && Math.abs(bomb.x - rocket.x) < 0.7);
 let goal = WIDTH / 2;
 if (danger) {
  const away = danger.x > rocket.x ? -1 : 1;
  goal = clamp(danger.x + away * 1.4, 0.6, WIDTH - 0.6);
  if (Math.abs(goal - danger.x) < 0.7) goal = danger.x - away * 1.4;
 } else if (state.saucer) goal = state.saucer.x + state.saucer.dir * 1.6;
 else if (state.pause <= 0) {
  const nearest = state.aliens.filter((alien) => alien.alive).map((alien) => spot(state.troop, alien).x).reduce((best, x) => (Math.abs(x - rocket.x) < Math.abs(best - rocket.x) ? x : best), goal);
  goal = nearest + Math.sin(time * 0.7) * 0.2;
 }
 const dx = goal - rocket.x;
 const fire = !danger && Math.abs(dx) < 0.35;
 return { x: Math.abs(dx) < 0.1 ? 0 : clamp(dx * 2, -1, 1), y: 0, held: { a: fire, b: false, c: false }, pressed: { a: false, b: false, c: false, up: false, down: false, left: false, right: false } };
}

function write(ctx, text, x, y, size, color, align = "center") {
 // El texto se dibuja a 20 px y se escala: algunos navegadores redondean mal las fuentes de menos de un píxel
 ctx.save();
 ctx.translate(x, y);
 ctx.scale(size / 20, size / 20);
 ctx.font = "bold 20px ui-monospace, Menlo, Consolas, monospace";
 ctx.textAlign = align;
 ctx.textBaseline = "middle";
 ctx.fillStyle = color;
 ctx.fillText(text, 0, 0);
 ctx.restore();
}

function drawSky(ctx, time) {
 const sky = ctx.createLinearGradient(0, 0, 0, HEIGHT);
 sky.addColorStop(0, "#0c0718");
 sky.addColorStop(1, "#140a2c");
 ctx.fillStyle = sky;
 ctx.fillRect(0, 0, WIDTH, HEIGHT);
 ctx.fillStyle = "#ffffff";
 for (const star of STARS) {
  ctx.globalAlpha = 0.35 + 0.3 * Math.sin(time * 2 + star.phase);
  ctx.fillRect(star.x, star.y, star.size, star.size);
 }
 ctx.globalAlpha = 1;
 ctx.fillStyle = "rgba(200, 255, 74, 0.35)";
 ctx.fillRect(0.3, 8.8, WIDTH - 0.6, 0.04);
 ctx.strokeStyle = "rgba(255, 79, 200, 0.55)";
 ctx.lineWidth = 0.06;
 ctx.strokeRect(0.03, 0.03, WIDTH - 0.06, HEIGHT - 0.06);
}

function drawAntennae(ctx, look, sway) {
 const [reach, height] = [[0.2, -0.4], [0.12, -0.4], [0.24, -0.34]][look];
 ctx.strokeStyle = "#86d95b";
 ctx.lineWidth = 0.05;
 ctx.lineCap = "round";
 for (const side of [-1, 1]) {
  const tip = { x: side * reach + sway * 0.04, y: height };
  ctx.beginPath();
  ctx.moveTo(side * 0.07, -0.16);
  if (look === 1) ctx.quadraticCurveTo(side * 0.32, -0.22, tip.x, tip.y);
  if (look === 2) ctx.lineTo(side * 0.09, -0.3);
  ctx.lineTo(tip.x, tip.y);
  ctx.stroke();
  ctx.fillStyle = side < 0 ? "#ffd35c" : "#43b8ff";
  ctx.beginPath();
  ctx.arc(tip.x, tip.y, 0.065, 0, TAU);
  ctx.fill();
 }
}

function drawCloak(ctx, look, sway) {
 ctx.fillStyle = "#5a3fd9";
 ctx.beginPath();
 ctx.moveTo(-0.15, 0.06);
 ctx.lineTo(0.15, 0.06);
 if (look === 0) {
  ctx.lineTo(0.28, 0.32);
  ctx.lineTo(-0.28, 0.32);
 } else if (look === 1) {
  const hem = sway * 0.04;
  ctx.quadraticCurveTo(0.34 + hem, 0.16, 0.32 + hem, 0.3);
  for (let i = 1; i <= 3; i++) ctx.quadraticCurveTo(0.32 + hem - (i - 0.5) * 0.213, 0.4, 0.32 + hem - i * 0.213, 0.3);
  ctx.quadraticCurveTo(-0.34 + hem, 0.16, -0.15, 0.06);
 } else {
  ctx.lineTo(0.22, 0.25);
  ctx.lineTo(-0.22, 0.25);
 }
 ctx.fill();
 if (look === 0) {
  ctx.strokeStyle = "#5a3fd9";
  ctx.lineWidth = 0.08;
  for (const side of [-1, 1]) {
   const hand = { x: side * 0.34, y: side === sway ? -0.02 : 0.22 };
   ctx.beginPath();
   ctx.moveTo(side * 0.16, 0.12);
   ctx.lineTo(hand.x, hand.y);
   ctx.stroke();
   ctx.fillStyle = "#86d95b";
   ctx.beginPath();
   ctx.arc(hand.x, hand.y, 0.055, 0, TAU);
   ctx.fill();
  }
 }
 ctx.fillStyle = "#1a0b33";
 if (look === 2) {
  for (const side of [-1, 1]) {
   ctx.beginPath();
   ctx.ellipse(side * 0.12, side === sway ? 0.26 : 0.3, 0.08, 0.045, 0, 0, TAU);
   ctx.fill();
  }
 }
 ctx.beginPath();
 ctx.ellipse(0, 0.08, 0.15, 0.04, 0, 0, TAU);
 ctx.fill();
}

function drawAlien(ctx, x, y, look, frame) {
 const sway = frame ? 1 : -1;
 ctx.save();
 ctx.translate(x, y);
 drawAntennae(ctx, look, sway);
 drawCloak(ctx, look, sway);
 ctx.fillStyle = "#86d95b";
 ctx.beginPath();
 ctx.arc(0, -0.04, 0.19, 0, TAU);
 ctx.fill();
 for (const side of [-1, 1]) {
  ctx.fillStyle = "#1a0b33";
  ctx.beginPath();
  ctx.ellipse(side * 0.075, -0.05, 0.05, 0.065, 0, 0, TAU);
  ctx.fill();
  ctx.fillStyle = "#ffffff";
  ctx.beginPath();
  ctx.arc(side * 0.075 + 0.015, -0.07, 0.02, 0, TAU);
  ctx.fill();
 }
 ctx.restore();
}

function drawRocket(ctx, x, y, scale, flame, time) {
 ctx.save();
 ctx.translate(x, y);
 ctx.scale(scale, scale);
 if (flame) {
  const flicker = 0.75 + 0.25 * Math.sin(time * 40);
  for (const [color, wide, long] of [["#ff9a3c", 0.13, 0.34], ["#ffe27a", 0.07, 0.2]]) {
   ctx.fillStyle = color;
   ctx.beginPath();
   ctx.moveTo(-wide, 0.36);
   ctx.lineTo(wide, 0.36);
   ctx.lineTo(0, 0.36 + long * flicker);
   ctx.fill();
  }
 }
 ctx.fillStyle = "#ff9a3c";
 for (const side of [-1, 1]) {
  ctx.beginPath();
  ctx.moveTo(side * 0.13, 0.02);
  ctx.lineTo(side * 0.32, 0.28);
  ctx.lineTo(side * 0.32, 0.4);
  ctx.lineTo(side * 0.13, 0.3);
  ctx.fill();
 }
 ctx.fillStyle = "#6b5a7a";
 ctx.fillRect(-0.1, 0.32, 0.2, 0.06);
 ctx.fillStyle = "#fff6e6";
 ctx.beginPath();
 ctx.moveTo(-0.15, 0.34);
 ctx.lineTo(-0.15, -0.1);
 ctx.quadraticCurveTo(-0.15, -0.32, 0, -0.45);
 ctx.quadraticCurveTo(0.15, -0.32, 0.15, -0.1);
 ctx.lineTo(0.15, 0.34);
 ctx.fill();
 ctx.fillStyle = "#ff9a3c";
 ctx.beginPath();
 ctx.moveTo(-0.125, -0.24);
 ctx.quadraticCurveTo(-0.08, -0.37, 0, -0.45);
 ctx.quadraticCurveTo(0.08, -0.37, 0.125, -0.24);
 ctx.fill();
 ctx.fillStyle = "#3ff2dc";
 ctx.strokeStyle = "#140a2c";
 ctx.lineWidth = 0.03;
 ctx.beginPath();
 ctx.arc(0, -0.04, 0.075, 0, TAU);
 ctx.fill();
 ctx.stroke();
 ctx.restore();
}

// El objeto bonus es un dónut volador con luces de platillo
function drawDonut(ctx, x, y, time) {
 ctx.save();
 ctx.translate(x, y);
 ctx.fillStyle = "rgba(63, 242, 220, 0.25)";
 ctx.beginPath();
 ctx.ellipse(0, 0.14, 0.5, 0.12, 0, 0, TAU);
 ctx.fill();
 ctx.fillStyle = "#e8a25a";
 ctx.beginPath();
 ctx.ellipse(0, 0, 0.46, 0.21, 0, 0, TAU);
 ctx.fill();
 ctx.fillStyle = "#ff4fc8";
 ctx.beginPath();
 ctx.ellipse(0, -0.04, 0.4, 0.15, 0, 0, TAU);
 ctx.fill();
 ctx.fillStyle = "#140a2c";
 ctx.beginPath();
 ctx.ellipse(0, -0.03, 0.12, 0.055, 0, 0, TAU);
 ctx.fill();
 const colors = ["#c8ff4a", "#3ff2dc", "#ffe27a"];
 for (let i = 0; i < 6; i++) {
  const angle = (i / 6) * TAU + time * 2;
  ctx.fillStyle = colors[i % 3];
  ctx.fillRect(Math.cos(angle) * 0.27 - 0.03, Math.sin(angle) * 0.09 - 0.05, 0.06, 0.03);
 }
 for (let i = 0; i < 5; i++) {
  ctx.fillStyle = Math.floor(time * 8 + i) % 2 ? "#3ff2dc" : "#fff6e6";
  ctx.beginPath();
  ctx.arc((i - 2) * 0.16, 0.15 - Math.abs(i - 2) * 0.025, 0.03, 0, TAU);
  ctx.fill();
 }
 ctx.restore();
}

function drawShot(ctx, shot) {
 ctx.fillStyle = "rgba(200, 255, 74, 0.3)";
 ctx.fillRect(shot.x - 0.09, shot.y - 0.22, 0.18, 0.44);
 ctx.fillStyle = "#c8ff4a";
 ctx.fillRect(shot.x - 0.04, shot.y - 0.18, 0.08, 0.36);
}

function drawBomb(ctx, bomb, time) {
 if (bomb.zigzag) {
  const flip = Math.floor(time * 12) % 2 ? 1 : -1;
  ctx.strokeStyle = "#ff4fc8";
  ctx.lineWidth = 0.07;
  ctx.beginPath();
  for (let i = 0; i < 4; i++) ctx.lineTo(bomb.x + (i % 2 ? 0.08 : -0.08) * flip, bomb.y - 0.18 + i * 0.12);
  ctx.stroke();
  return;
 }
 ctx.fillStyle = "rgba(255, 226, 122, 0.3)";
 ctx.beginPath();
 ctx.arc(bomb.x, bomb.y, 0.15 + 0.03 * Math.sin(time * 20), 0, TAU);
 ctx.fill();
 ctx.fillStyle = "#ffe27a";
 ctx.beginPath();
 ctx.arc(bomb.x, bomb.y, 0.08, 0, TAU);
 ctx.fill();
}

function drawBlast(ctx, blast) {
 const size = 0.12 * (1 - blast.age / 0.45);
 ctx.fillStyle = blast.color;
 for (let i = 0; i < 8; i++) {
  const angle = (i / 8) * TAU, far = 0.1 + blast.age * 2.4;
  ctx.fillRect(blast.x + Math.cos(angle) * far - size / 2, blast.y + Math.sin(angle) * far - size / 2, size, size);
 }
}

function drawHud(ctx, state) {
 ctx.fillStyle = "rgba(12, 7, 24, 0.7)";
 ctx.fillRect(0.06, 0.06, WIDTH - 0.12, 0.62);
 write(ctx, String(state.score).padStart(5, "0"), 0.35, 0.38, 0.5, "#c8ff4a", "left");
 write(ctx, `OLEADA ${state.wave}`, WIDTH / 2, 0.38, 0.42, "#ffe27a");
 for (let i = 0; i < state.lives; i++) drawRocket(ctx, WIDTH - 0.5 - i * 0.5, 0.36, 0.55, false, 0);
}

export function draw(ctx, state, time) {
 const { rocket } = state;
 ctx.save();
 drawSky(ctx, time);
 ctx.fillStyle = "#3ff2dc";
 for (const block of state.shields) if (block.alive) ctx.fillRect(block.x + 0.01, block.y + 0.01, BLOCK - 0.02, BLOCK - 0.02);
 for (const alien of state.aliens) {
  if (!alien.alive) continue;
  const { x, y } = spot(state.troop, alien);
  drawAlien(ctx, x, y, LOOKS[alien.row], (state.troop.frame + alien.col) % 2);
 }
 if (state.saucer) drawDonut(ctx, state.saucer.x, SAUCER.y, time);
 for (const shot of state.shots) drawShot(ctx, shot);
 for (const bomb of state.bombs) drawBomb(ctx, bomb, time);
 const blink = rocket.safe > 0 && Math.floor(time * 10) % 2 === 0;
 if (rocket.down === 0 && !state.over && !blink) drawRocket(ctx, rocket.x, ROCKET.y, 1, rocket.moving, time);
 for (const blast of state.blasts) drawBlast(ctx, blast);
 for (const popup of state.popups) {
  ctx.globalAlpha = 1 - popup.age;
  write(ctx, popup.text, popup.x, popup.y - popup.age * 0.8, 0.45, "#ffe27a");
 }
 ctx.globalAlpha = 1;
 drawHud(ctx, state);
 if (state.over) write(ctx, "FIN", WIDTH / 2, 5.4, 1.2, "#ff4fc8");
 else if (state.banner > 0) {
  ctx.globalAlpha = Math.min(1, state.banner * 2);
  write(ctx, `OLEADA ${state.wave}`, WIDTH / 2, 5.95, 0.8, "#ff4fc8");
 }
 ctx.restore();
}

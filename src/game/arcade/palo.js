export const GAME = {
 id: "palo",
 title: "Palo a palo",
 field: { width: 16, height: 9 },
 max: 9999,
 buttons: [{ id: "a", label: "Puño" }, { id: "b", label: "Patada" }, { id: "c", label: "Bloqueo" }],
 help: {
  keys: "Flechas o WASD para moverte y saltar, J/Z puño, K/X patada, L/C bloqueo. Especial: abajo, adelante y puño.",
  touch: "Cruceta para moverte y saltar; botones de puño, patada y bloqueo. Especial: abajo, adelante y Puño.",
 },
 sounds: { salto: "salto", golpe: "golpe", patada: "patada", bloqueo: "bloqueo", especial: "especial", explosion: "explosion", asalto: "asalto", ronda: "moneda", fin: "fin" },
};

const COLORS = ["#3ff2dc", "#ff4fc8"];
const NAMES = ["TÚ", "MÁQUINA"];
const FLOOR = 7.7, EDGE = 0.6, BODY = 0.45, TALL = 2.6;
const GRAVITY = 24, JUMP = 9.6, SPEED = 3.8, CHIP = 0.2, COMBO = 0.6;
const ROUND_TIME = 45, INTRO = 1.8, OUTRO = 2.6;
const SHOT = { speed: 8.5, size: 0.34, height: 1.2, delay: 0.22, cooldown: 1.4 };
const MOVES = {
 punch: { time: 0.3, active: [0.08, 0.16], reach: 1.05, height: 1.9, damage: 6, knock: 2.6, stun: 0.2, sound: "golpe" },
 kick: { time: 0.46, active: [0.16, 0.26], reach: 1.35, height: 1, damage: 9, knock: 3.6, stun: 0.26, sound: "patada" },
 special: { time: 0.55, damage: 15, knock: 5, stun: 0.5, sound: "explosion" },
};
const STARS = Array.from({ length: 46 }, (_, i) => ({ x: (i * 7.31) % GAME.field.width, y: (i * 2.17) % 5.5 + 0.2, size: (i % 3) * 0.025 + 0.03 }));

const clamp = (value, low, high) => Math.min(high, Math.max(low, value));
const mix = (a, b, k) => a.map((value, i) => value + (b[i] - value) * k);

const makeFighter = (side, round) => ({ side, x: side ? 11.5 : 4.5, y: 0, vx: 0, vy: 0, face: side ? -1 : 1, health: 100, ghost: 100, action: "idle", time: 0, stun: 0, flash: 0, hit: false, cooldown: 0, downAt: -9, forwardAt: -10, speed: side ? SPEED * (0.8 + round * 0.06) : SPEED });

function startRound(state) {
 state.fighters = [makeFighter(0, state.round), makeFighter(1, state.round)];
 state.shots = [];
 state.clock = ROUND_TIME;
 state.phase = "intro";
 state.phaseTime = 0;
 state.brain = { wait: 0.6, command: { move: 0 } };
}

export function createGame(random = Math.random) {
 const state = { score: 0, over: false, won: false, round: 1, wins: [0, 0], call: "", elapsed: 0, sparks: [], random };
 startRound(state);
 return state;
}

function setAction(fighter, action) {
 fighter.action = action;
 fighter.time = 0;
 fighter.hit = false;
}

function readPlayer(state, fighter, input) {
 const { pressed } = input, now = state.elapsed;
 if (pressed.down) fighter.downAt = now;
 if ((fighter.face > 0 ? pressed.right : pressed.left) && now - fighter.downAt <= COMBO) fighter.forwardAt = now;
 const special = pressed.a && fighter.forwardAt >= fighter.downAt && now - fighter.downAt <= COMBO;
 if (special) fighter.downAt = -9;
 const act = special ? "special" : pressed.a ? "punch" : pressed.b ? "kick" : pressed.up ? "jump" : null;
 return { move: Math.abs(input.x) > 0.3 ? Math.sign(input.x) : 0, block: input.held.c, act };
}

function think(state) {
 const { brain, random, shots } = state;
 const [player, cpu] = state.fighters;
 const skill = 0.4 + state.round * 0.15;
 const gap = Math.abs(player.x - cpu.x), toward = Math.sign(player.x - cpu.x) || cpu.face;
 const swing = MOVES[player.action], late = swing && player.time > (swing.active?.[1] ?? SHOT.delay);
 const roll = random();
 brain.wait = 0.3 - skill * 0.15 + random() * 0.15;
 const incoming = shots.some((shot) => shot.owner === 0 && (cpu.x - shot.x) * shot.dir > 0 && Math.abs(cpu.x - shot.x) < 4.5);
 if (incoming) return roll < 0.45 * skill ? { move: 0, block: true } : roll < 0.75 * skill ? { move: toward, act: "jump" } : { move: 0 };
 if (late && gap < 1.75) return roll < 0.4 + skill * 0.4 ? { move: 0, act: gap < 1.45 ? "punch" : "kick" } : { move: 0, block: true };
 if (swing && gap < 2.2 && roll < 0.6 * skill) return { move: 0, block: true };
 if (gap > 3.2) {
  if (roll < 0.16 * skill) return { move: 0, act: "special" };
  return roll > 0.92 ? { move: toward, act: "jump" } : { move: toward };
 }
 if (gap > 1.45) return gap < 1.75 && roll < 0.45 * skill ? { move: 0, act: "kick" } : { move: toward };
 if (roll < 0.5) return { move: 0, act: "punch" };
 if (roll < 0.8) return { move: 0, act: "kick" };
 if (roll < 0.9) return { move: 0, block: true };
 return roll < 0.95 ? { move: -toward } : { move: -toward, act: "jump" };
}

const isFree = (fighter) => ["idle", "walk", "block"].includes(fighter.action);

// La máquina solo decide cada cierto tiempo: ese retraso es lo que la hace batible
function steerCpu(state, dt) {
 const { brain } = state;
 brain.wait -= dt;
 if (brain.wait <= 0 && isFree(state.fighters[1])) brain.command = think(state);
 const command = brain.command;
 brain.command = { ...command, act: null };
 return command;
}

function control(state, fighter, command, events) {
 const { action } = fighter;
 if (action === "jump" && (command.act === "punch" || command.act === "kick")) setAction(fighter, command.act);
 if (!isFree(fighter)) return;
 const ownShot = state.shots.some((shot) => shot.owner === fighter.side);
 if (command.act === "special" && fighter.cooldown === 0 && !ownShot) {
  setAction(fighter, "special");
  fighter.cooldown = SHOT.cooldown;
  events.push("especial");
 } else if (command.act === "punch" || command.act === "kick") setAction(fighter, command.act);
 else if (command.act === "jump") {
  setAction(fighter, "jump");
  fighter.vy = JUMP;
  fighter.vx = command.move * fighter.speed;
  events.push("salto");
 } else if (command.block) {
  if (action !== "block") setAction(fighter, "block");
 } else {
  const next = command.move ? "walk" : "idle";
  if (action !== next) setAction(fighter, next);
  fighter.vx = command.move * fighter.speed * (command.move === fighter.face ? 1 : 0.75);
 }
}

function move(fighter, dt) {
 fighter.time += dt;
 fighter.flash = Math.max(0, fighter.flash - dt);
 fighter.cooldown = Math.max(0, fighter.cooldown - dt);
 fighter.ghost = Math.max(fighter.health, fighter.ghost - dt * 30);
 const attack = MOVES[fighter.action];
 if ((attack && fighter.time >= attack.time) || (fighter.action === "hurt" && fighter.time >= fighter.stun)) setAction(fighter, fighter.y > 0 ? "jump" : "idle");
 if (fighter.y > 0 || fighter.vy > 0) {
  fighter.vy -= GRAVITY * dt;
  fighter.y = Math.max(0, fighter.y + fighter.vy * dt);
  if (fighter.y === 0) {
   fighter.vy = 0;
   if (fighter.action === "jump") setAction(fighter, "idle");
  }
 }
 if (fighter.y === 0 && fighter.action !== "walk") fighter.vx *= Math.exp(-10 * dt);
 fighter.x += fighter.vx * dt;
}

function burst(state, x, y, color) {
 for (let i = 0; i < 8; i++) {
  const angle = state.random() * Math.PI * 2, speed = 2 + state.random() * 4;
  state.sparks.push({ x, y, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed, life: 0.35, color });
 }
}

function hurt(state, foe, attack, dir, x, y) {
 const blocked = foe.action === "block";
 const damage = attack.damage * (blocked ? CHIP : 1);
 foe.health = Math.max(0, foe.health - damage);
 foe.vx = dir * attack.knock * (blocked ? 0.4 : 1);
 if (foe.side === 1) state.score = Math.min(GAME.max, state.score + Math.round(damage * 10));
 burst(state, x, y, blocked ? "#ffffff" : "#ffe27a");
 if (blocked) return "bloqueo";
 setAction(foe, "hurt");
 foe.stun = attack.stun;
 foe.flash = 0.2;
 if (foe.y > 0) foe.vy = Math.max(foe.vy, 2);
 return attack.sound;
}

function strike(state, fighter, events) {
 const foe = state.fighters[1 - fighter.side];
 if (fighter.action === "special" && !fighter.hit && fighter.time >= SHOT.delay) {
  fighter.hit = true;
  state.shots.push({ owner: fighter.side, x: fighter.x + fighter.face * 0.8, dir: fighter.face });
  return;
 }
 const attack = MOVES[fighter.action];
 if (!attack?.reach || fighter.hit || fighter.time < attack.active[0] || fighter.time > attack.active[1]) return;
 const ahead = (foe.x - fighter.x) * fighter.face, height = fighter.y + attack.height;
 if (ahead <= 0 || ahead - BODY > attack.reach || height < foe.y || height > foe.y + TALL) return;
 fighter.hit = true;
 events.push(hurt(state, foe, attack, fighter.face, foe.x - fighter.face * BODY, FLOOR - height));
}

function flyShots(state, dt, events) {
 for (const shot of state.shots) {
  shot.x += shot.dir * SHOT.speed * dt;
  const foe = state.fighters[1 - shot.owner];
  if (Math.abs(foe.x - shot.x) > BODY + SHOT.size || SHOT.height + SHOT.size * 0.5 < foe.y) continue;
  shot.gone = true;
  events.push(hurt(state, foe, MOVES.special, shot.dir, shot.x, FLOOR - SHOT.height));
 }
 const [first, second] = state.shots;
 if (second && !first.gone && !second.gone && first.owner !== second.owner && Math.abs(first.x - second.x) < SHOT.size * 2) {
  first.gone = second.gone = true;
  burst(state, (first.x + second.x) / 2, FLOOR - SHOT.height, "#c8ff4a");
  events.push("explosion");
 }
 state.shots = state.shots.filter((shot) => !shot.gone && shot.x > -1 && shot.x < GAME.field.width + 1);
}

function separate([a, b]) {
 const [left, right] = a.x < b.x || (a.x === b.x && a.face > 0) ? [a, b] : [b, a];
 const overlap = BODY * 2 - (right.x - left.x);
 if (overlap > 0) {
  left.x -= overlap / 2;
  right.x += overlap / 2;
 }
 for (const fighter of [a, b]) fighter.x = clamp(fighter.x, EDGE, GAME.field.width - EDGE);
 if (right.x - left.x >= BODY * 2) return;
 if (left.x === EDGE) right.x = left.x + BODY * 2;
 else left.x = right.x - BODY * 2;
}

function finishRound(state, events) {
 const [player, cpu] = state.fighters;
 const winner = player.health > cpu.health ? player : cpu.health > player.health ? cpu : null;
 state.call = player.health && cpu.health ? "¡TIEMPO!" : "K.O.";
 state.shots = [];
 state.phase = "ko";
 state.phaseTime = 0;
 if (!winner) return;
 const loser = state.fighters[1 - winner.side];
 state.wins[winner.side] += 1;
 setAction(winner, "win");
 if (loser.health === 0) setAction(loser, "ko");
 if (winner !== player) return;
 state.score = Math.min(GAME.max, state.score + 500 + Math.ceil(state.clock) * 10 + Math.round(player.health) * 5);
 events.push("ronda");
}

function nextRound(state, events) {
 if (state.wins.includes(2) || state.round === 3) {
  state.over = true;
  state.won = state.wins[0] > state.wins[1];
  events.push("fin");
  return;
 }
 state.round += 1;
 startRound(state);
}

export function step(state, dt, input) {
 if (state.over) return [];
 const events = [];
 const [player, cpu] = state.fighters;
 const fighting = state.phase === "fight";
 state.elapsed += dt;
 state.phaseTime += dt;
 if (fighting) {
  state.clock = Math.max(0, state.clock - dt);
  control(state, player, readPlayer(state, player, input), events);
  control(state, cpu, steerCpu(state, dt), events);
 }
 for (const fighter of state.fighters) {
  move(fighter, dt);
  if (fighting) strike(state, fighter, events);
 }
 flyShots(state, dt, events);
 separate(state.fighters);
 for (const fighter of state.fighters) {
  const foe = state.fighters[1 - fighter.side];
  if (fighter.y === 0 && isFree(fighter)) fighter.face = Math.sign(foe.x - fighter.x) || fighter.face;
 }
 for (const spark of state.sparks) {
  spark.x += spark.vx * dt;
  spark.y += spark.vy * dt;
  spark.life -= dt;
 }
 state.sparks = state.sparks.filter((spark) => spark.life > 0);
 if (state.phase === "intro" && state.phaseTime >= INTRO) {
  state.phase = "fight";
  state.phaseTime = 0;
  events.push("asalto");
 } else if (fighting && (!player.health || !cpu.health || !state.clock)) finishRound(state, events);
 else if (state.phase === "ko" && state.phaseTime >= OUTRO) nextRound(state, events);
 return events;
}

const noise = (n) => {
 const value = Math.sin(n * 91.73 + 17.1) * 43758.5453;
 return value - Math.floor(value);
};

export function autoplay(state, time) {
 const input = { x: 0, y: 0, held: { a: false, b: false, c: false }, pressed: { a: false, b: false, c: false, up: false, down: false, left: false, right: false } };
 if (state.phase !== "fight") return input;
 const [player, cpu] = state.fighters;
 const toward = Math.sign(cpu.x - player.x) || 1, gap = Math.abs(cpu.x - player.x);
 const beat = Math.floor(time * 3), chance = noise(beat), phase = time * 3 - beat;
 const threat = (MOVES[cpu.action] && gap < 2.2) || state.shots.some((shot) => shot.owner === 1);
 if (threat && chance < 0.5) input.held.c = true;
 else if (gap > 3.5 && chance > 0.8) {
  if (phase < 0.3) {
   input.y = 1;
   input.pressed.down = true;
  } else if (phase < 0.6) {
   input.x = toward;
   input.pressed[toward > 0 ? "right" : "left"] = true;
  } else input.pressed.a = true;
 } else if (gap > 1.6) input.x = toward;
 else if (phase < 0.2) {
  const key = chance < 0.5 ? "a" : chance < 0.85 ? "b" : "up";
  input.pressed[key] = true;
  if (key === "up") input.y = -1;
 }
 return input;
}

function drawBackground(ctx, time) {
 const { width, height } = GAME.field;
 const sky = ctx.createLinearGradient(0, 0, 0, height);
 sky.addColorStop(0, "#140a2c");
 sky.addColorStop(1, "#0c0718");
 ctx.fillStyle = sky;
 ctx.fillRect(0, 0, width, height);
 for (const [i, star] of STARS.entries()) {
  ctx.globalAlpha = 0.45 + 0.35 * Math.sin(time * 2 + i);
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(star.x, star.y, star.size, star.size);
 }
 ctx.globalAlpha = 1;
 const planet = ctx.createRadialGradient(3.2, 3.1, 0.2, 3.2, 3.1, 1.6);
 planet.addColorStop(0, "rgba(255, 79, 200, 0.55)");
 planet.addColorStop(1, "rgba(255, 79, 200, 0)");
 ctx.fillStyle = planet;
 ctx.fillRect(1.4, 1.3, 3.6, 3.6);
 ctx.fillStyle = "#2a1450";
 ctx.beginPath();
 ctx.arc(3.2, 3.1, 0.75, 0, Math.PI * 2);
 ctx.fill();
 ctx.fillStyle = "#1d1040";
 ctx.strokeStyle = "rgba(63, 242, 220, 0.45)";
 ctx.lineWidth = 0.06;
 ctx.beginPath();
 ctx.ellipse(12.6, FLOOR, 2.3, 1.9, 0, Math.PI, Math.PI * 2);
 ctx.fill();
 ctx.stroke();
 ctx.beginPath();
 ctx.ellipse(12.6, FLOOR, 1.2, 1.9, 0, Math.PI * 1.5, Math.PI * 2);
 ctx.stroke();
 drawPalm(ctx, 1.3, 1.3, time);
 drawPalm(ctx, 9.4, -1, time + 1.7);
 ctx.fillStyle = "#0c0718";
 ctx.fillRect(0, FLOOR, width, height - FLOOR);
 ctx.strokeStyle = "rgba(255, 79, 200, 0.28)";
 ctx.lineWidth = 0.04;
 for (let i = -8; i <= 8; i++) {
  ctx.beginPath();
  ctx.moveTo(width / 2 + i * 1.1, FLOOR);
  ctx.lineTo(width / 2 + i * 2.6, height);
  ctx.stroke();
 }
 ctx.strokeStyle = "#ff4fc8";
 ctx.lineWidth = 0.08;
 ctx.beginPath();
 ctx.moveTo(0, FLOOR);
 ctx.lineTo(width, FLOOR);
 ctx.stroke();
}

function drawPalm(ctx, x, bend, time) {
 const sway = Math.sin(time * 0.8) * 0.15, top = [x + bend * 0.4 + sway, FLOOR - 3.1];
 ctx.strokeStyle = "#241248";
 ctx.lineWidth = 0.18;
 ctx.lineCap = "round";
 ctx.beginPath();
 ctx.moveTo(x, FLOOR);
 ctx.quadraticCurveTo(x + bend * 0.5, FLOOR - 1.6, ...top);
 ctx.stroke();
 ctx.strokeStyle = "rgba(200, 255, 74, 0.5)";
 ctx.lineWidth = 0.09;
 for (const angle of [-2.6, -1.9, -1.2, -0.5]) {
  const tip = [top[0] + Math.cos(angle) * 1.2, top[1] + Math.sin(angle) * 0.5 + 0.55];
  ctx.beginPath();
  ctx.moveTo(...top);
  ctx.quadraticCurveTo(top[0] + Math.cos(angle) * 0.7, top[1] - 0.45, ...tip);
  ctx.stroke();
 }
 ctx.fillStyle = "#ffe27a";
 ctx.beginPath();
 ctx.arc(top[0], top[1] + 0.12, 0.11, 0, Math.PI * 2);
 ctx.fill();
}

// Brazos relativos al hombro y piernas relativas a la cadera, con y hacia arriba
function pose(fighter, time) {
 const { action, time: t } = fighter;
 const bob = action === "idle" || action === "block" ? Math.sin(time * 5 + fighter.side) * 0.04 : 0;
 const body = { lean: 0, hip: 1.15 + bob, armF: [[0.3, -0.35], [0.5, -0.05]], armB: [[-0.1, -0.4], [0.22, -0.15]], legF: [[0.25, -0.55], [0.4, -1.15 - bob]], legB: [[-0.15, -0.55], [-0.35, -1.15 - bob]] };
 const reach = (attack) => (t < attack.active[0] ? t / attack.active[0] : t < attack.active[1] + 0.05 ? 1 : Math.max(0, 1 - (t - attack.active[1] - 0.05) / (attack.time - attack.active[1] - 0.05)));
 if (action === "walk") {
  const swing = Math.sin(t * 11);
  body.legF = [[0.15 + swing * 0.2, -0.55], [0.1 + swing * 0.4, -1.15]];
  body.legB = [[0.15 - swing * 0.2, -0.55], [0.1 - swing * 0.4, -1.15]];
 } else if (action === "punch") {
  const k = reach(MOVES.punch);
  body.lean = 0.15 * k;
  body.armF = [mix([0.3, -0.35], [0.55, -0.02], k), mix([0.5, -0.05], [1, 0], k)];
 } else if (action === "kick") {
  const k = reach(MOVES.kick);
  body.lean = -0.25 * k;
  body.legF = [mix([0.25, -0.55], [0.5, -0.1], k), mix([0.4, -1.15], [1.2, -0.15], k)];
  body.legB = [[0, -0.6], [-0.1, -1.15]];
 } else if (action === "block") {
  body.lean = -0.08;
  body.armF = [[0.35, -0.25], [0.42, 0.25]];
  body.armB = [[0.25, -0.4], [0.48, -0.05]];
 } else if (action === "hurt" || action === "ko") {
  body.lean = -0.3;
  body.armF = [[-0.1, -0.3], [0.12, 0.2]];
  body.armB = [[-0.35, -0.2], [-0.5, 0.15]];
 } else if (action === "jump") {
  body.armF = [[0.3, -0.1], [0.45, 0.3]];
  body.legF = [[0.35, -0.35], [0.1, -0.8]];
  body.legB = [[0, -0.45], [-0.3, -0.85]];
 } else if (action === "special") {
  const k = Math.min(1, t / SHOT.delay);
  body.lean = 0.15 * k;
  body.armF = [mix([0.3, -0.35], [0.4, -0.15], k), mix([0.5, -0.05], [0.82, -0.05], k)];
  body.armB = [mix([-0.1, -0.4], [0.35, -0.28], k), mix([0.22, -0.15], [0.82, -0.2], k)];
 } else if (action === "win") {
  body.armF = [[0.15, 0.35], [0.25, 0.75]];
 }
 return body;
}

function drawSkeleton(ctx, body, color, width) {
 const hip = [0, body.hip], neck = [body.lean, body.hip + 0.85];
 const limb = (from, [joint, end]) => {
  ctx.beginPath();
  ctx.moveTo(...from);
  ctx.lineTo(from[0] + joint[0], from[1] + joint[1]);
  ctx.lineTo(from[0] + end[0], from[1] + end[1]);
  ctx.stroke();
 };
 ctx.lineWidth = width;
 ctx.strokeStyle = color;
 limb(hip, body.legB);
 limb(neck, body.armB);
 ctx.beginPath();
 ctx.moveTo(...hip);
 ctx.lineTo(...neck);
 ctx.stroke();
 limb(hip, body.legF);
 limb(neck, body.armF);
 ctx.fillStyle = "#0c0718";
 ctx.beginPath();
 ctx.arc(neck[0] + body.lean * 0.3, neck[1] + 0.36, 0.28, 0, Math.PI * 2);
 ctx.fill();
 ctx.stroke();
}

function drawFighter(ctx, fighter, time) {
 const color = fighter.flash > 0 ? "#ffffff" : COLORS[fighter.side];
 const body = pose(fighter, time);
 ctx.fillStyle = "rgba(0, 0, 0, 0.45)";
 ctx.beginPath();
 ctx.ellipse(fighter.x, FLOOR + 0.06, 0.6 / (1 + fighter.y * 0.4), 0.1, 0, 0, Math.PI * 2);
 ctx.fill();
 ctx.save();
 ctx.translate(fighter.x, FLOOR - fighter.y);
 ctx.scale(fighter.face, -1);
 if (fighter.action === "ko") ctx.rotate(Math.min(1, fighter.time / 0.4) * Math.PI / 2);
 ctx.lineCap = "round";
 ctx.lineJoin = "round";
 ctx.globalAlpha = 0.22;
 drawSkeleton(ctx, body, color, 0.42);
 ctx.globalAlpha = 1;
 drawSkeleton(ctx, body, color, 0.17);
 const head = [body.lean * 1.3, body.hip + 1.21];
 ctx.fillStyle = color;
 ctx.beginPath();
 ctx.arc(head[0] + 0.12, head[1] + 0.04, 0.06, 0, Math.PI * 2);
 ctx.fill();
 if (fighter.side === 0) {
  ctx.strokeStyle = "#c8ff4a";
  ctx.lineWidth = 0.08;
  ctx.beginPath();
  ctx.moveTo(head[0] - 0.24, head[1] + 0.12);
  ctx.quadraticCurveTo(head[0] - 0.5, head[1] + 0.2 + Math.sin(time * 9) * 0.08, head[0] - 0.7, head[1] + Math.sin(time * 9 + 1) * 0.12);
  ctx.stroke();
 }
 if (fighter.action === "special" && !fighter.hit) {
  ctx.fillStyle = "#ffe27a";
  ctx.globalAlpha = 0.5 + 0.5 * Math.sin(time * 40);
  ctx.beginPath();
  ctx.arc(body.lean + 0.85, body.hip + 0.72, 0.08 + 0.2 * Math.min(1, fighter.time / SHOT.delay), 0, Math.PI * 2);
  ctx.fill();
 }
 ctx.restore();
}

function drawShot(ctx, shot, time) {
 const y = FLOOR - SHOT.height, color = COLORS[shot.owner];
 const trail = ctx.createLinearGradient(shot.x, y, shot.x - shot.dir * 1.6, y);
 trail.addColorStop(0, color);
 trail.addColorStop(1, "rgba(12, 7, 24, 0)");
 ctx.strokeStyle = trail;
 ctx.lineWidth = SHOT.size * 1.4;
 ctx.lineCap = "round";
 ctx.beginPath();
 ctx.moveTo(shot.x, y);
 ctx.lineTo(shot.x - shot.dir * 1.6, y);
 ctx.stroke();
 const size = SHOT.size * (1 + Math.sin(time * 30) * 0.12);
 const glow = ctx.createRadialGradient(shot.x, y, 0, shot.x, y, size * 1.8);
 glow.addColorStop(0, "#ffffff");
 glow.addColorStop(0.35, "#ffe27a");
 glow.addColorStop(0.7, color);
 glow.addColorStop(1, "rgba(12, 7, 24, 0)");
 ctx.fillStyle = glow;
 ctx.beginPath();
 ctx.arc(shot.x, y, size * 1.8, 0, Math.PI * 2);
 ctx.fill();
}

function drawHud(ctx, state) {
 const { width } = GAME.field, barWidth = 6.3;
 ctx.textBaseline = "middle";
 for (const fighter of state.fighters) {
  const left = fighter.side ? width - 0.35 - barWidth : 0.35;
  const fill = (value) => (fighter.side ? left + barWidth * (1 - value / 100) : left);
  ctx.fillStyle = "rgba(12, 7, 24, 0.8)";
  ctx.fillRect(left, 0.3, barWidth, 0.5);
  ctx.fillStyle = "#ffe27a";
  ctx.fillRect(fill(fighter.ghost), 0.3, (barWidth * fighter.ghost) / 100, 0.5);
  ctx.fillStyle = COLORS[fighter.side];
  ctx.fillRect(fill(fighter.health), 0.3, (barWidth * fighter.health) / 100, 0.5);
  ctx.strokeStyle = COLORS[fighter.side];
  ctx.lineWidth = 0.07;
  ctx.strokeRect(left, 0.3, barWidth, 0.5);
  ctx.font = "bold 0.45px system-ui, sans-serif";
  ctx.textAlign = fighter.side ? "right" : "left";
  ctx.fillStyle = COLORS[fighter.side];
  ctx.fillText(NAMES[fighter.side], fighter.side ? width - 0.35 : 0.35, 1.2);
  for (let i = 0; i < 2; i++) {
   const x = fighter.side ? width - 3.1 - i * 0.5 : 2.6 + i * 0.5;
   ctx.beginPath();
   ctx.arc(x, 1.2, 0.17, 0, Math.PI * 2);
   ctx.fillStyle = state.wins[fighter.side] > i ? "#c8ff4a" : "rgba(12, 7, 24, 0.8)";
   ctx.fill();
   ctx.stroke();
  }
 }
 ctx.textAlign = "center";
 ctx.fillStyle = state.clock < 10 ? "#ff4fc8" : "#ffe27a";
 ctx.font = "bold 0.95px system-ui, sans-serif";
 ctx.fillText(String(Math.ceil(state.clock)), width / 2, 0.62);
 ctx.fillStyle = "#ffffff";
 ctx.font = "bold 0.36px system-ui, sans-serif";
 ctx.fillText(`ASALTO ${state.round}`, width / 2, 1.35);
 ctx.textAlign = "left";
 ctx.fillStyle = "#3ff2dc";
 ctx.font = "bold 0.48px system-ui, sans-serif";
 ctx.fillText(`PUNTOS ${state.score}`, 0.35, 8.45);
}

function banner(state) {
 if (state.over) return state.won ? "¡VICTORIA!" : state.wins[0] === state.wins[1] ? "EMPATE" : "DERROTA";
 if (state.phase === "intro") return state.phaseTime < INTRO - 0.6 ? `ASALTO ${state.round}` : "¡LUCHA!";
 if (state.phase === "ko") return state.call;
 return state.phase === "fight" && state.phaseTime < 0.5 ? "¡LUCHA!" : "";
}

export function draw(ctx, state, time) {
 const { width } = GAME.field;
 ctx.save();
 drawBackground(ctx, time);
 for (const shot of state.shots) drawShot(ctx, shot, time);
 for (const fighter of state.fighters.toSorted((a, b) => (b.action === "ko") - (a.action === "ko"))) drawFighter(ctx, fighter, time);
 for (const spark of state.sparks) {
  ctx.globalAlpha = spark.life / 0.35;
  ctx.fillStyle = spark.color;
  ctx.fillRect(spark.x - 0.07, spark.y - 0.07, 0.14, 0.14);
 }
 ctx.globalAlpha = 1;
 drawHud(ctx, state);
 const text = banner(state);
 if (text) {
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = "bold 1.5px system-ui, sans-serif";
  ctx.lineWidth = 0.22;
  ctx.lineJoin = "round";
  ctx.strokeStyle = "#0c0718";
  ctx.strokeText(text, width / 2, 4.1);
  ctx.fillStyle = state.phase === "ko" && Math.sin(time * 14) > 0 ? "#ff4fc8" : "#ffe27a";
  ctx.fillText(text, width / 2, 4.1);
  if (state.over) {
   ctx.font = "bold 0.6px system-ui, sans-serif";
   ctx.fillStyle = "#ffffff";
   ctx.fillText(`${state.wins[0]} – ${state.wins[1]}`, width / 2, 5.2);
  }
 }
 ctx.restore();
}

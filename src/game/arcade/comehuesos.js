export const GAME = {
 id: "comehuesos",
 title: "Comehuesos",
 field: { width: 16, height: 9 },
 max: 99999,
 buttons: [],
 help: { keys: "Flechas o WASD para guiar a Woody: cómete los huesos y huye de los gatos.", touch: "Usa la cruceta para guiar a Woody: cómete los huesos y huye de los gatos." },
 sounds: { hueso: "come", huesote: "mejora", gato: "captura", pillado: "golpe", vida: "vida", nivel: "asalto", fin: "fin" },
};

// Medio laberinto: la última columna es el eje y el resto se refleja a la derecha
const HALF = [
 "###############",
 "#o....##......#",
 "#.###.##.####.#",
 "#.###.##.####.#",
 "#..............",
 "#.###.####.###.",
 "#.....####.....",
 "#####.####.###=",
 "#####.####.#hhh",
 "    .......#hhh",
 "#####.####.#hhh",
 "#####.####.####",
 "#.....####.....",
 "#.###.####.####",
 "#............. ",
 "#.##.###.##.##.",
 "#.##.###.##.##.",
 "#o.............",
 "###############",
];
const MAZE = HALF.map((row) => row + [...row.slice(0, -1)].reverse().join(""));
const COLS = MAZE[0].length, ROWS = MAZE.length, CELL = 0.44;
const LEFT = (GAME.field.width - COLS * CELL) / 2, TOP = (GAME.field.height - ROWS * CELL) / 2;
const PRESS = { up: [0, -1], left: [-1, 0], down: [0, 1], right: [1, 0] };
const DIRS = Object.values(PRESS);
const BONE = { ".": 1, o: 2 };
const POINTS = { bone: 10, big: 50, cat: 150, clear: 250 };
const EXTRA_LIFE = 10000, CHEW = 0.22;
const DOOR = [14, 6], HOME = [14, 9];
// Tramos alternos de paseo y caza: los gatos van a su esquina y luego a por Woody
const CYCLE = [6, 26, 31, 51, 55];
const RELEASE = [0, 2, 5, 8];
const CATS = [
 { color: "#ff9a3c", mind: "chase", corner: [COLS, -2], start: [14, 6] },
 { color: "#8a9bd0", mind: "ambush", corner: [-1, -2], start: [12, 9] },
 { color: "#f2e3c4", mind: "wander", corner: [-1, ROWS + 1], start: [14, 9] },
 { color: "#ff4fc8", mind: "shy", corner: [COLS, ROWS + 1], start: [16, 9], stripes: true },
];
const FUR = "#141018", RIM = "rgba(214, 200, 255, 0.6)", TAU = Math.PI * 2;

const wrap = (x) => (x + COLS) % COLS;
const tile = (x, y) => MAZE[y]?.[wrap(x)] ?? "#";
const open = (x, y) => !"#=h".includes(tile(x, y));
const fresh = () => [...MAZE.join("")].map((cell) => BONE[cell] ?? 0);
const TOTAL = fresh().filter(Boolean).length;

function flow(goals) {
 const far = MAZE.map((row) => [...row].map(() => Infinity));
 for (const [x, y] of goals) far[y][x] = 0;
 const queue = [...goals];
 for (const [x, y] of queue) {
  for (const [dx, dy] of DIRS) {
   const nx = wrap(x + dx), ny = y + dy;
   if (tile(nx, ny) === "#" || far[ny][nx] !== Infinity) continue;
   far[ny][nx] = far[y][x] + 1;
   queue.push([nx, ny]);
  }
 }
 return far;
}
const TO_DOOR = flow([DOOR]), TO_HOME = flow([HOME]);

const SIDES = [[0, -1, 0, 0, 1, 0], [-1, 0, 0, 0, 0, 1], [0, 1, 0, 1, 1, 1], [1, 0, 1, 0, 1, 1]];
const WALLS = MAZE.flatMap((row, y) => [...row].flatMap((cell, x) => (cell === "#" ? [[x, y]] : [])));
const EDGES = WALLS.flatMap(([x, y]) => SIDES.filter(([dx, dy]) => (MAZE[y + dy]?.[x + dx] ?? "#") !== "#").map(([, , x1, y1, x2, y2]) => [LEFT + (x + x1) * CELL, TOP + (y + y1) * CELL, LEFT + (x + x2) * CELL, TOP + (y + y2) * CELL]));

const woodySpeed = (level) => 6.6 + Math.min(level - 1, 4) * 0.1;
const catSpeed = (level) => 5.5 + Math.min(level - 1, 6) * 0.3;
const scareTime = (level) => Math.max(2, 7 - (level - 1) * 0.8);
const releaseTime = (level, index) => RELEASE[index] * Math.max(0.4, 1 - (level - 1) * 0.15);
const hunting = (clock) => CYCLE.filter((edge) => clock >= edge).length % 2 === 1;
const spot = (actor) => [actor.x + actor.dx * actor.t, actor.y + actor.dy * actor.t];

function reset(state) {
 state.woody = { x: 14, y: 14, dx: -1, dy: 0, t: 0, face: -1, chew: 0 };
 state.cats = CATS.map((kind, index) => ({ ...kind, x: kind.start[0], y: kind.start[1], dx: index ? 0 : -1, dy: 0, t: 0, state: index ? "house" : "out", scared: false, wait: 0 }));
 state.clock = 0;
 state.scare = 0;
 state.chain = 0;
 state.want = null;
}

export function createGame(random = Math.random) {
 const state = { score: 0, over: false, lives: 3, level: 1, extra: false, phase: "ready", timer: 2, bones: fresh(), left: TOTAL, crunch: 1, wantTime: 0, popup: null, random };
 reset(state);
 return state;
}

function gain(state, points, events) {
 state.score = Math.min(GAME.max, state.score + points);
 if (state.extra || state.score < EXTRA_LIFE) return;
 state.extra = true;
 state.lives += 1;
 events.push("vida");
}

function wanted({ x, y, pressed }) {
 const name = Object.keys(PRESS).find((key) => pressed[key]);
 if (name) return PRESS[name];
 if (Math.max(Math.abs(x), Math.abs(y)) < 0.3) return null;
 return Math.abs(x) > Math.abs(y) ? [Math.sign(x), 0] : [0, Math.sign(y)];
}

// El giro se guarda un momento para poder pedirlo antes de llegar al cruce
function listen(state, dt, input) {
 const way = wanted(input);
 state.wantTime = way ? 0.5 : state.wantTime - dt;
 if (way) state.want = way;
 else if (state.wantTime <= 0) state.want = null;
}

function turn(woody, want) {
 if (want && open(woody.x + want[0], woody.y + want[1])) [woody.dx, woody.dy] = want;
 else if (!open(woody.x + woody.dx, woody.y + woody.dy)) Object.assign(woody, { dx: 0, dy: 0, t: 0 });
 if (woody.dx) woody.face = woody.dx;
}

function scare(state) {
 state.scare = scareTime(state.level);
 state.chain = 0;
 for (const cat of state.cats) {
  if (cat.state !== "out") continue;
  cat.scared = true;
  if (!cat.dx && !cat.dy) continue;
  Object.assign(cat, { x: wrap(cat.x + cat.dx), y: cat.y + cat.dy, dx: -cat.dx, dy: -cat.dy, t: 1 - cat.t });
 }
}

function eat(state, events) {
 const { woody } = state, index = woody.y * COLS + woody.x, bone = state.bones[index];
 if (!bone) return;
 state.bones[index] = 0;
 state.left -= 1;
 woody.chew = CHEW;
 if (bone === 2) {
  gain(state, POINTS.big, events);
  scare(state);
  events.push("huesote");
  return;
 }
 gain(state, POINTS.bone, events);
 if (state.crunch < 0.125) return;
 state.crunch = 0;
 events.push("hueso");
}

function moveWoody(state, dt, events) {
 const { woody, want } = state;
 const moving = woody.dx || woody.dy;
 if (moving && want && want[0] === -woody.dx && want[1] === -woody.dy) Object.assign(woody, { x: wrap(woody.x + woody.dx), y: woody.y + woody.dy, dx: want[0], dy: want[1], t: 1 - woody.t, face: want[0] || woody.face });
 if (!woody.dx && !woody.dy) turn(woody, want);
 if (!woody.dx && !woody.dy) return;
 woody.t += woodySpeed(state.level) * dt;
 if (woody.t < 1) return;
 woody.x = wrap(woody.x + woody.dx);
 woody.y += woody.dy;
 woody.t -= 1;
 eat(state, events);
 turn(woody, want);
}

function travel(actor, distance, pick) {
 if (!actor.dx && !actor.dy) pick(actor);
 if (!actor.dx && !actor.dy) return;
 actor.t += distance;
 if (actor.t < 1) return;
 actor.x = wrap(actor.x + actor.dx);
 actor.y += actor.dy;
 actor.t -= 1;
 pick(actor);
}

function follow(cat, far, arrive) {
 if (far[cat.y][cat.x] === 0) {
  Object.assign(cat, { dx: 0, dy: 0, t: 0 });
  arrive();
  return;
 }
 const remaining = ([dx, dy]) => far[cat.y + dy]?.[wrap(cat.x + dx)] ?? Infinity;
 [cat.dx, cat.dy] = DIRS.reduce((best, way) => (remaining(way) < remaining(best) ? way : best));
}

function aim(state, cat) {
 const { woody } = state;
 if (!hunting(state.clock)) return cat.corner;
 if (cat.mind === "ambush") return [woody.x + woody.dx * 4, woody.y + woody.dy * 4];
 if (cat.mind === "shy" && Math.hypot(cat.x - woody.x, cat.y - woody.y) < 7) return cat.corner;
 return [woody.x, woody.y];
}

function roam(state, cat) {
 const ahead = DIRS.filter(([dx, dy]) => open(cat.x + dx, cat.y + dy) && (dx !== -cat.dx || dy !== -cat.dy));
 const ways = ahead.length ? ahead : [[-cat.dx, -cat.dy]];
 if (cat.scared || (cat.mind === "wander" && state.random() < 0.5)) {
  [cat.dx, cat.dy] = ways[Math.floor(state.random() * ways.length)];
  return;
 }
 const [tx, ty] = aim(state, cat);
 const gap = ([dx, dy]) => (cat.x + dx - tx) ** 2 + (cat.y + dy - ty) ** 2;
 [cat.dx, cat.dy] = ways.reduce((best, way) => (gap(way) < gap(best) ? way : best));
}

function steer(state, cat) {
 if (cat.state === "eyes") follow(cat, TO_HOME, () => Object.assign(cat, { state: "house", wait: 0.8 }));
 else if (cat.state === "leaving") follow(cat, TO_DOOR, () => { cat.state = "out"; });
 else roam(state, cat);
}

function moveCat(state, cat, index, dt) {
 if (cat.state === "house") {
  cat.wait -= dt;
  if (cat.wait > 0 || state.clock < releaseTime(state.level, index)) return;
  cat.state = "leaving";
 }
 const speed = { eyes: 11, leaving: 3.2 }[cat.state] ?? (cat.scared ? 3.4 : catSpeed(state.level));
 travel(cat, speed * dt, () => steer(state, cat));
}

function touching(a, b) {
 const [ax, ay] = spot(a), [bx, by] = spot(b), dx = Math.abs(ax - bx);
 return Math.hypot(Math.min(dx, COLS - dx), ay - by) < 0.65;
}

function collide(state, events) {
 for (const cat of state.cats) {
  if (cat.state !== "out" || !touching(cat, state.woody)) continue;
  if (!cat.scared) {
   state.lives -= 1;
   state.phase = "caught";
   state.timer = 1.8;
   events.push("pillado");
   return;
  }
  const points = POINTS.cat * 2 ** state.chain;
  state.chain += 1;
  Object.assign(cat, { state: "eyes", scared: false });
  const [x, y] = spot(cat);
  state.popup = { x, y, points, life: 1 };
  gain(state, points, events);
  events.push("gato");
 }
}

function play(state, dt, events) {
 state.clock += dt;
 state.crunch += dt;
 state.woody.chew = Math.max(0, state.woody.chew - dt);
 if (state.scare > 0) {
  state.scare -= dt;
  if (state.scare <= 0) for (const cat of state.cats) cat.scared = false;
 }
 moveWoody(state, dt, events);
 if (state.left === 0) {
  gain(state, POINTS.clear * state.level, events);
  state.phase = "clear";
  state.timer = 2;
  events.push("nivel");
  return;
 }
 state.cats.forEach((cat, index) => moveCat(state, cat, index, dt));
 collide(state, events);
}

function advancePhase(state, events) {
 if (state.phase === "ready") {
  state.phase = "play";
  return;
 }
 if (state.phase === "clear") {
  state.level += 1;
  state.bones = fresh();
  state.left = TOTAL;
 } else if (state.lives <= 0) {
  state.over = true;
  events.push("fin");
  return;
 }
 reset(state);
 state.phase = "ready";
 state.timer = 2;
}

export function step(state, dt, input) {
 if (state.over) return [];
 const events = [];
 listen(state, dt, input);
 if (state.popup) {
  state.popup.life -= dt;
  if (state.popup.life <= 0) state.popup = null;
 }
 state.timer -= dt;
 if (state.phase === "play") play(state, dt, events);
 else if (state.timer <= 0) advancePhase(state, events);
 return events;
}

const at = (x, y) => [LEFT + (x + 0.5) * CELL, TOP + (y + 0.5) * CELL];

// En el túnel se pinta también la copia que asoma por el otro lado
function place(actor, paint) {
 const [x, y] = spot(actor);
 for (const shift of [0, -COLS, COLS]) if (x + shift > -1 && x + shift < COLS) paint(...at(x + shift, y));
}

function oval(ctx, x, y, rx, ry) {
 ctx.beginPath();
 ctx.ellipse(x, y, rx, ry, 0, 0, TAU);
}

function dot(ctx, x, y, r) {
 ctx.beginPath();
 ctx.arc(x, y, r, 0, TAU);
}

function write(ctx, text, x, y, size, color) {
 ctx.save();
 ctx.translate(x, y);
 ctx.scale(size / 32, size / 32);
 ctx.font = '800 32px "Bricolage Grotesque", system-ui, sans-serif';
 ctx.textAlign = "center";
 ctx.textBaseline = "middle";
 ctx.fillStyle = color;
 ctx.fillText(text, 0, 0);
 ctx.restore();
}

function boneShape(ctx, x, y, size) {
 ctx.rect(x - size, y - size * 0.25, size * 2, size * 0.5);
 for (const [dx, dy] of [[-1, -1], [-1, 1], [1, -1], [1, 1]]) {
  ctx.moveTo(x + dx * size + size * 0.4, y + dy * size * 0.36);
  ctx.arc(x + dx * size, y + dy * size * 0.36, size * 0.4, 0, TAU);
 }
}

function drawMaze(ctx, state, time) {
 const flash = state.phase === "clear" && Math.floor(time * 6) % 2 === 0;
 ctx.fillStyle = "#170b2c";
 for (const [x, y] of WALLS) ctx.fillRect(LEFT + x * CELL, TOP + y * CELL, CELL, CELL);
 ctx.beginPath();
 for (const [x1, y1, x2, y2] of EDGES) {
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
 }
 ctx.lineCap = "round";
 ctx.strokeStyle = flash ? "rgba(255, 255, 255, 0.35)" : "rgba(255, 79, 200, 0.28)";
 ctx.lineWidth = 0.17;
 ctx.stroke();
 ctx.strokeStyle = flash ? "#ffffff" : "#ff4fc8";
 ctx.lineWidth = 0.05;
 ctx.stroke();
 const [doorX, doorY] = at(DOOR[0], DOOR[1] + 1);
 ctx.strokeStyle = "#3ff2dc";
 ctx.lineWidth = 0.07;
 ctx.beginPath();
 ctx.moveTo(doorX - CELL / 2, doorY);
 ctx.lineTo(doorX + CELL / 2, doorY);
 ctx.stroke();
}

function drawBones(ctx, state, time) {
 const cells = state.bones.map((bone, index) => [bone, ...at(index % COLS, Math.floor(index / COLS))]);
 ctx.fillStyle = "#fff6dc";
 ctx.beginPath();
 for (const [bone, x, y] of cells) if (bone === 1) boneShape(ctx, x, y, 0.075);
 ctx.fill();
 const pulse = 1 + Math.sin(time * 6) * 0.12;
 for (const [bone, x, y] of cells) {
  if (bone !== 2) continue;
  const glow = ctx.createRadialGradient(x, y, 0, x, y, CELL * 0.9);
  glow.addColorStop(0, "rgba(200, 255, 74, 0.45)");
  glow.addColorStop(1, "rgba(200, 255, 74, 0)");
  ctx.fillStyle = glow;
  dot(ctx, x, y, CELL * 0.9);
  ctx.fill();
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(-0.5);
  ctx.fillStyle = "#c8ff4a";
  ctx.beginPath();
  boneShape(ctx, 0, 0, 0.14 * pulse);
  ctx.fill();
  ctx.restore();
 }
}

function drawHead(ctx, flap, open) {
 ctx.lineWidth = 0.07;
 ctx.strokeStyle = RIM;
 if (open > 0) {
  ctx.fillStyle = "#ff7aa8";
  oval(ctx, 0.36, 0.24, 0.13, 0.04 + open * 0.1);
  ctx.fill();
 }
 ctx.fillStyle = FUR;
 dot(ctx, 0, 0, 0.38);
 ctx.fill();
 ctx.stroke();
 oval(ctx, 0.36, 0.1, 0.22, 0.15);
 ctx.fill();
 ctx.stroke();
 ctx.fillStyle = "#6b5a78";
 dot(ctx, 0.57, 0.05, 0.065);
 ctx.fill();
 ctx.fillStyle = "#ffffff";
 dot(ctx, 0.14, -0.1, 0.09);
 ctx.fill();
 ctx.fillStyle = FUR;
 dot(ctx, 0.17, -0.1, 0.045);
 ctx.fill();
 ctx.save();
 ctx.translate(-0.06, -0.2);
 ctx.rotate(0.35 + flap);
 ctx.fillStyle = "#2c2238";
 oval(ctx, 0, 0.22, 0.13, 0.28);
 ctx.fill();
 ctx.stroke();
 ctx.restore();
}

function drawWoody(ctx, state, time) {
 const { woody } = state;
 const open = woody.chew > 0 ? Math.sin((woody.chew / CHEW) * Math.PI) : 0;
 const moving = state.phase === "play" && (woody.dx || woody.dy);
 const fall = state.phase === "caught" ? Math.min(1, Math.max(0, (1.4 - state.timer) / 1.2)) : 0;
 if (fall === 1) return;
 place(woody, (x, y) => {
  ctx.save();
  ctx.translate(x, y);
  const halo = ctx.createRadialGradient(0, 0, 0, 0, 0, 0.42);
  halo.addColorStop(0, "rgba(63, 242, 220, 0.3)");
  halo.addColorStop(1, "rgba(63, 242, 220, 0)");
  ctx.fillStyle = halo;
  dot(ctx, 0, 0, 0.42);
  ctx.fill();
  ctx.rotate(fall * Math.PI * 4);
  ctx.scale(woody.face * 0.3 * (1 - fall), 0.3 * (1 - fall));
  ctx.rotate(woody.dy * 0.45);
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(-0.78, 0.05);
  ctx.quadraticCurveTo(-1.05, -0.05, -0.95 + Math.sin(time * 16) * 0.2, -0.45);
  ctx.strokeStyle = RIM;
  ctx.lineWidth = 0.26;
  ctx.stroke();
  ctx.strokeStyle = FUR;
  ctx.lineWidth = 0.14;
  ctx.stroke();
  ctx.fillStyle = FUR;
  ctx.strokeStyle = RIM;
  ctx.lineWidth = 0.07;
  for (const [x0, phase] of [[-0.7, 0], [-0.45, Math.PI], [0, Math.PI], [0.25, 0]]) {
   ctx.beginPath();
   ctx.rect(x0 + (moving ? Math.sin(time * 18 + phase) * 0.08 : 0), 0.3, 0.14, 0.36);
   ctx.fill();
   ctx.stroke();
  }
  oval(ctx, -0.25, 0.2, 0.62, 0.32);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = "#ffffff";
  oval(ctx, 0.22, 0.28, 0.15, 0.18);
  ctx.fill();
  ctx.translate(0.35, -0.22);
  drawHead(ctx, open * 0.6 + (moving ? Math.sin(time * 12) * 0.12 : 0), open);
  ctx.restore();
 });
}

function drawEyes(ctx, look) {
 for (const side of [-1, 1]) {
  ctx.fillStyle = "#fffbe8";
  oval(ctx, side * 0.16, -0.12, 0.12, 0.15);
  ctx.fill();
  ctx.fillStyle = "#1a0f22";
  oval(ctx, side * 0.16 + look[0] * 0.04, -0.12 + look[1] * 0.04, 0.035, 0.1);
  ctx.fill();
 }
}

function drawCat(ctx, cat, index, state, time) {
 const look = [cat.dx, cat.dy];
 const blink = state.scare < 2 && Math.floor(time * 8) % 2 === 1;
 const color = cat.scared ? (blink ? "#f4fffd" : "#3ff2dc") : cat.color;
 const bob = cat.state === "house" ? Math.sin(time * 5 + index) * 0.06 : 0;
 place(cat, (x, y) => {
  ctx.save();
  ctx.translate(x, y + bob);
  ctx.scale(0.36, 0.36);
  if (cat.state === "eyes") {
   drawEyes(ctx, look);
   ctx.strokeStyle = cat.color;
   ctx.lineWidth = 0.1;
   ctx.beginPath();
   ctx.ellipse(0, 0.3, 0.32, 0.1, 0, 0, Math.PI);
   ctx.stroke();
   ctx.fillStyle = "#ffd34a";
   dot(ctx, 0, 0.45, 0.08);
   ctx.fill();
   ctx.restore();
   return;
  }
  ctx.strokeStyle = color;
  ctx.lineWidth = 0.14;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(0.3, 0.55);
  ctx.quadraticCurveTo(0.85, 0.55, 0.7 + Math.sin(time * 5 + index) * 0.15, -0.05);
  ctx.stroke();
  ctx.fillStyle = color;
  oval(ctx, 0, 0.42, 0.4, 0.3);
  ctx.fill();
  for (const side of [-1, 1]) {
   ctx.beginPath();
   if (cat.scared) {
    ctx.moveTo(side * 0.18, -0.32);
    ctx.lineTo(side * 0.7, -0.36);
    ctx.lineTo(side * 0.36, -0.06);
   } else {
    ctx.moveTo(side * 0.1, -0.34);
    ctx.lineTo(side * 0.34, -0.8);
    ctx.lineTo(side * 0.4, -0.16);
   }
   ctx.fill();
  }
  dot(ctx, 0, -0.08, 0.4);
  ctx.fill();
  ctx.strokeStyle = "rgba(12, 7, 24, 0.55)";
  ctx.lineWidth = 0.04;
  ctx.beginPath();
  for (const side of [-1, 1]) {
   ctx.moveTo(side * 0.14, 0.08);
   ctx.lineTo(side * 0.52, 0.02);
   ctx.moveTo(side * 0.14, 0.12);
   ctx.lineTo(side * 0.5, 0.16);
  }
  if (cat.stripes && !cat.scared) {
   for (const x0 of [-0.12, 0, 0.12]) {
    ctx.moveTo(x0, -0.46);
    ctx.lineTo(x0 * 0.7, -0.32);
   }
  }
  ctx.stroke();
  if (cat.scared) {
   ctx.fillStyle = "#0c0718";
   for (const side of [-1, 1]) {
    dot(ctx, side * 0.15, -0.14, 0.06);
    ctx.fill();
   }
   ctx.beginPath();
   for (let i = 0; i <= 4; i++) ctx.lineTo(-0.2 + i * 0.1, 0.16 + (i % 2) * 0.06);
   ctx.strokeStyle = "#0c0718";
   ctx.lineWidth = 0.05;
   ctx.stroke();
  } else {
   drawEyes(ctx, look);
   ctx.fillStyle = "#ff7aa8";
   ctx.beginPath();
   ctx.moveTo(-0.06, 0.02);
   ctx.lineTo(0.06, 0.02);
   ctx.lineTo(0, 0.09);
   ctx.fill();
  }
  ctx.restore();
 });
}

function banner(state) {
 if (state.over) return "¡SE ACABÓ!";
 if (state.phase === "clear") return "¡LIMPIO!";
 if (state.phase !== "ready") return "";
 return state.level === 1 ? "¡LISTO!" : `¡NIVEL ${state.level}!`;
}

function drawHud(ctx, state) {
 const left = LEFT / 2, right = GAME.field.width - LEFT / 2;
 write(ctx, "PUNTOS", left, 0.75, 0.24, "#ff4fc8");
 write(ctx, String(state.score), left, 1.2, 0.42, "#fff6dc");
 write(ctx, "NIVEL", left, 2.1, 0.24, "#ff4fc8");
 write(ctx, String(state.level), left, 2.55, 0.42, "#c8ff4a");
 write(ctx, "VIDAS", right, 0.75, 0.24, "#3ff2dc");
 for (let i = 0; i < Math.min(state.lives, 6); i++) {
  ctx.save();
  ctx.translate(right - 0.05, 1.3 + i * 0.55);
  ctx.scale(0.42, 0.42);
  drawHead(ctx, 0, 0);
  ctx.restore();
 }
 const text = banner(state);
 if (!text) return;
 const [x, y] = at(14, 12);
 ctx.fillStyle = "rgba(12, 7, 24, 0.85)";
 ctx.fillRect(x - 1.4, y - 0.3, 2.8, 0.6);
 write(ctx, text, x, y + 0.02, 0.42, state.over ? "#ff4fc8" : "#c8ff4a");
}

export function draw(ctx, state, time) {
 ctx.save();
 ctx.fillStyle = "#0c0718";
 ctx.fillRect(0, 0, GAME.field.width, GAME.field.height);
 drawMaze(ctx, state, time);
 drawBones(ctx, state, time);
 ctx.save();
 ctx.beginPath();
 ctx.rect(LEFT, TOP, COLS * CELL, ROWS * CELL);
 ctx.clip();
 if (state.phase !== "caught" || state.timer > 1.2) state.cats.forEach((cat, index) => drawCat(ctx, cat, index, state, time));
 drawWoody(ctx, state, time);
 ctx.restore();
 if (state.popup) write(ctx, String(state.popup.points), ...at(state.popup.x, state.popup.y - (1 - state.popup.life) * 0.8), 0.3, "#3ff2dc");
 drawHud(ctx, state);
 ctx.restore();
}

const cellOf = (actor) => {
 const [x, y] = spot(actor);
 return [wrap(Math.round(x)), Math.round(y)];
};

const steady = (x, y) => ({ x, y, held: { a: false, b: false, c: false }, pressed: { a: false, b: false, c: false, up: false, down: false, left: false, right: false } });

// Busca el hueso más cercano al que Woody llegue antes que los gatos; solo da media vuelta si el peligro está delante
export function autoplay(state) {
 const { woody, cats } = state;
 const behind = [woody.x, woody.y], ahead = [wrap(woody.x + woody.dx), woody.y + woody.dy];
 const danger = flow(cats.filter((cat) => cat.state === "out" && !cat.scared).map(cellOf));
 const risk = ([x, y]) => danger[y][x];
 if (risk(ahead) <= 2 && risk(behind) > risk(ahead)) return steady(-woody.dx, -woody.dy);
 const prey = state.scare > 1.5 ? cats.filter((cat) => cat.scared).map(cellOf) : [];
 const seen = new Set([behind[1] * COLS + behind[0], ahead[1] * COLS + ahead[0]]);
 const queue = [[...ahead, null, 1]];
 for (const [x, y, first, steps] of queue) {
  if (first && (state.bones[y * COLS + x] || prey.some(([px, py]) => px === x && py === y))) return steady(...first);
  for (const way of DIRS) {
   const nx = wrap(x + way[0]), ny = y + way[1], key = ny * COLS + nx;
   if (!open(nx, ny) || seen.has(key) || danger[ny][nx] <= steps + 2) continue;
   seen.add(key);
   queue.push([nx, ny, first ?? way, steps + 1]);
  }
 }
 const room = ([dx, dy]) => (open(ahead[0] + dx, ahead[1] + dy) && (dx !== -woody.dx || dy !== -woody.dy) ? risk([wrap(ahead[0] + dx), ahead[1] + dy]) : -1);
 return steady(...DIRS.reduce((best, way) => (room(way) > room(best) ? way : best)));
}

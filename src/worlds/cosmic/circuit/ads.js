import { FONT } from "../canvas";
import { randomFrom } from "../../living/kit/geometry";

// Los anuncios de la pista: marcas inventadas, cada una con su dibujo a todo el panel. «color» es el del tubo de neón del marco
const W = 1024, H = 384, TAU = Math.PI * 2;
export const ATLAS = { columns: 2, rows: 4, cell: [W, H] };

function fill(ctx, stops, [x0, y0, x1, y1] = [0, 0, 0, H]) {
 const paint = ctx.createLinearGradient(x0, y0, x1, y1);
 stops.forEach((color, i) => paint.addColorStop(i / (stops.length - 1), color));
 ctx.fillStyle = paint;
 ctx.fillRect(0, 0, W, H);
}
const disc = (ctx, x, y, r, color) => {
 ctx.fillStyle = color;
 ctx.beginPath();
 ctx.arc(x, y, r, 0, TAU);
 ctx.fill();
};
const shape = (ctx, points, color) => {
 ctx.fillStyle = color;
 ctx.beginPath();
 points.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
 ctx.fill();
};
const line = (ctx, width, color, draw) => {
 ctx.lineWidth = width;
 ctx.strokeStyle = color;
 ctx.lineCap = ctx.lineJoin = "round";
 ctx.beginPath();
 draw(ctx);
 ctx.stroke();
};
// Texto del tamaño más grande que cabe en «room»; «slant» lo tumba y «shade» le pone una sombra recta detrás
function write(ctx, text, x, y, { size, room, color, weight = 800, slant = 0, shade, align = "left" }) {
 ctx.save();
 ctx.translate(x, y);
 ctx.transform(1, 0, -slant, 1, 0, 0);
 ctx.textAlign = align;
 ctx.font = `${weight} ${size}px ${FONT}`;
 const wide = ctx.measureText(text).width;
 if (wide > room) ctx.font = `${weight} ${Math.floor((size * room) / wide)}px ${FONT}`;
 if (shade) {
  ctx.fillStyle = shade;
  ctx.fillText(text, size * 0.05, size * 0.05);
 }
 ctx.fillStyle = color;
 ctx.fillText(text, 0, 0);
 ctx.restore();
}

function cola(ctx) {
 fill(ctx, ["#d8ff5c", "#6fd63a"], [0, 0, W, H]);
 const random = randomFrom(0.31);
 for (let i = 0; i < 34; i++) disc(ctx, 560 + random() * 460, random() * H, 5 + random() * 26, `rgba(255, 255, 255, ${0.12 + random() * 0.25})`);
 ctx.save();
 ctx.translate(850, 205);
 ctx.rotate(0.2);
 ctx.fillStyle = "#1a5c33";
 ctx.beginPath();
 ctx.roundRect(-84, -160, 168, 320, 26);
 ctx.fill();
 ctx.fillStyle = "#e9fff0";
 ctx.fillRect(-84, -132, 168, 14);
 ctx.fillRect(-84, 118, 168, 14);
 disc(ctx, 0, 0, 62, "#d8ff5c");
 disc(ctx, -18, -14, 15, "#8fbf2c");
 disc(ctx, 24, 16, 21, "#8fbf2c");
 disc(ctx, -20, 30, 10, "#8fbf2c");
 ctx.restore();
 write(ctx, "GLUP COLA", 52, 216, { size: 170, room: 660, color: "#123f24", slant: 0.14, shade: "#f4ffd0" });
 write(ctx, "Sabor a cráter", 58, 306, { size: 66, room: 560, color: "#123f24", weight: 700 });
}

function neon(ctx) {
 fill(ctx, ["#2a0b45", "#7a1470"], [0, 0, W, H]);
 const bars = [90, 160, 230, 130, 270, 190, 300, 150, 220, 110, 180, 80];
 bars.forEach((high, i) => {
  ctx.fillStyle = i % 2 ? "#ff4fb0" : "#62f6e6";
  ctx.beginPath();
  ctx.roundRect(620 + i * 33, H - high, 22, high + 20, 10);
  ctx.fill();
 });
 ctx.save();
 ctx.shadowColor = "#ff4fb0";
 ctx.shadowBlur = 34;
 write(ctx, "NEÓN", 50, 190, { size: 190, room: 560, color: "#ffd9ee" });
 ctx.shadowColor = "#62f6e6";
 write(ctx, "88.4", 54, 330, { size: 130, room: 300, color: "#d8fffb" });
 ctx.restore();
 write(ctx, "La radio que", 350, 278, { size: 40, room: 260, color: "#ffffff", weight: 700 });
 write(ctx, "no duerme", 350, 326, { size: 40, room: 260, color: "#ffffff", weight: 700 });
}

function palm(ctx, x, y, tall, lean, color) {
 line(ctx, tall * 0.06, color, () => (ctx.moveTo(x, y), ctx.quadraticCurveTo(x + lean * 0.2, y - tall * 0.6, x + lean, y - tall)));
 for (const [dx, dy, bend] of [[-1, 0.12, -0.42], [-0.72, 0.5, -0.2], [-0.55, -0.4, -0.55], [0.5, -0.42, -0.55], [1, 0.08, -0.44], [0.75, 0.48, -0.2]]) {
  line(ctx, tall * 0.055, color, () => (ctx.moveTo(x + lean, y - tall), ctx.quadraticCurveTo(x + lean + dx * tall * 0.25, y - tall + bend * tall * 0.5, x + lean + dx * tall * 0.42, y - tall + dy * tall * 0.42)));
 }
}
function bay(ctx) {
 fill(ctx, ["#3d1a78", "#ff4f9a", "#ffb15c"]);
 ctx.save();
 ctx.beginPath();
 for (const [y, h] of [[0, 190], [198, 18], [226, 16], [252, 14], [276, 12]]) ctx.rect(0, y, W, h);
 ctx.clip();
 disc(ctx, 770, 190, 140, "#ffe27a");
 ctx.restore();
 ctx.fillStyle = "#5b1f7d";
 ctx.fillRect(0, 300, W, H - 300);
 for (let i = 0; i < 9; i++) {
  ctx.fillStyle = "rgba(255, 210, 122, 0.8)";
  ctx.fillRect(770 - 120 + i * 11, 310 + i * 8, 240 - i * 22, 4);
 }
 palm(ctx, 950, 384, 300, -36, "#1c0b38");
 palm(ctx, 676, 384, 190, 22, "#1c0b38");
 write(ctx, "BAHÍA ROSA", 48, 186, { size: 150, room: 560, color: "#fff2dc", slant: 0.12, shade: "#5b1f7d" });
 write(ctx, "99.1 · Aquí siempre es verano", 52, 262, { size: 48, room: 520, color: "#ffffff", weight: 700 });
}

function hotel(ctx) {
 fill(ctx, ["#0d1440", "#3a2f8f"]);
 const random = randomFrom(0.52);
 for (let i = 0; i < 70; i++) disc(ctx, random() * W, random() * 300, 1 + random() * 2.4, "rgba(255, 255, 255, 0.8)");
 const ring = (from, to) => line(ctx, 20, "#ffd84a", () => ctx.ellipse(800, 150, 205, 46, -0.28, from, to));
 ring(Math.PI, TAU);
 disc(ctx, 800, 150, 108, "#ff9e6b");
 ctx.save();
 ctx.beginPath();
 ctx.arc(800, 150, 108, 0, TAU);
 ctx.clip();
 ctx.fillStyle = "#ffc08a";
 for (const y of [84, 140, 196]) ctx.fillRect(680, y, 240, 22);
 ctx.restore();
 ring(0, Math.PI);
 [[590, 120], [668, 170], [746, 96], [824, 140], [902, 110]].forEach(([x, tall], i) => {
  ctx.fillStyle = "#0a0d2c";
  ctx.fillRect(x, H - tall, 70, tall);
  for (let k = 0; k < Math.floor(tall / 28); k++) for (const dx of [12, 40]) if ((k + i + dx) % 3) ((ctx.fillStyle = "#ffd84a"), ctx.fillRect(x + dx, H - tall + 12 + k * 28, 18, 14));
 });
 write(ctx, "HOTEL", 52, 138, { size: 104, room: 500, color: "#ffffff" });
 write(ctx, "ANILLO", 50, 268, { size: 150, room: 520, color: "#ffd84a" });
 write(ctx, "Todas las habitaciones dan a Saturno", 54, 334, { size: 40, room: 510, color: "#e6e4ff", weight: 700 });
}

function boots(ctx) {
 fill(ctx, ["#ff8a2b", "#ff5a3c"], [0, 0, W, H]);
 for (let i = 0; i < 3; i++) line(ctx, 10, "rgba(255, 244, 214, 0.75)", () => (ctx.setLineDash([2, 26]), ctx.arc(622 + i * 84, 350, 40, Math.PI, TAU)));
 ctx.setLineDash([]);
 ctx.save();
 ctx.translate(845, 160);
 ctx.rotate(-0.18);
 shape(ctx, [[-72, -118], [30, -118], [36, 6], [118, 34], [128, 82], [-72, 82]], "#2a1458");
 shape(ctx, [[-82, -136], [40, -136], [40, -100], [-82, -100]], "#62f6e6");
 shape(ctx, [[-78, 82], [134, 82], [134, 108], [-78, 108]], "#fff4d6");
 for (const y of [-74, -44, -14]) line(ctx, 9, "#fff4d6", () => (ctx.moveTo(-14, y), ctx.lineTo(28, y + 8)));
 for (const x of [-40, 86]) line(ctx, 10, "#fff4d6", () => [0, 1, 2, 3, 4].forEach((k) => ctx.lineTo(x + (k % 2 ? 22 : -22), 112 + k * 17)));
 ctx.restore();
 write(ctx, "ZORB", 46, 232, { size: 240, room: 600, color: "#fff4d6", slant: 0.16, shade: "#2a1458" });
 write(ctx, "Botas con las que se bota", 54, 318, { size: 54, room: 470, color: "#2a1458", weight: 700 });
}

function pixels(ctx) {
 fill(ctx, ["#1f1147", "#6a1f8a"], [0, 0, W, H]);
 const cell = 24, colors = ["#fff1a8", "#ffd84a", "#ff9b3d", "#ff5a7a"];
 for (let i = -7; i <= 7; i++) {
  for (let j = -7; j <= 7; j++) {
   const r = Math.hypot(i, j), ray = r > 5.4 && r < 7.6 && (i === 0 || j === 0 || Math.abs(i) === Math.abs(j));
   if (r > 5 && !ray) continue;
   ctx.fillStyle = colors[ray ? 1 : Math.min(3, Math.floor((r + (j > 0 ? 1.4 : 0)) / 1.6))];
   ctx.fillRect(810 + i * cell, 180 + j * cell, cell - 3, cell - 3);
  }
 }
 write(ctx, "PÍXEL", 50, 168, { size: 160, room: 540, color: "#ffd84a", shade: "#ff5a7a" });
 write(ctx, "SOLAR", 50, 296, { size: 146, room: 540, color: "#ffffff", shade: "#ff5a7a" });
 write(ctx, "Tan retro que es del futuro", 54, 352, { size: 42, room: 540, color: "#f4d9ff", weight: 700 });
}

function lab(ctx) {
 fill(ctx, ["#0b5f6b", "#0aa89a"], [0, 0, W, H]);
 for (let x = 0; x < W; x += 48) line(ctx, 2, "rgba(255, 255, 255, 0.1)", () => (ctx.moveTo(x, 0), ctx.lineTo(x, H)));
 for (let y = 0; y < H; y += 48) line(ctx, 2, "rgba(255, 255, 255, 0.1)", () => (ctx.moveTo(0, y), ctx.lineTo(W, y)));
 shape(ctx, [[806, 176], [862, 176], [946, 326], [928, 352], [740, 352], [722, 326]], "#eafffb");
 shape(ctx, [[776, 236], [892, 236], [938, 322], [924, 340], [744, 340], [730, 322]], "#ff4fb0");
 ctx.fillStyle = "#eafffb";
 ctx.fillRect(806, 70, 56, 112);
 ctx.beginPath();
 ctx.roundRect(788, 48, 92, 30, 12);
 ctx.fill();
 [[806, 300, 15], [858, 270, 20], [892, 312, 11], [836, 210, 12], [828, 26, 14], [872, 4, 18], [780, 14, 8]].forEach(([x, y, r]) => disc(ctx, x, y, r, y > 100 ? "#ffd3ec" : "#ff8fd0"));
 write(ctx, "COSMIC", 50, 160, { size: 150, room: 600, color: "#ffffff" });
 write(ctx, "LAB", 50, 292, { size: 150, room: 320, color: "#d8ff5c" });
 write(ctx, "Inventos que", 360, 240, { size: 50, room: 320, color: "#eafffb", weight: 700 });
 write(ctx, "casi funcionan", 360, 292, { size: 50, room: 320, color: "#eafffb", weight: 700 });
}

function orbit(ctx) {
 fill(ctx, ["#f4eeff", "#cdb8ff"], [0, 0, W, H]);
 for (let i = 6; i > 0; i--) disc(ctx, 830, 192, i * 58, i % 2 ? "#8a5cff" : "#b697ff");
 disc(ctx, 830, 192, 34, "#d8ff5c");
 disc(ctx, 830, 192, 10, "#2a1458");
 disc(ctx, 700, 84, 28, "#ff4fb0");
 disc(ctx, 984, 300, 18, "#62f6e6");
 write(ctx, "ÓRBITA", 48, 180, { size: 170, room: 540, color: "#2a1458", slant: 0.12 });
 write(ctx, "FM", 48, 318, { size: 150, room: 240, color: "#ff2f8f", slant: 0.12 });
 write(ctx, "Música sin", 268, 264, { size: 48, room: 260, color: "#2a1458", weight: 700 });
 write(ctx, "gravedad", 268, 314, { size: 48, room: 260, color: "#2a1458", weight: 700 });
}

export const ADS = [
 { color: "#d8ff5c", draw: cola },
 { color: "#ff4fb0", draw: neon },
 { color: "#ffb15c", draw: bay },
 { color: "#ffd84a", draw: hotel },
 { color: "#62f6e6", draw: boots },
 { color: "#ff5a7a", draw: pixels },
 { color: "#62f6e6", draw: lab },
 { color: "#b697ff", draw: orbit },
];
export const adOf = (i) => i % ADS.length;

export function paintAds(ctx, width, height) {
 ctx.clearRect(0, 0, width, height);
 ctx.textBaseline = "alphabetic";
 ADS.forEach(({ draw }, i) => {
  ctx.save();
  ctx.translate((i % ATLAS.columns) * W, Math.floor(i / ATLAS.columns) * H);
  ctx.beginPath();
  ctx.rect(0, 0, W, H);
  ctx.clip();
  draw(ctx);
  ctx.restore();
 });
}

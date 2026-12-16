import * as THREE from "three";

export const FONT = '"Bricolage Grotesque", system-ui, sans-serif';

// Un lienzo con su textura; «draw» se repite cuando llega la fuente para que el texto no salga con la de sistema
export function paintedTexture(width, height, draw) {
 const canvas = Object.assign(document.createElement("canvas"), { width, height });
 const texture = new THREE.CanvasTexture(canvas);
 texture.colorSpace = THREE.SRGBColorSpace;
 texture.anisotropy = 8;
 const redraw = (...args) => {
  draw(canvas.getContext("2d"), width, height, ...args);
  texture.needsUpdate = true;
 };
 redraw();
 document.fonts?.ready.then(() => redraw());
 return { canvas, texture, redraw };
}

// Placa de nombre opaca: fondo, borde de luz y el texto dentro, sin transparencias que se hundan en lo de detrás
export function nameplate(text, { color = "#d8ff5c", glow = "#c8ff4a", back = "#120c24", ratio = 3.6 } = {}) {
 const width = 1024, height = Math.round(width / ratio);
 return paintedTexture(width, height, (ctx) => {
  ctx.fillStyle = back;
  ctx.fillRect(0, 0, width, height);
  ctx.strokeStyle = glow;
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.roundRect(14, 14, width - 28, height - 28, 26);
  ctx.stroke();
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  let size = Math.round(height * 0.62);
  ctx.font = `800 ${size}px ${FONT}`;
  while (ctx.measureText(text).width > width - 120 && size > 40) ctx.font = `800 ${(size -= 4)}px ${FONT}`;
  ctx.shadowColor = glow;
  ctx.shadowBlur = 18;
  ctx.fillStyle = color;
  ctx.fillText(text, width / 2, height / 2 + size * 0.06);
 });
}

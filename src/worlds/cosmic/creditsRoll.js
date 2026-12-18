import { useEffect, useRef } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import { hash, sin, smoothstep, step, texture, uniform, uv, vec2, vec3 } from "three/tsl";
import { CREDITS } from "../../content/credits";
import { unlit } from "../../experience/materials";
import { uniforms } from "../../experience/theme";
import { FONT } from "./canvas";
import { cinema, endCredits } from "./cinema";
import { SCREEN } from "./layout";

const WIDTH = 768;
const VIEW = Math.round((WIDTH * SCREEN.height) / SCREEN.width);
const STYLE = {
 over: { font: `600 22px ${FONT}`, color: "#b8a4f0", line: 44, spacing: "4px" },
 title: { font: `800 60px ${FONT}`, color: "#fff3da", line: 76 },
 under: { font: `italic 400 26px ${FONT}`, color: "#ffc98f", line: 42 },
 name: { font: `600 32px ${FONT}`, color: "#fff3da", line: 46 },
 end: { font: `800 96px ${FONT}`, color: "#fff3da", line: 120 },
};
const GAP = 120;
// Unos 80 segundos: sube durante 72 y el «Fin» se queda quieto en el centro hasta que se funde
export const TIMING = { length: 80, start: 1.5, hold: 6.5, fade: 1.5 };
export const CREDITS_LIGHT = 0.35;

function linesOf(block) {
 return [
  block.over && ["over", block.over.toUpperCase()],
  block.title && [block.end ? "end" : "title", block.title],
  ...(block.names ?? []).map((name) => ["name", name]),
  block.under && ["under", block.under],
 ].filter(Boolean);
}

// Primero se mide dónde cae cada línea; el «Fin» marca hasta dónde sube el rollo
function layout() {
 let y = 0, end = 0;
 const placed = [];
 for (const block of CREDITS.roll) {
  if (block.end) y += VIEW / 2;
  for (const [kind, text] of linesOf(block)) {
   const { line } = STYLE[kind];
   placed.push({ kind, text, y: y + line / 2 });
   if (kind === "end") end = y + line / 2;
   y += line;
  }
  y += GAP;
 }
 return { placed, end, height: Math.max(y, end + VIEW / 2) };
}

function paintRoll() {
 const { placed, end, height } = layout();
 const canvas = Object.assign(document.createElement("canvas"), { width: WIDTH, height });
 const ctx = canvas.getContext("2d");
 ctx.fillStyle = "#000";
 ctx.fillRect(0, 0, WIDTH, height);
 ctx.textAlign = "center";
 ctx.textBaseline = "middle";
 for (const { kind, text, y } of placed) {
  const style = STYLE[kind];
  Object.assign(ctx, { font: style.font, fillStyle: style.color, letterSpacing: style.spacing ?? "0px" });
  ctx.fillText(text, WIDTH / 2, y, WIDTH - 64);
 }
 const map = new THREE.CanvasTexture(canvas);
 Object.assign(map, { colorSpace: THREE.SRGBColorSpace, generateMipmaps: false, minFilter: THREE.LinearFilter });
 return { map, last: end - VIEW / 2, height };
}

// Las estrellas van en el shader y suben más despacio que el texto, como si estuvieran más lejos
function createRoll() {
 const { map, last, height } = paintRoll();
 const scroll = uniform(-VIEW), shown = uniform(0);
 const at = uv();
 const top = scroll.add(at.y.oneMinus().mul(VIEW));
 const words = texture(map, vec2(at.x, top.div(height).oneMinus())).rgb.mul(smoothstep(0, 0.1, at.y).mul(smoothstep(1, 0.9, at.y)));
 const sky = vec2(at.x, at.y.add(scroll.div(VIEW).mul(0.15))).mul(vec2(64, 36));
 const seed = hash(sky.floor().x.add(sky.floor().y.mul(131)));
 const spot = sky.fract().sub(vec2(hash(seed.add(1)), hash(seed.add(2))).mul(0.6).add(0.2)).length();
 const twinkle = sin(uniforms.uTime.mul(1.7).add(seed.mul(40))).mul(0.35).add(0.65);
 const stars = step(0.88, seed).mul(smoothstep(0.08, 0, spot)).mul(twinkle).mul(vec3(0.85, 0.85, 1));
 const material = unlit();
 material.colorNode = words.mul(1.25).add(stars.mul(words.r.oneMinus())).mul(shown);
 material.toneMapped = false;
 const speed = (last + VIEW) / (TIMING.length - TIMING.start - TIMING.hold);
 const show = (time) => {
  scroll.value = Math.min(-VIEW + Math.max(0, time - TIMING.start) * speed, last);
  shown.value = Math.max(0, Math.min(1, time / TIMING.fade, (TIMING.length - time) / TIMING.fade));
 };
 const dispose = () => [map, material].forEach((one) => one.dispose());
 return { material, show, dispose };
}

// El rollo solo existe mientras se proyecta: es un lienzo alto que no merece la pena tener en memoria el resto del tiempo
export function useCreditsRoll(screen, picture) {
 const roll = useRef(null);
 useEffect(() => () => roll.current?.dispose(), []);
 useFrame((_, rawDelta) => {
  if (cinema.credits === null) {
   if (!roll.current) return;
   screen.current.material = picture;
   roll.current.dispose();
   roll.current = null;
   return;
  }
  roll.current ??= createRoll();
  screen.current.material = roll.current.material;
  cinema.credits += Math.min(rawDelta, 0.1);
  roll.current.show(cinema.credits);
  if (cinema.credits >= TIMING.length) endCredits();
 });
}

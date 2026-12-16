import { useMemo } from "react";
import * as THREE from "three";
import { SOFA_TEXT } from "../../../content/guinos";
import { addWarmSource } from "../../../experience/lightSources";
import { emit } from "../../../experience/state";
import { TV, ahead } from "../layout";

// Un segundo de cada mundo cuando Woody cambia de canal
const CHANNELS = ["living", "twisted", "cosmic"].map((world) => `/images/tele/${world}.jpg`);
const STATIC = 0.14;
let tuned = null;

const smooth = (t) => {
 const k = Math.min(1, Math.max(0, t));
 return k * k * (3 - 2 * k);
};

function loadChannels() {
 tuned ??= Promise.all(CHANNELS.map((src) => new Promise((resolve) => Object.assign(new Image(), { onload: (event) => resolve(event.target), onerror: () => resolve(null), src })))).then((images) => images.filter(Boolean));
 return tuned;
}

function scanlines(ctx) {
 const { width: w, height: h } = ctx.canvas;
 ctx.fillStyle = "rgba(0, 0, 0, 0.12)";
 for (let y = 0; y < h; y += 4) ctx.fillRect(0, y, w, 1);
}

function noise(ctx) {
 const { width: w, height: h } = ctx.canvas;
 for (let y = 0; y < h; y += 3) {
  const grey = Math.floor(Math.random() * 200 + 30);
  ctx.fillStyle = `rgb(${grey}, ${grey}, ${grey})`;
  ctx.fillRect(0, y, w, 3);
 }
}

function drawTitle(ctx, t) {
 const { width: w, height: h } = ctx.canvas;
 const sky = ctx.createLinearGradient(0, 0, 0, h);
 sky.addColorStop(0, "#3aa8ff");
 sky.addColorStop(1, "#9fdcff");
 ctx.fillStyle = sky;
 ctx.fillRect(0, 0, w, h);
 const open = smooth((t - 0.5) / 1.8);
 ctx.fillStyle = "#ffffff";
 ctx.font = '800 38px "Bricolage Grotesque", system-ui, sans-serif';
 ctx.textAlign = "center";
 ctx.textBaseline = "middle";
 ctx.lineWidth = 6;
 ctx.strokeStyle = "#163a7a";
 ctx.strokeText(SOFA_TEXT.name, w / 2, h / 2, w - 30);
 ctx.fillText(SOFA_TEXT.name, w / 2, h / 2, w - 30);
 for (const side of [-1, 1]) {
  const x = w / 2 + side * (50 + open * 150);
  ctx.fillStyle = "#ffffff";
  for (const [dx, dy, r] of [[0, 0, 46], [side * 40, 14, 36], [-side * 38, 18, 34], [side * 10, -30, 32], [-side * 20, 40, 30]]) {
   ctx.beginPath();
   ctx.arc(x + dx, h / 2 + dy, r, 0, Math.PI * 2);
   ctx.fill();
  }
 }
 scanlines(ctx);
 if (t < 0.35) {
  ctx.fillStyle = "#000000";
  const line = h * smooth(t / 0.35);
  ctx.fillRect(0, 0, w, (h - line) / 2);
  ctx.fillRect(0, (h + line) / 2, w, (h - line) / 2);
 }
}

function drawChannel(ctx, image) {
 const { width: w, height: h } = ctx.canvas;
 const scale = Math.max(w / image.width, h / image.height);
 ctx.drawImage(image, (w - image.width * scale) / 2, (h - image.height * scale) / 2, image.width * scale, image.height * scale);
 scanlines(ctx);
}

// La tele del salón: se enciende con su cabecera y, si alguien coge el mando, cambia de canal con un chispazo de estática
export function useTv(base) {
 return useMemo(() => {
  const canvas = Object.assign(document.createElement("canvas"), { width: 256, height: 192 });
  const ctx = canvas.getContext("2d");
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  const material = new THREE.MeshBasicMaterial({ color: "#050505", toneMapped: false });
  const light = addWarmSource({ ...ahead(TV, TV.turn, 0.8), y: base + 0.9, color: "#8fc4ff", power: 0, reach: 4.5, flicker: 0.08 });
  const tv = { on: false, t: 0, channel: null, since: 9 };
  const paint = (on) => {
   Object.assign(material, { map: on ? texture : null, color: new THREE.Color(on ? "#ffffff" : "#050505") });
   material.needsUpdate = true;
  };
  return {
   material,
   channels: loadChannels,
   switchOn: () => {
    Object.assign(tv, { on: true, t: 0, channel: null, since: 9 });
    paint(true);
    emit("tele", { on: true });
   },
   switchOff: () => {
    tv.on = false;
    emit("tele", { on: false });
    paint(false);
    light.source.power = 0;
   },
   tune: (image) => Object.assign(tv, { channel: image, since: 0, t: Math.max(tv.t, 2.4) }),
   tick: (dt) => {
    if (!tv.on) return;
    tv.t += dt;
    tv.since += dt;
    if (tv.t < 3 || tv.since < 1.2) {
     if (tv.since < STATIC) noise(ctx);
     else if (tv.channel) drawChannel(ctx, tv.channel);
     else drawTitle(ctx, tv.t);
     texture.needsUpdate = true;
    }
    light.source.power = Math.min(1, tv.t * 3) * (1.1 + Math.sin(tv.t * 9) * 0.12);
   },
   dispose: () => {
    light();
    texture.dispose();
    material.dispose();
   },
  };
 }, [base]);
}

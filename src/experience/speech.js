import { events, game, player, ui3d, woody } from "./state";

const SAID_KEY = "woody-dicho";
const TIPS_KEY = "woody-consejos";

try {
 woody.tips = window.localStorage.getItem(TIPS_KEY) !== "off";
} catch {
}

export function setTips(on) {
 woody.tips = on;
 if (!on) hush();
 try {
  window.localStorage.setItem(TIPS_KEY, on ? "on" : "off");
 } catch {
 }
}
const queue = [];
let said = null;

function memory() {
 if (!said) {
  try {
   said = new Set(JSON.parse(window.localStorage.getItem(SAID_KEY) ?? "[]"));
  } catch {
   said = new Set();
  }
 }
 return said;
}

const lifeOf = (text) => Math.min(9, 2.2 + text.length * 0.055);

function next() {
 const line = queue.shift();
 ui3d.speech = line ? { ...line, age: 0, life: lifeOf(line.text) } : null;
 events.dispatchEvent(new CustomEvent("speech"));
}

// «at» ancla el bocadillo a otro que no sea Woody; con «hold» no se va solo: espera a la E o a un toque
export function say(lines, { once, tip = false, now = false, at = null, hold = false } = {}) {
 if (tip && !woody.tips) return false;
 if (once) {
  if (memory().has(once)) return false;
  memory().add(once);
  try {
   window.localStorage.setItem(SAID_KEY, JSON.stringify([...memory()]));
  } catch {
  }
 }
 if (now) queue.length = 0;
 queue.push(...[lines].flat().map((text) => ({ text, at, hold })));
 if (now || !ui3d.speech) next();
 return true;
}

export const speechPaused = () => player.hidden || Boolean(game.minigame);

export const hasSaid = (id) => memory().has(id);
export const isSpeaking = () => Boolean(ui3d.speech);

export function skipSpeech() {
 if (ui3d.speech && !speechPaused()) next();
}

export function hush() {
 queue.length = 0;
 if (ui3d.speech) next();
}

export function updateSpeech(dt) {
 const speech = ui3d.speech;
 if (!speech || speechPaused()) return;
 speech.age += dt;
 if (speech.age > speech.life && !speech.hold) next();
}

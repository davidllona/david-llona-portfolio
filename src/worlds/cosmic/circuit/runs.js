import { circuitRuns, isRemote } from "../../../game/scores";
import { STEP } from "./physics";

// Una carrera entera grabada a 10 Hz: posición en centímetros y giro en cuaternión, cada número en 16 bits y todo en base64 (unos 25 kB por carrera)
export const GHOST = { every: 6, values: 7, rivals: 3 };
const FRAME = STEP * GHOST.every;
// El número sube cuando cambia el relieve de la pista: las carreras grabadas antes irían por debajo del asfalto
const LOCAL_KEY = "circuito-rivales-2";
const SCALE = [100, 100, 100, 32767, 32767, 32767, 32767];

export function encodeRun(frames) {
 const packed = new Int16Array(frames.length * GHOST.values);
 frames.forEach((frame, i) => frame.forEach((value, k) => (packed[i * GHOST.values + k] = Math.round(value * SCALE[k]))));
 const bytes = new Uint8Array(packed.buffer);
 let text = "";
 for (let i = 0; i < bytes.length; i += 0x8000) text += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
 return btoa(text);
}

export function decodeRun(text) {
 const raw = atob(text), bytes = new Uint8Array(raw.length);
 for (let i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i);
 const packed = new Int16Array(bytes.buffer, 0, Math.floor(bytes.length / 2));
 const frames = new Float32Array(packed.length);
 packed.forEach((value, i) => (frames[i] = value / SCALE[i % GHOST.values]));
 return frames;
}

// La pose de un rival a los «time» segundos de carrera, entre los dos fotogramas grabados que la rodean
export function poseAt(frames, time, at, turn, next) {
 const count = frames.length / GHOST.values, spot = Math.max(0, time / FRAME), i = Math.min(count - 1, Math.floor(spot)), j = Math.min(count - 1, i + 1), k = spot - i;
 if (time > (count - 1) * FRAME + 1) return false;
 const a = i * GHOST.values, b = j * GHOST.values;
 at.set(frames[a] + (frames[b] - frames[a]) * k, frames[a + 1] + (frames[b + 1] - frames[a + 1]) * k, frames[a + 2] + (frames[b + 2] - frames[a + 2]) * k);
 turn.set(frames[a + 3], frames[a + 4], frames[a + 5], frames[a + 6]);
 next.set(frames[b + 3], frames[b + 4], frames[b + 5], frames[b + 6]);
 turn.slerp(next, k).normalize();
 return true;
}

const readLocal = () => {
 try {
  const list = JSON.parse(localStorage.getItem(LOCAL_KEY));
  return Array.isArray(list) ? list.filter((one) => typeof one?.run === "string" && Number.isInteger(one.score)) : [];
 } catch {
  return [];
 }
};

// Las tres mejores carreras de este navegador, con el nombre que se puso al guardar (o sin él)
export function keepLocal(entry) {
 const list = [...readLocal().filter((one) => one.id !== entry.id), entry].sort((a, b) => a.score - b.score).slice(0, GHOST.rivals);
 try {
  localStorage.setItem(LOCAL_KEY, JSON.stringify(list));
 } catch {}
 return list.some((one) => one.id === entry.id);
}

export function nameLocal(id, name) {
 const list = readLocal();
 const found = list.find((one) => one.id === id);
 if (!found) return;
 found.name = name;
 try {
  localStorage.setItem(LOCAL_KEY, JSON.stringify(list));
 } catch {}
}

// La carrera del alien va con el código: así siempre hay alguien contra quien correr
const alienRun = () => import("./alienRun.json").then((module) => ({ id: "alien", name: "Alien", score: module.default.score, run: module.default.run, alien: true }));

// Con el tablón compartido, los tres mejores tiempos que guardaron su carrera; si no, las de este navegador. El alien completa hasta tres
export async function loadRivals() {
 const shared = isRemote() ? await circuitRuns.load(GHOST.rivals).catch(() => null) : null;
 const own = shared ?? readLocal();
 const list = own.slice(0, GHOST.rivals);
 if (list.length < GHOST.rivals) list.push(await alienRun());
 return list.map((one) => ({ ...one, frames: decodeRun(one.run) }));
}

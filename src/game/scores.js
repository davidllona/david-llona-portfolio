import { isPreview } from "./overrides.js";

const env = import.meta.env ?? {};
const CONFIG = {
 apiKey: env.VITE_FIREBASE_API_KEY,
 authDomain: env.VITE_FIREBASE_AUTH_DOMAIN,
 projectId: env.VITE_FIREBASE_PROJECT_ID,
 storageBucket: env.VITE_FIREBASE_STORAGE_BUCKET,
 messagingSenderId: env.VITE_FIREBASE_MESSAGING_SENDER_ID,
 appId: env.VITE_FIREBASE_APP_ID,
};
const APP_CHECK_KEY = env.VITE_FIREBASE_APPCHECK_KEY;
const forcedLocal = import.meta.env.DEV && typeof window !== "undefined" && new URLSearchParams(window.location.search).get("marcador") === "local";
export const isRemote = () => Boolean(CONFIG.apiKey && CONFIG.projectId && CONFIG.appId) && !forcedLocal;

export const TOP = 10;
export const SEND_EVERY = 30;
export const NAME_PATTERN = /^[A-Za-z0-9ÁÉÍÓÚÜÑáéíóúüñ ]{3,12}$/;

const BLOCKED = ["puta", "puto", "mierda", "joder", "jodete", "cabron", "gilipolla", "polla", "zorra", "maricon", "subnormal", "imbecil", "idiota", "pendejo", "culero", "verga", "nazi", "hitler", "fuck", "shit", "bitch", "cunt", "dick", "nigger", "nigga", "faggot", "whore", "slut", "porn", "vagina", "hostia", "capullo", "follar", "mamon", "pajero", "cojon", "retrasad"];
const LEET = { 0: "o", 1: "i", 3: "e", 4: "a", 5: "s", 7: "t", 8: "b" };
const plain = (text) => text.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[013457 8]/g, (c) => LEET[c] ?? "");
export const isClean = (name) => {
 const flat = plain(name);
 if (/co[ñÑ]o/.test(name)) return false;
 return !BLOCKED.some((word) => flat.includes(word));
};

export function checkName(raw) {
 const name = String(raw ?? "").replace(/\s+/g, " ").trim();
 if (name.length < 3) return { ok: false, name, message: "El nombre necesita al menos 3 caracteres." };
 if (name.length > 12) return { ok: false, name, message: "El nombre puede tener 12 caracteres como mucho." };
 if (!NAME_PATTERN.test(name)) return { ok: false, name, message: "Solo letras, números y espacios." };
 if (!isClean(name)) return { ok: false, name, message: "Ese nombre no vale. Prueba con otro." };
 return { ok: true, name, message: "" };
}
const read = (key, fallback) => {
 try {
  return JSON.parse(window.localStorage.getItem(key)) ?? fallback;
 } catch {
  return fallback;
 }
};
const write = (key, value) => {
 try {
  window.localStorage.setItem(key, JSON.stringify(value));
 } catch {
 }
};
const PATIENCE = { read: 7000, write: 10000 };
const patient = (promise, ms) => Promise.race([promise, new Promise((_, reject) => setTimeout(() => reject(new Error(`sin respuesta en ${ms / 1000} s`)), ms))]);

let remote = null;
const loadRemote = () => (remote ??= import("./scoresRemote.js").then((module) => module.connect(CONFIG, APP_CHECK_KEY)));
const forget = () => (remote = null);

// Cada juego guarda en su colección (o en una compartida, con «game») y en sus claves del navegador; nombre, límites y reglas son los mismos.
// Con «lower», gana el número más bajo: los tiempos del circuito
const points = (score) => (score === 1 ? "1 punto" : `${score} puntos`);
export function createBoard({ id, max, min = 0, lower = false, format = points, prefix, collection = id, game = null, channel = id }) {
 const cleanScore = (score) => Math.min(max, Math.max(min, Math.round(Number(score) || 0)));
 const beats = (a, b) => (lower ? a < b : a > b);
 const KEYS = { local: `${prefix}-local`, best: `${prefix}-mejor`, sent: `${prefix}-ultimo-envio`, name: "triples-nombre" };
 const memory = { local: null };
 const tidy = (rows) =>
  (Array.isArray(rows) ? rows : [])
   .filter((row) => row && typeof row.name === "string" && NAME_PATTERN.test(row.name) && Number.isInteger(row.score) && row.score >= min && row.score <= max)
   .map((row) => ({ name: isClean(row.name) ? row.name : "***", score: row.score }))
   .sort((a, b) => (lower ? a.score - b.score : b.score - a.score))
   .slice(0, TOP);
 const localRows = () => (memory.local ??= tidy(read(KEYS.local, [])));
 function saveLocal(name, score) {
  memory.local = tidy([...localRows(), { name, score }]);
  write(KEYS.local, memory.local);
 }

 const myBest = () => {
  const best = read(KEYS.best, null);
  return best && Number.isInteger(best.score) ? best : null;
 };
 const lastName = () => {
  const name = read(KEYS.name, "");
  return typeof name === "string" && NAME_PATTERN.test(name) ? name : "";
 };
 function noteResult(score, name = null) {
  const best = myBest();
  const points = cleanScore(score);
  if (!best || beats(points, best.score) || (name && points === best.score)) write(KEYS.best, { score: points, name: name ?? best?.name ?? null });
 }


 const known = { top: null };
 const settle = (rows, mode, extra = {}) => {
  known.top = { rows, mode, ...extra };
  return known.top;
 };

 const peekTop = () => known.top ?? (isRemote() ? null : settle(localRows(), "local"));

 async function loadTop() {
  if (!isRemote()) return settle(localRows(), "local");
  try {
   const api = (await loadRemote())(collection, game, lower);
   return settle(tidy(await patient(api.top(TOP), PATIENCE.read)), "remote");
  } catch (error) {
   forget();
   console.warn("[puntuaciones] sin Firestore, se usa el navegador:", error?.code ?? error?.message ?? error);
   return settle(localRows(), "local", { failed: true });
  }
 }

 const waitToSend = () => Math.max(0, Math.ceil(SEND_EVERY - (Date.now() - read(KEYS.sent, 0)) / 1000));

 async function saveScore(rawName, rawScore) {
  const checked = checkName(rawName);
  if (!checked.ok) return { ok: false, message: checked.message };
  // Con el panel de eventos la marca se ve en la tabla, pero no se guarda en ningún sitio
  if (isPreview()) {
   const mine = { name: checked.name, score: cleanScore(rawScore) };
   return { ok: true, ...settle(tidy([...(known.top?.rows ?? []), mine]), known.top?.mode ?? "local"), ...mine };
  }
  const wait = waitToSend();
  if (wait > 0) return { ok: false, wait, message: `Espera ${wait} s para guardar otra puntuación.` };
  const name = checked.name, score = cleanScore(rawScore);
  write(KEYS.sent, Date.now());
  write(KEYS.name, name);
  noteResult(score, name);
  if (isRemote()) {
   try {
    const api = (await loadRemote())(collection, game, lower);
    await patient(api.add(name, score), PATIENCE.write);
    const rows = await patient(api.top(TOP), PATIENCE.read).then(tidy, () => tidy([...(known.top?.rows ?? []), { name, score }]));
    return { ok: true, ...settle(rows, "remote"), name, score };
   } catch (error) {
    forget();
    console.warn("[puntuaciones] no se pudo guardar en Firestore, va al navegador:", error?.code ?? error?.message ?? error);
    saveLocal(name, score);
    return { ok: true, ...settle(localRows(), "local", { failed: true }), name, score };
   }
  }
  saveLocal(name, score);
  return { ok: true, ...settle(localRows(), "local"), name, score };
 }
 return { id, max, lower, format, channel, cleanScore, known, myBest, lastName, noteResult, peekTop, loadTop, waitToSend, saveScore };
}

export const MAX_SCORE = 30;
export const triplesBoard = createBoard({ id: "triples", max: MAX_SCORE, prefix: "triples" });
// Las cuatro máquinas comparten la colección «arcade»; las claves locales de Huesos en órbita siguen siendo las de antes
export const arcadeBoard = (game, max) => createBoard({ id: game, max, prefix: game === "huesos" ? "huesos" : `arcade-${game}`, collection: "arcade", game, channel: "arcade" });
// El circuito del mundo 3 guarda el tiempo de las tres vueltas en milisegundos, en la misma colección que los recreativos.
// Antes guardaba la mejor vuelta suelta («circuito»): esos tiempos no se comparan con una carrera entera
export const lapTime = (ms) => {
 const minutes = Math.floor(ms / 60000), seconds = (ms % 60000) / 1000;
 return `${minutes}:${seconds.toFixed(2).padStart(5, "0")}`;
};
export const circuitBoard = createBoard({ id: "carrera", min: 90000, max: 900000, lower: true, format: lapTime, prefix: "circuito-carrera", collection: "arcade", game: "carrera", channel: "circuito" });
// Las carreras grabadas para correr contra ellas van en otra colección, con el mismo nombre y tiempo que en el tablón
const RUN_LIMIT = 60000;
export const circuitRuns = {
 async load(count) {
  const api = (await loadRemote())("fantasmas", null, true);
  const rows = await patient(api.top(count), PATIENCE.read);
  return rows.filter((row) => typeof row.run === "string" && NAME_PATTERN.test(row.name) && Number.isInteger(row.score) && circuitBoard.cleanScore(row.score) === row.score).map((row) => ({ ...row, id: `${row.name}-${row.score}` }));
 },
 async save(name, score, run) {
  if (!isRemote() || isPreview() || run.length > RUN_LIMIT) return false;
  const api = (await loadRemote())("fantasmas", null, true);
  await patient(api.add(name, circuitBoard.cleanScore(score), { run }), PATIENCE.write);
  return true;
 },
};
export const { cleanScore, known, myBest, lastName, noteResult, peekTop, loadTop, waitToSend, saveScore } = triplesBoard;

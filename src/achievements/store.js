import { emit } from "../experience/state";
import { isPreview } from "../game/overrides";
import { ACHIEVEMENTS, BY_ID } from "./list";

const STORAGE_KEY = "planeta-logros";
const VERSION = 1;
const empty = () => ({ version: VERSION, unlocked: {}, counts: {}, sets: {} });

function load() {
 try {
  const saved = JSON.parse(window.localStorage.getItem(STORAGE_KEY));
  if (saved?.version === VERSION) return { ...empty(), ...saved };
 } catch {
 }
 return empty();
}
let state = load();

function save() {
 try {
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
 } catch {
 }
}

// Lo que depende de la fecha no se consigue con el panel de eventos, que la cambia
const pretend = (id) => isPreview() && Boolean(BY_ID[id]?.season || BY_ID[id]?.dated);

export const isUnlocked = (id) => Boolean(state.unlocked[id]);
export const unlockedCount = () => ACHIEVEMENTS.filter((achievement) => state.unlocked[achievement.id]).length;
export const itemsOf = (id) => state.sets[id] ?? [];
export const progressOf = (id) => (isUnlocked(id) ? (BY_ID[id].goal ?? 1) : (state.sets[id]?.length ?? state.counts[id] ?? 0));

export function unlock(id) {
 if (!BY_ID[id] || state.unlocked[id] || pretend(id)) return;
 state.unlocked[id] = Date.now();
 save();
 emit("achievement", { id });
}

export function count(id) {
 if (isUnlocked(id) || pretend(id)) return;
 state.counts[id] = (state.counts[id] ?? 0) + 1;
 save();
 if (state.counts[id] >= (BY_ID[id].goal ?? 1)) unlock(id);
 else emit("achievement-progress", { id });
}

export function reach(id, value) {
 if (isUnlocked(id) || pretend(id) || value <= (state.counts[id] ?? 0)) return;
 state.counts[id] = value;
 save();
 if (value >= (BY_ID[id].goal ?? 1)) unlock(id);
 else emit("achievement-progress", { id });
}

export function collect(id, item) {
 if (isUnlocked(id) || pretend(id)) return;
 const items = (state.sets[id] ??= []);
 if (items.includes(item)) return;
 items.push(item);
 save();
 if (items.length >= (BY_ID[id].goal ?? 1)) unlock(id);
 else emit("achievement-progress", { id });
}

// Todo lo que guarda la partida; el sonido, el tema y los consejos de Woody son ajustes y se quedan
const PROGRESS_KEYS = [STORAGE_KEY, "luna-reloj", "lab-energia", "woody-dicho", "woody-sale-primero", "brillo-planetas", "triples-local", "triples-mejor", "sofa-veces"];

export function startOver() {
 try {
  PROGRESS_KEYS.forEach((key) => window.localStorage.removeItem(key));
 } catch {
 }
 window.location.reload();
}

import { STOP_ORDER } from "../content/twisted";
import { emit } from "../experience/state";
import { readSaved, writeSaved } from "./saved";

const STORAGE_KEY = "luna-reloj";
const VERSION = 1;
export const GEARS = STOP_ORDER;
const empty = () => ({ version: VERSION, gears: [], running: false, guided: false, lantern: false });

function load() {
 const saved = readSaved(STORAGE_KEY);
 if (saved?.version === VERSION && Array.isArray(saved.gears)) return { ...empty(), ...saved, gears: saved.gears.filter((id) => GEARS.includes(id)) };
 return empty();
}
let state = typeof window === "undefined" ? empty() : load();

const save = () => writeSaved(STORAGE_KEY, state);

export const quest = {
 total: GEARS.length,
 has: (id) => state.gears.includes(id),
 count: () => state.gears.length,
 complete: () => state.gears.length >= GEARS.length,
 running: () => state.running,
 missing: () => GEARS.filter((id) => !state.gears.includes(id)),
 collect(id) {
  if (!GEARS.includes(id) || state.gears.includes(id)) return false;
  state.gears.push(id);
  save();
  emit("quest", { type: "gear", id, count: state.gears.length });
  return true;
 },
 start() {
  if (state.running || !quest.complete()) return false;
  state.running = true;
  save();
  emit("quest", { type: "start" });
  return true;
 },
 flag: (name) => Boolean(state[name]),
 setFlag(name, value = true) {
  if (state[name] === value) return;
  state[name] = value;
  save();
 },
 reset() {
  state = empty();
  save();
  emit("quest", { type: "reset" });
 },
};

// Mientras se mira por el catalejo no cae nada por delante del cielo
export const stargazing = { on: false };

import { emit, voyage } from "../experience/state";
import { WORLD_NAMES, loadWorld, setWorld, world } from "./index";

const LEAVE = 2300;
const wait = (ms) => new Promise((resolve) => window.setTimeout(resolve, ms));

export async function travelTo(id, towards = null) {
 if (voyage.phase !== "idle" || id === world.id || !WORLD_NAMES[id]) return false;
 Object.assign(voyage, { phase: "leaving", to: id, towards });
 emit("voyage", { phase: "leaving", to: id, ...WORLD_NAMES[id] });
 try {
  const [found] = await Promise.all([loadWorld(id), wait(LEAVE)]);
  if (!found) throw new Error(`No existe el mundo «${id}»`);
 } catch (error) {
  console.error("No se pudo viajar", error);
  Object.assign(voyage, { phase: "idle", to: null, towards: null });
  emit("voyage", { phase: "failed", to: id });
  return false;
 }
 voyage.phase = "loading";
 setWorld(id);
 return true;
}

export const requestVoyage = (to) => emit("voyage-request", { to });

export function voyageReady() {
 if (voyage.phase !== "loading") return;
 voyage.phase = "arriving";
 emit("voyage", { phase: "arrived", to: voyage.to, ...WORLD_NAMES[voyage.to] });
}

export function voyageDone() {
 Object.assign(voyage, { phase: "idle", to: null, towards: null });
 emit("voyage", { phase: "landed", to: world.id });
}

if (import.meta.env.DEV) window.__world.travelTo = travelTo;

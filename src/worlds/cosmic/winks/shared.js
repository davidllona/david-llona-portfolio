import { emit, rig } from "../../../experience/state";

const KEYS = ["focus", "distance", "tilt", "yaw", "lift", "bend", "space"];
const BACK = 10.41, HIGH = 8.43;

export const wait = (seconds) => new Promise((resolve) => window.setTimeout(resolve, seconds * 1000));

export function fade(to, seconds = 0.6) {
 emit("velo", { to, seconds });
 return wait(seconds);
}

// Coloca la cámara del rig en «from» mirando a «to»; devuelve con qué dejarla como estaba
export function shot(from, to) {
 const saved = Object.fromEntries(KEYS.map((key) => [key, rig[key]]));
 aim(from, to);
 return () => {
  if (rig.focus?.wink) Object.assign(rig, saved);
 };
}

export function aim(from, to) {
 const across = Math.hypot(from.x - to.x, from.z - to.z);
 const distance = across / (BACK * rig.zoom);
 const focus = rig.focus?.wink ? Object.assign(rig.focus, to) : { ...to, wink: true };
 Object.assign(rig, { focus, distance, tilt: 0, yaw: Math.atan2(from.x - to.x, from.z - to.z), lift: (from.y - to.y) / (HIGH * distance * rig.zoom) });
}

// Igual que «aim», pero la cámara salta sin recorrer el camino
export function cut(from, to) {
 aim(from, to);
 rig.cut = true;
}

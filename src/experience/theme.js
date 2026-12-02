import * as THREE from "three";
import { uniform } from "three/tsl";
import { startGust } from "./environment/wind";
import { rig } from "./state";

export const THEMES = {
 day: {
  hemiSky: "#fff0d9",
  hemiGround: "#b0607a",
  hemiPower: 1.15,
  sun: "#ffe6c7",
  sunPower: 2.4,
  fog: "#f4b98a",
  fogDensity: 0.0075,
  background: "#f4b98a",
  skyTop: "#7fb6e8",
  skyHorizon: "#f4b98a",
  waterShallow: "#5fe6d2",
  waterDeep: "#1c9bb8",
  glow: 0,
  bloom: 0.5,
  shadow: 1,
 },
 dusk: {
  hemiSky: "#ffb48c",
  hemiGround: "#7a3f7c",
  hemiPower: 1.2,
  sun: "#ff9a52",
  sunPower: 2.2,
  fog: "#e8845e",
  fogDensity: 0.0085,
  background: "#e8845e",
  skyTop: "#5a3f96",
  skyHorizon: "#ff9a5e",
  waterShallow: "#7ab8d8",
  waterDeep: "#3a4f9e",
  glow: 0.45,
  bloom: 0.65,
  shadow: 0.9,
 },
 night: {
  hemiSky: "#6672ff",
  hemiGround: "#4a2ab8",
  hemiPower: 1.9,
  sun: "#8f9bff",
  sunPower: 0.9,
  fog: "#1c1672",
  fogDensity: 0.0075,
  background: "#141056",
  skyTop: "#05041a",
  skyHorizon: "#141056",
  waterShallow: "#5a72ff",
  waterDeep: "#1a2090",
  glow: 1,
  bloom: 0.8,
  shadow: 0.8,
 },
};
const SPACE = new THREE.Color("#05041a");
const ORDER = ["day", "dusk", "night"];

const COLOR_KEYS = ["hemiSky", "hemiGround", "sun", "fog", "background", "skyTop", "skyHorizon", "waterShallow", "waterDeep"];
const NUMBER_KEYS = ["hemiPower", "sunPower", "glow", "fogDensity", "bloom", "shadow"];
const parse = (themes) =>
 Object.fromEntries(
  Object.entries(themes).map(([name, values]) => [
   name,
   Object.fromEntries(Object.entries(values).map(([key, value]) => [key, COLOR_KEYS.includes(key) ? new THREE.Color(value) : value])),
  ]),
 );
let parsed = parse(THEMES);

export const current = Object.fromEntries([
 ...COLOR_KEYS.map((key) => [key, parsed.day[key].clone()]),
 ...NUMBER_KEYS.map((key) => [key, parsed.day[key]]),
]);

const SUN_DAY = new THREE.Vector3(-0.42, 0.78, 0.46).normalize();
const SUN_DUSK = new THREE.Vector3(-0.8, 0.33, 0.36).normalize();
const SUN_DAWN = new THREE.Vector3(0.8, 0.36, 0.3).normalize();
const SUN_NIGHT_DEFAULT = new THREE.Vector3(0.38, 0.7, -0.6).normalize();
const SUN_NIGHT = SUN_NIGHT_DEFAULT.clone();
const low = new THREE.Vector3();
const SUN_WELCOME = new THREE.Vector3(-0.46, 0.72, -0.52).normalize();
const MOON_WELCOME = new THREE.Color("#dbe8ff");
export const sunDirection = SUN_DAY.clone();

export const uniforms = {
 uTime: uniform(0),
 uWaterShallow: uniform(current.waterShallow),
 uWaterDeep: uniform(current.waterDeep),
 uSkyTop: uniform(current.skyTop),
 uSkyHorizon: uniform(current.skyHorizon),
 uSunDirection: uniform(sunDirection),
 uSunColor: uniform(current.sun),
 uNight: uniform(0),
 uGlow: uniform(0),
 uSpace: uniform(0),
};

export function setPalette(themes) {
 parsed = parse({ day: { ...THEMES.day, ...themes?.day }, dusk: { ...THEMES.dusk, ...themes?.dusk }, night: { ...THEMES.night, ...themes?.night } });
 const from = themes?.night?.sunFrom;
 if (from) SUN_NIGHT.set(...from).normalize();
 else SUN_NIGHT.copy(SUN_NIGHT_DEFAULT);
}

let unlit = null;
export const darkness = { level: 0 };
export function setUnlitPalette(values) {
 unlit = values ? parse({ unlit: { ...THEMES.day, ...values } }).unlit : null;
 darkness.level = 0;
}

export { startGust };

const asked = typeof window === "undefined" ? null : new URLSearchParams(window.location.search);
const fixedHour = (() => {
 const found = /^(\d{1,2})(?::(\d{2}))?$/.exec(asked?.get("hora") ?? "");
 return found && Number(found[1]) < 24 ? Number(found[1]) + Number(found[2] ?? 0) / 60 : null;
})();
const fixedMonth = Number(asked?.get("mes")) >= 1 && Number(asked?.get("mes")) <= 12 ? Number(asked.get("mes")) : null;
export function clock() {
 const now = new Date();
 return { hour: fixedHour ?? now.getHours() + now.getMinutes() / 60 + now.getSeconds() / 3600, month: fixedMonth ?? now.getMonth() + 1 + now.getDate() / 31 };
}
export function bands(month) {
 const season = Math.cos(((month - 6.7) / 12) * Math.PI * 2);
 return { dawn: 7 - season, day: 8 - season, dusk: 17.5 + season * 1.25, night: 20.5 + season * 1.25 };
}
const TURN = 0.75;
const ramp = (x) => Math.min(1, Math.max(0, x));
export function skyAt(hour, month) {
 const b = bands(month);
 if (hour >= b.dawn && hour < b.day) {
  const k = (hour - b.dawn) / (b.day - b.dawn);
  return { at: 2 - 2 * k, dawn: 1, name: "dawn" };
 }
 if (hour >= b.day && hour < b.dusk) return { at: 0, dawn: 0, name: "day" };
 if (hour >= b.dusk && hour < b.night) return { at: ramp((hour - b.dusk) / TURN) + ramp((hour - (b.night - TURN)) / TURN), dawn: 0, name: "dusk" };
 return { at: 2, dawn: 0, name: "night" };
}

const start = typeof window === "undefined" ? { at: 0, dawn: 0, name: "day" } : skyAt(clock().hour, clock().month);
const shown = (sky) => (sky.name === "dawn" ? "dusk" : sky.name);
export const theme = { name: shown(start), manual: null, lock: null, at: start.at, mix: ramp(start.at - 1), dusk: 1 - Math.abs(start.at - 1), dawn: start.dawn, band: start.name };
const announce = () => {
 if (typeof document !== "undefined") document.documentElement.dataset.momento = theme.name;
};
announce();
if (import.meta.env?.DEV && typeof window !== "undefined") Object.assign((window.__world ??= {}), { theme, sky: { skyAt, bands, current } });

export function setTheme(name) {
 if (theme.lock) return;
 theme.manual = theme.name = name;
 announce();
}
export function restoreTheme(previous) {
 if (theme.lock) return;
 theme.manual = previous;
 if (previous) theme.name = previous;
 announce();
}
export function nextTheme() {
 if (theme.lock) return theme.name;
 setTheme(ORDER[(ORDER.indexOf(theme.name) + 1) % ORDER.length]);
 return theme.name;
}
export function lockTheme(name) {
 theme.lock = name ?? null;
 let at = ORDER.indexOf(theme.lock ?? theme.manual);
 if (at < 0) {
  const sky = skyAt(clock().hour, clock().month);
  at = sky.at;
  theme.name = shown(sky);
 } else theme.name = ORDER[at];
 theme.at = at;
 announce();
}

const glowing = new Set();
const GLOW_LIMIT = { day: 0.9, night: 1.3 };
export function registerGlow(material, day, night, property = "emissiveIntensity", { by = "glow" } = {}) {
 if (property === "emissiveIntensity") {
  day = Math.min(day, GLOW_LIMIT.day);
  night = Math.min(night, GLOW_LIMIT.night);
 }
 const entry = { material, day, night, property, by };
 glowing.add(entry);
 material[property] = day + (night - day) * (by === "night" ? uniforms.uNight.value : current.glow);
 return () => glowing.delete(entry);
}

export function updateTheme(delta, elapsed) {
 let target = ORDER.indexOf(theme.lock ?? theme.manual), dawn = 0;
 if (target < 0) {
  const { hour, month } = clock();
  const sky = skyAt(hour, month);
  target = sky.at;
  dawn = sky.dawn;
  theme.band = sky.name;
  if (shown(sky) !== theme.name) {
   theme.name = shown(sky);
   announce();
  }
 }
 theme.at += (target - theme.at) * Math.min(1, delta * 2.2);
 if (Math.abs(target - theme.at) < 0.001) theme.at = target;
 theme.dawn += (dawn - theme.dawn) * Math.min(1, delta * 2.2);
 const at = theme.at + (2 - theme.at) * rig.intro * rig.intro * (3 - 2 * rig.intro);
 const t = ramp(at - 1);
 const evening = 1 - Math.abs(at - 1);
 theme.mix = t;
 theme.dusk = evening;
 const from = at <= 1 ? parsed.day : parsed.dusk, to = at <= 1 ? parsed.dusk : parsed.night, k = at <= 1 ? at : at - 1;
 const soft = evening * theme.dawn * 0.35;
 for (const key of COLOR_KEYS) current[key].copy(from[key]).lerp(to[key], k).lerp(parsed.day[key], soft);
 for (const key of NUMBER_KEYS) {
  current[key] = from[key] + (to[key] - from[key]) * k;
  current[key] += (parsed.day[key] - current[key]) * soft;
 }

 if (unlit && darkness.level > 0) {
  for (const key of COLOR_KEYS) current[key].lerp(unlit[key], darkness.level);
  for (const key of NUMBER_KEYS) current[key] += (unlit[key] - current[key]) * darkness.level;
 }

 const space = Math.max(rig.space, rig.intro);
 current.background.lerp(SPACE, space);
 current.fog.lerp(SPACE, space);
 current.skyTop.lerp(SPACE, space);
 current.skyHorizon.lerp(SPACE, Math.max(space * 0.85, rig.space));
 current.fogDensity *= 1 - space * 0.8;
 current.fogDensity *= (1 - rig.space) ** 2;
 low.copy(SUN_DUSK).lerp(SUN_DAWN, theme.dawn);
 if (at <= 1) sunDirection.copy(SUN_DAY).lerp(low, at);
 else sunDirection.copy(low).lerp(SUN_NIGHT, at - 1);
 sunDirection.lerp(SUN_WELCOME, rig.intro).normalize();
 current.hemiPower *= 1 - rig.intro * 0.5;
 current.sunPower *= 1 + rig.intro * 2.1;
 current.sun.lerp(MOON_WELCOME, rig.intro * 0.85);
 uniforms.uNight.value = t;

 uniforms.uTime.value = elapsed;
 uniforms.uGlow.value = current.glow;
 uniforms.uSpace.value = space;
 for (const { material, day, night, property, by } of glowing) material[property] = day + (night - day) * (by === "night" ? t : current.glow);
}


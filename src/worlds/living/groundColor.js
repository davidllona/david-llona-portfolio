import * as THREE from "three";
import { contactShade, grassAmount, groundHeight, noise2, surface } from "./layout";

const PALETTE = {
 grass: ["#7cc65c", "#70bd57", "#88cc62"],
 meadow: ["#93d266", "#9ed86c", "#89cb60"],
 shade: ["#5a9f4d", "#52964a", "#63a851"],
 moss: ["#62a955", "#6db058", "#589f52"],
 bank: ["#b3a47c", "#a59670", "#bfb189"],
 wetsand: ["#d3bd88", "#c9b27d"],
 sand: ["#f3e2ad", "#ecd79b", "#f7e9bb"],
 path: ["#e3ca98", "#dcc08b"],
 pathEdge: ["#c3c184", "#b9bb7c"],
 stone: ["#a9a6b3", "#9b98a6"],
 plaza: ["#cdbfa6", "#c2b49a", "#d6c9b1"],
 bed: ["#4f9f9c", "#3f8f90", "#2f7f86"],
};
const STRATA = ["#7a8492", "#929dab", "#a7b1be", "#858f9d", "#9ca6b3"];

const palette = Object.fromEntries(Object.entries(PALETTE).map(([key, list]) => [key, list.map((c) => new THREE.Color(c))]));
const strata = STRATA.map((c) => new THREE.Color(c));
const LAWN = {
 grass: ["#62ae50", "#79c35a", "#93d468"],
 meadow: ["#7cc259", "#93d266", "#aede72"],
 shade: ["#4b8d46", "#5a9f4d", "#6cb055"],
 moss: ["#4f964c", "#62a955", "#77b95c"],
};
const lawn = Object.fromEntries(Object.entries(LAWN).map(([key, list]) => [key, list.map((c) => new THREE.Color(c))]));

// Lo usa la estación antes de que se pinte el suelo; la hierba toma su color de ahí
export const tintLawn = (hue, saturation, lightness) => Object.values(lawn).flat().forEach((tone) => tone.offsetHSL(hue, saturation, lightness));

const OCCLUSION = new THREE.Color("#5d6f96");
export function groundColor(target, x, z, options) {
 paint(target, x, z, options);
 const shade = contactShade(x, z);
 return shade > 0.01 ? target.lerp(scratch.copy(target).multiply(OCCLUSION), shade * 0.62) : target;
}
const scratch = new THREE.Color();
function paint(target, x, z, { at = [x, z], odd = false, kind = surface(x, z), height } = {}) {
 if (kind === "rock") {
  const band = Math.floor((height ?? groundHeight(x, z)) * 1.5 + noise2(at[0] * 0.5, at[1] * 0.5) * 1.6);
  return target.copy(strata[((band % strata.length) + strata.length) % strata.length]);
 }
 const greens = lawn[kind];
 if (greens) {
  const blotch = noise2(x * 0.07 + 1.3, z * 0.07 - 4.1) * 0.62 + noise2(x * 0.29 + 7, z * 0.29) * 0.38;
  const t = Math.min(1, Math.max(0, (blotch - 0.22) / 0.56)) * 2;
  if (t < 1) target.copy(greens[0]).lerp(greens[1], t);
  else target.copy(greens[1]).lerp(greens[2], t - 1);
  return target.multiplyScalar(1 - grassAmount(x, z, kind) * 0.22);
 }
 const tones = palette[kind];
 const patch = noise2(at[0] * 0.11, at[1] * 0.11) * 0.65 + noise2(at[0] * 0.4 + 7, at[1] * 0.4) * 0.35;
 let tone = Math.min(tones.length - 1, Math.floor(patch * tones.length));
 if (odd) tone = (tone + 1) % tones.length;
 return target.copy(tones[tone]).multiplyScalar(1 - grassAmount(x, z, kind) * 0.2);
}

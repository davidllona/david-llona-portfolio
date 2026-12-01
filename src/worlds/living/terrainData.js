import * as THREE from "three";
import { groundColor } from "./groundColor";
import { grassAmount, grassDensity, groundHeight, inShade, pathEdge, surface } from "./layout";

export const SPAN = 128;
const SIZE = 256;

function startBake() {
 const data = new Uint16Array(SIZE * SIZE * 4);
 const color = new Uint8Array(SIZE * SIZE * 4);
 const tone = new THREE.Color();
 const half = THREE.DataUtils.toHalfFloat;
 let row = 0;
 const advance = (budget = Infinity) => {
  const started = performance.now();
  for (; row < SIZE && performance.now() - started < budget; row++) {
   for (let column = 0; column < SIZE; column++) {
    const x = ((column + 0.5) / SIZE - 0.5) * SPAN;
    const z = ((row + 0.5) / SIZE - 0.5) * SPAN;
    const i = (row * SIZE + column) * 4;
    const kind = surface(x, z);
    const height = groundHeight(x, z);
    data[i] = half(grassAmount(x, z, kind));
    data[i + 1] = half(kind === "shade" || inShade(x, z) ? 1 : 0);
    data[i + 2] = half(grassDensity(x, z, kind));
    data[i + 3] = half(height);
    const base = kind === "path" || kind === "pathEdge" ? surface(x, z, false) : kind;
    groundColor(tone, x, z, { kind: base, height }).convertLinearToSRGB();
    color.set([tone.r * 255, tone.g * 255, tone.b * 255, Math.min(255, Math.max(0, (pathEdge(x, z, base) / 4 + 0.5) * 255))], i);
   }
  }
  return row >= SIZE;
 };
 const finish = () => {
  advance();
  const dataTexture = new THREE.DataTexture(data, SIZE, SIZE, THREE.RGBAFormat, THREE.HalfFloatType);
  const colorTexture = new THREE.DataTexture(color, SIZE, SIZE, THREE.RGBAFormat);
  colorTexture.colorSpace = THREE.SRGBColorSpace;
  for (const texture of [dataTexture, colorTexture]) {
   texture.magFilter = texture.minFilter = THREE.LinearFilter;
   texture.needsUpdate = true;
  }
  return { data: dataTexture, color: colorTexture };
 };
 return { advance, finish };
}

export function sampleTerrain(x, z) {
 const { data } = terrainTextures();
 const read = THREE.DataUtils.fromHalfFloat;
 const u = (x / SPAN + 0.5) * SIZE - 0.5, v = (z / SPAN + 0.5) * SIZE - 0.5;
 const u0 = Math.floor(u), v0 = Math.floor(v), fu = u - u0, fv = v - v0;
 const at = (column, row, channel) => read(data.image.data[(Math.min(SIZE - 1, Math.max(0, row)) * SIZE + Math.min(SIZE - 1, Math.max(0, column))) * 4 + channel]);
 const mixed = (channel) => (at(u0, v0, channel) * (1 - fu) + at(u0 + 1, v0, channel) * fu) * (1 - fv) + (at(u0, v0 + 1, channel) * (1 - fu) + at(u0 + 1, v0 + 1, channel) * fu) * fv;
 return { amount: mixed(0), shade: mixed(1), density: mixed(2), height: mixed(3) };
}

let baked = null;
let baking = null;
export const terrainTextures = () => (baked ??= (baking ??= startBake()).finish());

export async function prepareTerrain(breathe, budget = 10) {
 baking ??= startBake();
 while (!baked && !baking.advance(budget)) await breathe();
 return terrainTextures();
}

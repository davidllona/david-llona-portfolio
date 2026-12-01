import * as THREE from "three";
import { Fn, float, length, positionGeometry, positionLocal, smoothstep, texture, uniform, vec3 } from "three/tsl";
import { noiseTexture } from "./noise";
import { trailPush } from "./trail";

export const WIND = {
 angle: Math.PI * 0.62,
 strength: 0.5,
 timeFrequency: 0.1,
 positionFrequency: 0.5,
 gustSpeed: 15,
 gustLength: 11,
 flex: { grass: 1, flower: 0.75, fern: 0.4, reed: 0.5, bush: 0.12, tree: 0.05, vine: 0.3 },
};

export const windDirection = uniform(new THREE.Vector2(Math.sin(WIND.angle), Math.cos(WIND.angle)));
export const windStrength = uniform(WIND.strength);
export const windTime = uniform(0);
export const windGust = uniform(new THREE.Vector4(0, 0, 1e4, 0));
export const windBlast = uniform(new THREE.Vector4(0, 0, 1, 0));
export const windBlastInner = uniform(0);
export function setBlast(x, z, inner, radius, strength) {
 windBlast.value.set(x, z, Math.max(radius, inner + 0.1), strength);
 windBlastInner.value = inner;
}

const gust = { active: false, travelled: 0 };

export function startGust(x, z, strength = 1) {
 gust.active = true;
 gust.travelled = 0;
 windGust.value.set(x, z, 0, strength);
}

export function setWind({ angle, strength }) {
 if (angle !== undefined) windDirection.value.set(Math.sin(angle), Math.cos(angle));
 if (strength !== undefined) WIND.strength = strength;
}

export function updateWind(delta) {
 const boost = gust.active ? windGust.value.w * Math.max(0, 1 - gust.travelled / 110) * 0.5 : 0;
 windStrength.value += (WIND.strength + boost - windStrength.value) * Math.min(1, delta * 1.5);
 windTime.value += delta * WIND.timeFrequency * (0.4 + windStrength.value);
 if (gust.active) {
  gust.travelled += delta * WIND.gustSpeed;
  windGust.value.z = gust.travelled;
  if (gust.travelled > 130) {
   gust.active = false;
   windGust.value.set(0, 0, 1e4, 0);
  }
 }
}

export function gustAt(x, z) {
 if (!gust.active) return 0;
 const fromFront = Math.hypot(x - windGust.value.x, z - windGust.value.y) - gust.travelled;
 return windGust.value.w * Math.max(0, 1 - Math.abs(fromFront) / WIND.gustLength) * Math.max(0, 1 - gust.travelled / 110);
}

export const windOffset = Fn(([position]) => {
 const scaled = position.mul(WIND.positionFrequency);
 const fine = texture(noiseTexture, scaled.mul(0.2).add(windDirection.mul(windTime))).r.sub(0.5);
 const broad = texture(noiseTexture, scaled.mul(0.1).add(windDirection.mul(windTime.mul(0.2)))).r.sub(0.5);
 const patches = texture(noiseTexture, position.mul(0.021).sub(windDirection.mul(windTime.mul(1.6)))).g;
 const squall = smoothstep(0.5, 0.82, patches);
 const sway = fine.add(broad).mul(float(1).add(squall.mul(1.4)));
 const lean = squall.mul(0.55).add(0.12);
 const field = windDirection.mul(sway.add(lean)).mul(windStrength);

 const fromOrigin = position.sub(windGust.xy);
 const distance = length(fromOrigin);
 const front = smoothstep(WIND.gustLength, 0, distance.sub(windGust.z).abs()).mul(windGust.w).mul(smoothstep(110, 40, windGust.z));
 const outward = fromOrigin.div(distance.max(0.001));
 const fromEngine = position.sub(windBlast.xy);
 const reach = length(fromEngine);
 const thrust = smoothstep(windBlast.z, windBlastInner, reach).mul(windBlast.w);
 const away = fromEngine.div(reach.max(0.001));
 return field
  .add(outward.mul(front).mul(1.6))
  .add(windDirection.mul(front).mul(sway).mul(2))
  .add(away.mul(thrust).mul(sway.mul(0.7).add(1)));
});

export function withWind(material, { flex = 0.5, power = 2, cap = 1, trail = 0 } = {}) {
 const ground = positionLocal.xz;
 const height = positionGeometry.y.max(0);
 const weight = height.div(cap).min(1).pow(power).mul(cap);
 let offset = windOffset(ground).mul(flex).mul(weight);
 if (trail) offset = offset.add(trailPush(ground).xy.mul(trail).mul(height.min(cap)));
 const reach = height.min(cap).mul(0.9);
 offset = offset.mul(reach.div(length(offset).max(reach).max(0.0001)));
 material.positionNode = positionLocal.add(vec3(offset.x, 0, offset.y));
 return material;
}

export const windDebug = { WIND, windStrength, windTime, windGust, windBlast, gust };

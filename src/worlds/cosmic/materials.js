import * as THREE from "three";
import { attribute, diffuseColor, float, hash, instanceIndex, mix, normalView, positionGeometry, positionLocal, positionView, sin, smoothstep, step, texture, uniform, vec2, vec3 } from "three/tsl";
import { noiseTexture } from "../../experience/environment/noise";
import { withSeeThrough } from "../../experience/environment/seeThrough";
import { withWind } from "../../experience/environment/wind";
import { FLORA, uVigor } from "./flora";
import { lambert, unlit } from "../../experience/materials";
import { uniforms } from "../../experience/theme";

const LIT = () => attribute("lit", "float");
// 1 mientras el planeta está de noche, 0 cuando ha amanecido; lo mueve el laboratorio
export const night = uniform(1);

export const solid = (options) => withSeeThrough(lambert(options));

export function powered(power, { gain = 1.75, dim = 0.16 } = {}) {
 const material = withSeeThrough(lambert({ vertexColors: false }));
 const tint = attribute("color", "vec3"), lit = LIT();
 material.colorNode = tint.mul(mix(float(1), mix(float(dim), float(1), power), lit));
 material.emissiveNode = tint.mul(lit).mul(power).mul(gain);
 return material;
}

export function growing({ gain = 1.3, beat = false, sway = 0, cut = false, sprout = false, side = THREE.FrontSide } = {}) {
 let material = lambert({ side });
 const lit = LIT();
 const pulse = beat ? sin(uniforms.uTime.mul(hash(instanceIndex).mul(1.1).add(1.7)).add(hash(instanceIndex.add(7)).mul(6.28))).mul(0.5).add(0.5) : float(1);
 material.emissiveNode = diffuseColor.rgb.mul(lit).mul(beat ? pulse.mul(0.9).add(0.5) : float(1)).mul(gain).mul(uVigor);
 if (beat) material.positionNode = positionLocal.add(positionGeometry.sub(vec3(0, 0.78, 0)).mul(lit).mul(pulse.mul(0.22)));
 if (sway) material = withWind(material, { flex: sway, power: 1.8, cap: 3 });
 // En primavera los brotes asoman, crecen y vuelven a empezar, cada uno a su ritmo
 if (sprout && FLORA.sprouting) {
  const k = uniforms.uTime.mul(hash(instanceIndex).mul(0.03).add(0.045)).add(hash(instanceIndex.add(3))).fract();
  const grown = smoothstep(0, 0.45, k).mul(smoothstep(1, 0.9, k));
  material.positionNode = (material.positionNode ?? positionLocal).sub(vec3(0, positionGeometry.y.mul(0.72).mul(grown.oneMinus()), 0));
 }
 return cut ? withSeeThrough(material, cut === true ? undefined : cut) : material;
}

export function floating() {
 const material = withSeeThrough(lambert());
 const seed = hash(instanceIndex);
 material.positionNode = positionLocal.add(vec3(0, sin(uniforms.uTime.mul(seed.mul(0.4).add(0.45)).add(seed.mul(40))).mul(0.3), 0));
 material.emissiveNode = diffuseColor.rgb.mul(LIT()).mul(1.5);
 return material;
}

// Con «clear», el cristal que queda a menos de esos metros de la cámara no se ve: desde dentro solo ensuciaría la vista
export function glassy(tint = "#9ff5ee", { body = 0.1, rim = 0.62, clear = 0 } = {}) {
 const material = unlit({ transparent: true, depthWrite: false, side: THREE.DoubleSide });
 const edge = normalView.normalize().z.abs().oneMinus();
 const colour = new THREE.Color(tint);
 material.colorNode = mix(vec3(colour.r, colour.g, colour.b), vec3(1, 1, 1), edge.pow(2));
 const opacity = edge.pow(1.6).mul(rim).add(body);
 material.opacityNode = clear ? opacity.mul(smoothstep(clear * 0.8, clear * 1.6, positionView.length())) : opacity;
 return material;
}

// El tubo se llena desde la máquina hasta el núcleo a medida que «reach» va de 0 a 1
export function flowing(power, reach, length) {
 const material = withSeeThrough(lambert({ vertexColors: false }));
 const along = attribute("along", "float");
 const band = sin(along.mul(2.6).sub(uniforms.uTime.mul(5))).mul(0.5).add(0.5);
 const filled = step(along, reach.mul(length + 0.8));
 material.colorNode = mix(vec3(0.11, 0.09, 0.24), vec3(0.2, 0.75, 0.72), power.mul(filled));
 material.emissiveNode = vec3(0.32, 1.0, 0.92).mul(band.pow(2).mul(1.5).add(0.25)).mul(power).mul(filled);
 return material;
}

// Los frascos de Dosia: cada uno se llena de abajo arriba, uno detrás de otro
export function filling(power) {
 const material = withSeeThrough(lambert({ vertexColors: false }));
 const level = power.sub(attribute("order", "float").mul(0.6)).div(0.4).clamp(0, 1);
 const full = step(attribute("rise", "float"), level);
 material.colorNode = mix(vec3(0.1, 0.14, 0.22), vec3(0.4, 1.0, 0.85), full);
 material.emissiveNode = vec3(0.35, 1.0, 0.8).mul(full).mul(1.7);
 return material;
}

export function liquid() {
 const material = unlit();
 const at = positionLocal.xz, { uTime } = uniforms;
 const drift = vec2(uTime.mul(0.014), uTime.mul(-0.01));
 const cells = texture(noiseTexture, at.mul(0.11).add(drift)).r.mul(0.6).add(texture(noiseTexture, at.mul(0.27).sub(drift.mul(1.8))).g.mul(0.4));
 material.colorNode = mix(vec3(0.1, 0.78, 0.74), vec3(0.62, 1.28, 1.02), cells.smoothstep(0.42, 0.7));
 return material;
}

export function beam(power, strength = 1) {
 const material = unlit({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false });
 const run = sin(positionLocal.y.mul(26).sub(uniforms.uTime.mul(9))).mul(0.5).add(0.5);
 material.colorNode = vec3(0.86, 1.25, 0.36).mul(run.mul(0.6).add(0.7)).mul(strength);
 material.opacityNode = power.mul(strength);
 return material;
}

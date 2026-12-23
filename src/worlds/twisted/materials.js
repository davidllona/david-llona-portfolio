import * as THREE from "three";
import { diffuseColor, materialEmissive, materialOpacity, mix, normalView, positionWorld, smoothstep, texture, uniform, vec3 } from "three/tsl";
import { MeshBasicNodeMaterial } from "three/webgpu";
import { noiseTexture } from "../../experience/environment/noise";
import { withSeeThrough } from "../../experience/environment/seeThrough";
import { lambert } from "../../experience/materials";
import { createGlowTexture } from "../../experience/textures";
import { registerGlow } from "../../experience/theme";

export const solid = (options, gap) => withSeeThrough(lambert(options), gap);

// En invierno la escarcha trepa por los cristales a manchas; el resto del año vale 0 y se ven como siempre
export const uFrost = uniform(0);
export function frosted(light) {
 const at = positionWorld.xy.add(positionWorld.zy);
 const flakes = texture(noiseTexture, at.mul(0.42)).r.mul(0.65).add(texture(noiseTexture, at.mul(1.3)).g.mul(0.35));
 const ice = smoothstep(0.42, 0.58, flakes).mul(uFrost);
 return mix(light, vec3(0.62, 0.78, 0.95).mul(light.dot(vec3(0.34)).add(0.12)), ice.mul(0.85));
}

// «power» es un nodo que apaga y enciende cada copia por su cuenta
export function glass(color, power = null) {
 const material = lambert({ color: "#000000", emissive: color, vertexColors: false, flatShading: false });
 material.emissiveNode = power ? frosted(materialEmissive).mul(power) : frosted(materialEmissive);
 const stop = registerGlow(material, 0.9, 1.3);
 return { material, dispose: () => (stop(), material.dispose()) };
}

export function pool(color = "#ffa24a", strength = 0.5, power = null) {
 const map = createGlowTexture();
 const material = new MeshBasicNodeMaterial({ map, color, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, fog: false });
 if (power) material.opacityNode = materialOpacity.mul(power);
 const stop = registerGlow(material, 0, strength, "opacity");
 return { material, dispose: () => (stop(), map.dispose(), material.dispose()) };
}

export function moonlit(material, fill, edge) {
 const n = normalView.normalize();
 const rim = n.z.abs().oneMinus().pow(2).mul(n.y.mul(0.5).add(0.8).clamp(0, 1));
 material.emissiveNode = diffuseColor.rgb.mul(vec3(0.72, 0.82, 1.0)).mul(fill).add(vec3(0.42, 0.55, 0.95).mul(rim).mul(edge));
 return material;
}

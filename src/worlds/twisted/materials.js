import * as THREE from "three";
import { diffuseColor, normalView, vec3 } from "three/tsl";
import { withSeeThrough } from "../../experience/environment/seeThrough";
import { lambert } from "../../experience/materials";
import { createGlowTexture } from "../../experience/textures";
import { registerGlow } from "../../experience/theme";

export const solid = (options) => withSeeThrough(lambert(options));

export function glass(color) {
 const material = new THREE.MeshLambertMaterial({ color: "#000000", emissive: color });
 const stop = registerGlow(material, 0.9, 1.3);
 return { material, dispose: () => (stop(), material.dispose()) };
}

export function pool(color = "#ffa24a", strength = 0.5) {
 const map = createGlowTexture();
 const material = new THREE.MeshBasicMaterial({ map, color, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, fog: false });
 const stop = registerGlow(material, 0, strength, "opacity");
 return { material, dispose: () => (stop(), map.dispose(), material.dispose()) };
}

export function moonlit(material, fill, edge) {
 const n = normalView.normalize();
 const rim = n.z.abs().oneMinus().pow(2).mul(n.y.mul(0.5).add(0.8).clamp(0, 1));
 material.emissiveNode = diffuseColor.rgb.mul(vec3(0.72, 0.82, 1.0)).mul(fill).add(vec3(0.42, 0.55, 0.95).mul(rim).mul(edge));
 return material;
}

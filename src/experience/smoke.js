import * as THREE from "three";
import { cameraWorldMatrix, cos, mix, positionGeometry, sin, smoothstep, texture, uv, varying, vec2, vec3 } from "three/tsl";
import { noiseTexture } from "./environment/noise";
import { billboards } from "./effects/billboards";

// Un plano por bocanada, con los atributos por instancia que ya tenga cada reserva
export function puffGeometry(count, attributes) {
 const geometry = billboards(count, []);
 for (const [name, attribute] of Object.entries(attributes)) geometry.setAttribute(name, attribute);
 return geometry;
}

export function puffMesh(name, geometry, material, renderOrder = 4) {
 const mesh = new THREE.Mesh(geometry, material);
 mesh.name = name;
 mesh.frustumCulled = false;
 mesh.renderOrder = renderOrder;
 return mesh;
}

export const facing = (size) => cameraWorldMatrix.element(0).xyz.mul(positionGeometry.x.mul(size)).add(cameraWorldMatrix.element(1).xyz.mul(positionGeometry.y.mul(size)));

// El dibujo de una bocanada: un borde de coliflor que se deshilacha con la edad («k», de 0 a 1), distinto en cada una por su «seed».
// Devuelve la opacidad, cuánta luz le toca de arriba abajo y la normal de una bola con bultos, en espacio de cámara, para los materiales con luz
export function billow(k, seed) {
 const at = uv().sub(0.5).mul(2), turn = varying(seed.mul(6.283).add(k.mul(seed.sub(0.5)).mul(2.4)));
 const spun = vec2(at.x.mul(cos(turn)).sub(at.y.mul(sin(turn))), at.x.mul(sin(turn)).add(at.y.mul(cos(turn))));
 const from = varying(vec2(seed.mul(7.31), seed.mul(3.17).add(k.mul(0.05))));
 const lumps = texture(noiseTexture, spun.mul(0.2).add(from)).r, wisps = texture(noiseTexture, spun.mul(0.52).sub(from)).g;
 const cloud = lumps.mul(0.62).add(wisps.mul(0.38)).sub(0.5);
 const reach = at.length().sub(cloud.mul(1.15));
 const body = smoothstep(0.98, 0.3, reach), torn = smoothstep(k.mul(0.62).sub(0.42), k.mul(0.62).add(0.06), cloud.add(0.32));
 const alpha = body.mul(mix(1, torn, k)).mul(smoothstep(1, 0.86, at.length()));
 const bump = vec2(at.x, at.y).add(cloud.mul(0.9));
 const normal = vec3(bump, at.dot(at).oneMinus().max(0.12).sqrt()).normalize();
 const shade = smoothstep(-0.9, 0.8, at.y.add(cloud.mul(2.2)));
 return { alpha, normal, shade };
}

import * as THREE from "three";
import { float, max, positionView, screenUV, smoothstep, uniform, vec2 } from "three/tsl";
import { player, woody } from "../state";

const CLEAR = 0.105, EDGE = 0.17;
// Woody es pequeño: su hueco es más estrecho, solo para que una farola o un poste delante no parezca que lo atraviesa
const WOODY_CLEAR = 0.045, WOODY_EDGE = 0.085;

const view = { screen: uniform(new THREE.Vector2(0.5, 0.5)), depth: uniform(-20), aspect: uniform(1.6), woody: uniform(new THREE.Vector2(0.5, 0.5)), woodyDepth: uniform(1e4), near: uniform(0) };
const point = new THREE.Vector3();

const holeAt = (screen, depth, clear, edge) => {
 const away = screenUV.sub(screen).mul(vec2(view.aspect, 1)).length();
 return smoothstep(edge, clear, away).mul(smoothstep(depth.add(0.35), depth.add(1.5), positionView.z));
};

export function withSeeThrough(material) {
 const close = smoothstep(view.near.sub(0.8), view.near, positionView.z.negate()).oneMinus();
 const hole = max(max(holeAt(view.screen, view.depth, CLEAR, EDGE), holeAt(view.woody, view.woodyDepth, WOODY_CLEAR, WOODY_EDGE)), close);
 material.opacityNode = float(1).sub(hole);
 material.blending = THREE.CustomBlending;
 material.blendSrc = THREE.SrcAlphaFactor;
 material.blendDst = THREE.OneMinusSrcAlphaFactor;
 material.alphaTest = 0.02;
 material.userData.seeThrough = true;
 return material;
}

// En las escenas con la cámara fija (el banco), lo que quede a menos de esta distancia de la cámara se desvanece
export function setSeeThroughNear(meters) {
 view.near.value = meters;
}

export function drawAfterSeeThrough(material) {
 material.userData.afterSeeThrough = true;
 return material;
}

const turn = (item) => (item.material.userData.afterSeeThrough ? 2 : item.material.userData.seeThrough ? 1 : 0);
export function seeThroughOrder(a, b) {
 if (a.groupOrder !== b.groupOrder) return a.groupOrder - b.groupOrder;
 const first = turn(a) - turn(b);
 if (first !== 0) return first;
 if (a.renderOrder !== b.renderOrder) return a.renderOrder - b.renderOrder;
 if (a.z !== b.z) return a.z - b.z;
 return a.id - b.id;
}

function project(target, lift, camera, screen) {
 point.copy(target).setY(target.y + lift).applyMatrix4(camera.matrixWorldInverse);
 const depth = point.z;
 point.applyMatrix4(camera.projectionMatrix);
 screen.set(point.x * 0.5 + 0.5, 0.5 - point.y * 0.5);
 return depth;
}

export function updateSeeThrough(camera, size) {
 view.woodyDepth.value = player.hidden ? 1e4 : project(woody.position, 0.4, camera, view.woody.value);
 point.copy(player.position).setY(player.position.y + 1).applyMatrix4(camera.matrixWorldInverse);
 view.depth.value = player.hidden ? 1e4 : point.z;
 point.applyMatrix4(camera.projectionMatrix);
 view.screen.value.set(point.x * 0.5 + 0.5, 0.5 - point.y * 0.5);
 view.aspect.value = size.width / size.height;
}

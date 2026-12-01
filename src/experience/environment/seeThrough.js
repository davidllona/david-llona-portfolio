import * as THREE from "three";
import { float, positionView, screenUV, smoothstep, uniform, vec2 } from "three/tsl";
import { player } from "../state";

const CLEAR = 0.105, EDGE = 0.17;

const view = { screen: uniform(new THREE.Vector2(0.5, 0.5)), depth: uniform(-20), aspect: uniform(1.6) };
const point = new THREE.Vector3();

export function withSeeThrough(material) {
 const fromPlayer = screenUV.sub(view.screen).mul(vec2(view.aspect, 1)).length();
 const inFront = smoothstep(view.depth.add(0.35), view.depth.add(1.5), positionView.z);
 const hole = smoothstep(EDGE, CLEAR, fromPlayer).mul(inFront);
 material.opacityNode = float(1).sub(hole);
 material.blending = THREE.CustomBlending;
 material.blendSrc = THREE.SrcAlphaFactor;
 material.blendDst = THREE.OneMinusSrcAlphaFactor;
 material.alphaTest = 0.02;
 material.userData.seeThrough = true;
 return material;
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

export function updateSeeThrough(camera, size) {
 point.copy(player.position).setY(player.position.y + 1).applyMatrix4(camera.matrixWorldInverse);
 view.depth.value = player.hidden ? 1e4 : point.z;
 point.applyMatrix4(camera.projectionMatrix);
 view.screen.value.set(point.x * 0.5 + 0.5, 0.5 - point.y * 0.5);
 view.aspect.value = size.width / size.height;
}

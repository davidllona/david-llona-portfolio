import { Box3, Matrix4, Vector3 } from "three";
import { TessellateModifier } from "three/examples/jsm/modifiers/TessellateModifier.js";
import { NodeMaterial } from "three/webgpu";
import { PLANET } from "../state";
import { PI, cameraProjectionMatrix, cameraViewMatrix, cos, modelWorldMatrix, positionLocal, renderGroup, select, sin, uniform, vec3, vec4 } from "three/tsl";

export { PLANET };
export const uCurve = uniform(0).setGroup(renderGroup);
export const uClosed = uniform(0).setGroup(renderGroup);

export function bendWorld(p) {
 const d = p.xz.length();
 const dir = p.xz.div(d.max(1e-4));
 const arc = d.min(PI.div(uCurve.max(1e-6)));
 const angle = arc.mul(uCurve);
 const small = angle.lessThan(1e-3);
 const sinc = select(small, 1, sin(angle).div(angle.max(1e-3)));
 const cosc = select(small, angle.mul(0.5), cos(angle).oneMinus().div(angle.max(1e-3)));
 const out = arc.mul(sinc).add(p.y.mul(sin(angle)));
 const up = p.y.mul(cos(angle)).sub(arc.mul(cosc));
 return select(uCurve.lessThanEqual(0), p, vec3(dir.x.mul(out), up, dir.y.mul(out)));
}

export function bendPoint(x, y, z, curve = uCurve.value) {
 if (curve <= 0) return [x, y, z];
 const d = Math.hypot(x, z);
 const arc = Math.min(d, Math.PI / curve);
 const angle = arc * curve;
 const out = (1 / curve + y) * Math.sin(angle);
 const up = (1 / curve + y) * Math.cos(angle) - 1 / curve;
 return d > 1e-6 ? [(x / d) * out, up, (z / d) * out] : [0, up, 0];
}

const project = NodeMaterial.prototype.setupModelViewProjection;
NodeMaterial.prototype.setupModelViewProjection = function (builder) {
 if (this.isShadowPassMaterial || this.userData?.flat || builder.object?.isQuadMesh) return project.call(this, builder);
 return cameraProjectionMatrix.mul(cameraViewMatrix.mul(vec4(bendWorld(modelWorldMatrix.mul(positionLocal).xyz), 1)));
};

const SPLIT = new Set(["position", "normal", "color", "uv", "uv1"]);
const THIN = 0.4;
const chord = (sag) => Math.sqrt(8 * PLANET.radius * sag);
export function splitLongFaces(root, coarse = chord(0.1), fine = chord(0.004)) {
 const done = new Map();
 const box = new Box3(), size = new Vector3(), scale = new Vector3(), a = new Vector3(), b = new Vector3(), matrix = new Matrix4();
 root.updateMatrixWorld(true);
 root.traverse((object) => {
  const geometry = object.geometry;
  if (!object.isMesh || object.isSkinnedMesh || !geometry?.attributes?.position || geometry.isInstancedBufferGeometry || object.userData.coarse) return;
  if ([].concat(object.material ?? []).some((material) => material.userData?.flat)) return;
  if (geometry.morphAttributes?.position || Object.keys(geometry.attributes).some((name) => !SPLIT.has(name))) return;
  scale.setFromMatrixScale(object.matrixWorld);
  if (object.isInstancedMesh) {
   const most = new Vector3();
   for (let i = 0; i < object.count; i++) {
    object.getMatrixAt(i, matrix);
    most.max(a.setFromMatrixScale(matrix));
   }
   scale.multiply(most);
  }
  if (!geometry.boundingBox) geometry.computeBoundingBox();
  box.copy(geometry.boundingBox).getSize(size).multiply(scale);
  const tall = box.copy(geometry.boundingBox).applyMatrix4(object.matrixWorld).getSize(a).y;
  const longest = !object.isInstancedMesh && tall < THIN ? fine : Math.min(size.x, size.y, size.z) < THIN && object.isInstancedMesh ? fine * 2 : coarse;
  if (Math.max(size.x, size.y, size.z) <= longest) return;
  const points = geometry.attributes.position, index = geometry.index;
  const count = index ? index.count : points.count;
  let long = false;
  for (let i = 0; i < count && !long; i += 3) {
   for (let k = 0; k < 3 && !long; k++) {
    a.fromBufferAttribute(points, index ? index.getX(i + k) : i + k).multiply(scale);
    b.fromBufferAttribute(points, index ? index.getX(i + ((k + 1) % 3)) : i + ((k + 1) % 3)).multiply(scale);
    long = a.distanceTo(b) > longest;
   }
  }
  if (!long) return;
  const key = `${geometry.uuid}:${Math.round(Math.max(scale.x, scale.y, scale.z) * 10)}:${longest}`;
  if (!done.has(key)) {
   const split = new TessellateModifier(longest / Math.max(scale.x, scale.y, scale.z), 12).modify(geometry);
   split.boundingBox = geometry.boundingBox.clone();
   if (geometry.boundingSphere) split.boundingSphere = geometry.boundingSphere.clone();
   done.set(key, split);
  }
  object.geometry = done.get(key);
 });
 return done.size;
}

const programKey = NodeMaterial.prototype.customProgramCacheKey;
NodeMaterial.prototype.customProgramCacheKey = function () {
 return programKey.call(this) + (this.userData?.flat ? "·rígido" : "");
};

export function keepFlat(root) {
 root.traverse((object) => {
  for (const material of [].concat(object.material ?? [])) material.userData.flat = true;
 });
}

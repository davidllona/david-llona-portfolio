import { useEffect, useMemo } from "react";
import * as THREE from "three";
import { attribute, fract, mix, normalize, positionLocal, sin, smoothstep, vec3 } from "three/tsl";
import { MeshLambertNodeMaterial } from "three/webgpu";
import { ui } from "../../../experience/state";
import { trailPush } from "../../../experience/environment/trail";
import { windOffset } from "../../../experience/environment/wind";
import { uniforms } from "../../../experience/theme";
import { height, paleFlowers } from "../layout";

const STEM = 0.34;
const PETAL = { count: 6, long: 0.17, wide: 0.075 };

// «hinge» dice cuánto se dobla cada punto al cerrarse: 0 en el tallo y el corazón, 1 en la punta del pétalo
function createFlowers(spots) {
 const position = [], tone = [], hinge = [];
 const push = (points, color, bends) => points.forEach((point, i) => {
  position.push(...point);
  tone.push(...color);
  hinge.push(bends[i]);
 });
 for (const [a, b] of [[0, 2.09], [2.09, 4.19], [4.19, 6.28]]) {
  const foot = (angle) => [Math.cos(angle) * 0.011, 0, Math.sin(angle) * 0.011];
  push([foot(a), [0, STEM, 0], foot(b)], [0.16, 0.24, 0.24], [0, 0, 0]);
 }
 for (let i = 0; i < PETAL.count; i++) {
  const angle = (i / PETAL.count) * Math.PI * 2, c = Math.cos(angle), s = Math.sin(angle);
  const at = (along, side, lift) => [c * along - s * side, STEM + lift, s * along + c * side];
  const root = at(0.012, 0, 0), left = at(PETAL.long * 0.55, PETAL.wide / 2, 0.035), right = at(PETAL.long * 0.55, -PETAL.wide / 2, 0.035), tip = at(PETAL.long, 0, 0.02);
  push([root, left, right], [0.86, 0.84, 1], [0, 0.55, 0.55]);
  push([left, tip, right], [0.94, 0.95, 1], [0.55, 1, 0.55]);
 }
 for (let i = 0; i < 4; i++) {
  const a = (i / 4) * Math.PI * 2, b = ((i + 1) / 4) * Math.PI * 2, r = 0.024;
  push([[0, STEM + 0.045, 0], [Math.cos(b) * r, STEM + 0.01, Math.sin(b) * r], [Math.cos(a) * r, STEM + 0.01, Math.sin(a) * r]], [1, 0.9, 0.62], [0, 0, 0]);
 }
 const geometry = new THREE.InstancedBufferGeometry();
 geometry.setAttribute("position", new THREE.Float32BufferAttribute(position, 3));
 geometry.setAttribute("tone", new THREE.Float32BufferAttribute(tone, 3));
 geometry.setAttribute("hinge", new THREE.Float32BufferAttribute(hinge, 1));
 geometry.setAttribute("home", new THREE.InstancedBufferAttribute(new Float32Array(spots.flatMap((one) => [one.x, height(one.x, one.z) - 0.01, one.z])), 3));
 geometry.setAttribute("seed", new THREE.InstancedBufferAttribute(new Float32Array(spots.flatMap((one) => [one.scale, one.turn])), 2));
 geometry.computeVertexNormals();
 geometry.instanceCount = spots.length;
 return geometry;
}

function createMaterial() {
 const { uTime } = uniforms;
 const home = attribute("home", "vec3"), seed = attribute("seed", "vec2"), hinge = attribute("hinge", "float"), tone = attribute("tone", "vec3");
 // El rastro llega un poco antes que el pie: la flor se cierra al pasar a su lado y se abre despacio después
 const shy = smoothstep(0.03, 0.4, trailPush(home.xz).z);
 const p = positionLocal;
 const away = normalize(vec3(p.x, 0, p.z).add(1e-4));
 const reach = p.xz.length();
 const folded = vec3(away.x.mul(reach).mul(0.24), p.y.add(reach.mul(0.92)), away.z.mul(reach).mul(0.24));
 const flower = mix(p, folded, shy.mul(hinge.min(0.6).div(0.6))).mul(seed.x);
 const wind = windOffset(home.xz).mul(p.y.div(STEM)).mul(0.1);
 const breath = sin(uTime.mul(0.8).add(fract(seed.y).mul(20))).mul(0.18).add(0.82);
 const material = new MeshLambertNodeMaterial({ side: THREE.DoubleSide });
 material.userData.flat = true;
 material.positionNode = flower.add(home).add(vec3(wind.x, 0, wind.y));
 material.colorNode = tone.mul(0.8);
 material.emissiveNode = tone.mul(vec3(0.62, 0.68, 1)).mul(hinge.mul(0.75).add(smoothstep(0.9, 1, tone.x).mul(0.35))).mul(breath).mul(mix(0.85, 0.22, shy));
 return material;
}

export default function Spring({ quality }) {
 const geometry = useMemo(() => createFlowers(paleFlowers(quality === "low" ? 18 : ui.touch ? 26 : 42)), [quality]);
 const material = useMemo(createMaterial, []);
 useEffect(
  () => () => {
   geometry.dispose();
   material.dispose();
  },
  [geometry, material],
 );
 return <mesh name="flores pálidas" geometry={geometry} material={material} frustumCulled={false} />;
}

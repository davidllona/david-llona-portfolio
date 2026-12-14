import { useEffect, useMemo } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import { MeshBasicNodeMaterial } from "three/webgpu";
import { attribute, cameraPosition, clamp, cos, dot, floor, fract, length, mix, sin, smoothstep, uniform, varying, vec3 } from "three/tsl";
import { player, rig, ui } from "../../../experience/state";
import { uniforms } from "../../../experience/theme";

const SPAN = { x: 34, y: 15, z: 34, below: 4 };
const WIND = { x: 0.38, z: 0.12 };

const flakesFor = (quality) => (quality === "low" ? 380 : ui.touch ? 750 : 1600);

function createFlakes(count) {
 const corners = new Float32Array(count * 8), seeds = new Float32Array(count * 16), index = new Uint32Array(count * 6);
 for (let i = 0; i < count; i++) {
  corners.set([-0.5, -0.5, 0.5, -0.5, 0.5, 0.5, -0.5, 0.5], i * 8);
  const seed = [Math.random(), Math.random(), Math.random(), Math.random()];
  for (let k = 0; k < 4; k++) seeds.set(seed, (i * 4 + k) * 4);
  index.set([i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3], i * 6);
 }
 const geometry = new THREE.BufferGeometry();
 geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(count * 12), 3));
 geometry.setAttribute("corner", new THREE.BufferAttribute(corners, 2));
 geometry.setAttribute("seed", new THREE.BufferAttribute(seeds, 4));
 geometry.setIndex(new THREE.BufferAttribute(index, 1));
 return geometry;
}

function createMaterial(view) {
 const { uTime, uNight } = uniforms;
 const corner = attribute("corner", "vec2"), seed = attribute("seed", "vec4");
 const span = vec3(SPAN.x, SPAN.y, SPAN.z);
 const speed = mix(0.45, 1.05, seed.w);
 const sway = vec3(sin(uTime.mul(mix(0.5, 1.2, seed.x)).add(seed.y.mul(40))).mul(0.45), 0, cos(uTime.mul(mix(0.4, 1.0, seed.z)).add(seed.x.mul(40))).mul(0.4));
 const travel = vec3(WIND.x, speed.negate(), WIND.z).mul(uTime).add(sway);
 const origin = view.centre.sub(vec3(SPAN.x / 2, SPAN.below, SPAN.z / 2));
 const inside = seed.xyz.mul(span).add(travel).sub(origin);
 const flake = origin.add(inside.sub(span.mul(floor(inside.div(span)))));
 const size = mix(0.03, 0.11, fract(seed.w.mul(7.31)).pow(2.2));

 const material = new MeshBasicNodeMaterial({ transparent: true, depthWrite: false });
 material.userData.flat = true;
 material.positionNode = flake.add(view.right.mul(corner.x).add(view.up.mul(corner.y)).mul(size));

 const at = varying(flake);
 const eye = cameraPosition;
 const sight = view.target.sub(eye);
 const along = clamp(dot(at.sub(eye), sight).div(dot(sight, sight)), 0, 1);
 // Los copos que quedan entre la cámara y el astronauta se apartan para no taparlo
 const clear = smoothstep(0.35, 1.3, length(at.sub(eye.add(sight.mul(along))))).max(smoothstep(0.95, 1, along));
 const near = smoothstep(1.4, 4, length(at.sub(eye)));
 const edge = smoothstep(SPAN.x / 2, SPAN.x / 2 - 5, length(at.xz.sub(view.centre.xz)));
 const round = smoothstep(0.5, 0.22, length(corner));
 material.colorNode = mix(vec3(1, 1, 1), vec3(0.78, 0.84, 1), uNight);
 material.opacityNode = round.mul(near).mul(clear).mul(edge).mul(view.shown).mul(0.92);
 return material;
}

export function Snowfall({ quality }) {
 const view = useMemo(() => ({ centre: uniform(new THREE.Vector3()), target: uniform(new THREE.Vector3()), right: uniform(new THREE.Vector3(1, 0, 0)), up: uniform(new THREE.Vector3(0, 1, 0)), shown: uniform(0) }), []);
 const geometry = useMemo(() => createFlakes(flakesFor(quality)), [quality]);
 const material = useMemo(() => createMaterial(view), [view]);
 useEffect(
  () => () => {
   geometry.dispose();
   material.dispose();
  },
  [geometry, material],
 );

 useFrame(({ camera }, rawDelta) => {
  const { position } = player;
  view.centre.value.set(position.x, position.y, position.z);
  view.target.value.set(position.x, position.y + 0.9, position.z);
  view.right.value.setFromMatrixColumn(camera.matrixWorld, 0);
  view.up.value.setFromMatrixColumn(camera.matrixWorld, 1);
  const wanted = (1 - Math.max(rig.space, rig.intro)) * (player.hidden ? 0.4 : 1);
  view.shown.value += (wanted - view.shown.value) * Math.min(1, rawDelta * 2);
 });

 return <mesh name="nieve que cae" geometry={geometry} material={material} frustumCulled={false} renderOrder={2} />;
}

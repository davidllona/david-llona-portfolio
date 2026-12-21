import { useEffect, useMemo } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import { MeshBasicNodeMaterial } from "three/webgpu";
import { abs, attribute, cameraPosition, clamp, cos, dot, float, floor, fract, length, mix, sin, smoothstep, uniform, varying, vec3 } from "three/tsl";
import { player, rig } from "../state";
import { uniforms } from "../theme";

const SPAN = { x: 34, y: 15, z: 34, below: 4 };

function createGeometry(count) {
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

const tone = (value) => vec3(...(Array.isArray(value) ? value : new THREE.Color(value).toArray()));

function createMaterial(view, { rise, wind, sway, spiral, size, colors, night, glow, opacity, amount, tumble, away }) {
 const { uTime, uNight } = uniforms;
 const corner = attribute("corner", "vec2"), seed = attribute("seed", "vec4");
 const span = vec3(SPAN.x, SPAN.y, SPAN.z);
 const speed = mix(rise[0], rise[1], seed.w);
 let swing = vec3(sin(uTime.mul(mix(0.5, 1.2, seed.x)).add(seed.y.mul(40))).mul(sway), 0, cos(uTime.mul(mix(0.4, 1.0, seed.z)).add(seed.x.mul(40))).mul(sway * 0.9));
 if (spiral) {
  const angle = uTime.mul(mix(0.7, 1.2, seed.x)).add(seed.y.mul(40)), reach = mix(0.35, 1, seed.z).mul(spiral);
  swing = vec3(cos(angle).mul(reach), 0, sin(angle).mul(reach));
 }
 const travel = vec3(wind[0], speed, wind[1]).mul(uTime).add(swing);
 const origin = view.centre.sub(vec3(SPAN.x / 2, SPAN.below, SPAN.z / 2));
 const inside = seed.xyz.mul(span).add(travel).sub(origin);
 const flake = origin.add(inside.sub(span.mul(floor(inside.div(span)))));
 const scale = mix(size[0], size[1], fract(seed.w.mul(7.31)).pow(2.2));
 // Lo que gira en el aire (hojas, pétalos, cápsulas) se ve de canto a ratos
 const flip = tumble ? cos(uTime.mul(mix(1.4, 3, seed.x)).add(seed.z.mul(30))) : float(1);

 const material = new MeshBasicNodeMaterial({ transparent: true, depthWrite: false, ...(glow ? { blending: THREE.AdditiveBlending, fog: false } : {}) });
 material.userData.flat = true;
 material.positionNode = flake.add(view.right.mul(corner.x.mul(flip)).add(view.up.mul(corner.y.mul(tumble ? 0.62 : 1))).mul(scale));

 const at = varying(flake);
 const eye = cameraPosition;
 const sight = view.target.sub(eye);
 const along = clamp(dot(at.sub(eye), sight).div(dot(sight, sight)), 0, 1);
 // Lo que queda entre la cámara y el astronauta se aparta para no taparlo
 const clear = smoothstep(0.35, 1.3, length(at.sub(eye.add(sight.mul(along))))).max(smoothstep(0.95, 1, along));
 const near = smoothstep(1.4, 4, length(at.sub(eye)));
 const edge = smoothstep(SPAN.x / 2, SPAN.x / 2 - 5, length(at.xz.sub(view.centre.xz)));
 const shape = tumble ? smoothstep(0.52, 0.42, abs(corner.x).add(abs(corner.y))) : smoothstep(0.5, 0.22, length(corner));
 const day = colors.slice(1).reduce((mixed, one, i) => mix(mixed, tone(one), smoothstep((i + 1) / colors.length - 0.02, (i + 1) / colors.length + 0.02, seed.z)), tone(colors[0]));
 material.colorNode = night ? mix(day, tone(night), uNight) : day;
 let seen = shape.mul(near).mul(clear).mul(edge).mul(view.shown).mul(opacity).mul(amount);
 if (glow) seen = seen.mul(sin(uTime.mul(mix(1, 2.4, seed.y)).add(seed.x.mul(40))).mul(0.3).add(0.7));
 if (away) seen = seen.mul(smoothstep(away.r, away.r + 1.5, length(at.xz.sub(vec3(away.x, away.z, 0).xy))));
 material.opacityNode = seen;
 return material;
}

// Partículas sueltas en una caja que sigue al jugador y se repite: nieve, esporas, polen, hojas. «rise» es la velocidad vertical, negativa si caen
export function Drift({ name, count, rise, wind = [0, 0], sway = 0.45, spiral = 0, size, colors, night, glow = false, opacity = 0.9, amount = 1, tumble = false, away, still }) {
 const view = useMemo(() => ({ centre: uniform(new THREE.Vector3()), target: uniform(new THREE.Vector3()), right: uniform(new THREE.Vector3(1, 0, 0)), up: uniform(new THREE.Vector3(0, 1, 0)), shown: uniform(0) }), []);
 const geometry = useMemo(() => createGeometry(count), [count]);
 // eslint-disable-next-line react-hooks/exhaustive-deps
 const material = useMemo(() => createMaterial(view, { rise, wind, sway, spiral, size, colors, night, glow, opacity, amount, tumble, away }), [view]);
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
  const wanted = still?.() ? 0 : (1 - Math.max(rig.space, rig.intro)) * (player.hidden ? 0.4 : 1);
  view.shown.value += (wanted - view.shown.value) * Math.min(1, rawDelta * 2);
 });

 return count > 0 && <mesh name={name} geometry={geometry} material={material} frustumCulled={false} renderOrder={2} />;
}

import { useEffect, useMemo } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import { abs, attribute, cameraPosition, cos, cross, float, fract, mix, positionGeometry, sin, smoothstep, step, uniform, uv, vec3 } from "three/tsl";
import { MeshBasicNodeMaterial } from "three/webgpu";
import { bendWorld } from "../../experience/environment/bend";
import { createGlowTexture } from "../../experience/textures";
import { uniforms } from "../../experience/theme";
import { clockwork } from "./clockwork";
import { BELL, BIG_TREES, FIREFLIES, height } from "./layout";

function billboards(count, attributes) {
 const plane = new THREE.PlaneGeometry(1, 1);
 const geometry = new THREE.InstancedBufferGeometry();
 geometry.setAttribute("position", plane.attributes.position);
 geometry.setAttribute("uv", plane.attributes.uv);
 geometry.setIndex(plane.index);
 for (const [name, size, values] of attributes) geometry.setAttribute(name, new THREE.InstancedBufferAttribute(new Float32Array(values), size));
 geometry.instanceCount = count;
 geometry.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e5);
 return geometry;
}

function useCameraBasis() {
 const basis = useMemo(() => ({ right: uniform(new THREE.Vector3(1, 0, 0)), up: uniform(new THREE.Vector3(0, 1, 0)) }), []);
 useFrame(({ camera }) => {
  basis.right.value.setFromMatrixColumn(camera.matrixWorld, 0);
  basis.up.value.setFromMatrixColumn(camera.matrixWorld, 1);
 });
 return basis;
}

const NEAR = 3;
export function Fireflies() {
 const glow = useMemo(() => createGlowTexture(), []);
 const basis = useCameraBasis();
 const geometry = useMemo(
  () =>
   billboards(FIREFLIES.length, [
    ["origin", 3, FIREFLIES.flatMap((one) => [one.x, height(one.x, one.z) + one.lift, one.z])],
    ["phase", 1, FIREFLIES.map((one) => one.phase)],
   ]),
  [],
 );
 const material = useMemo(() => {
  const one = new MeshBasicNodeMaterial({ map: glow, color: new THREE.Color(2.0, 1.6, 0.5), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false });
  one.userData.flat = true;
  const t = uniforms.uTime.mul(0.35).add(attribute("phase", "float"));
  const wander = vec3(sin(t.mul(1.3)).mul(0.9).add(sin(t.mul(0.47)).mul(0.6)), sin(t.mul(0.9)).mul(0.35), cos(t.mul(1.1)).mul(0.8).add(cos(t.mul(0.33)).mul(0.6)));
  const blink = fract(t.mul(0.21));
  const on = float(1).sub(blink.sub(0.82).max(0).mul(9).min(1)).mul(0.6).add(sin(t.mul(7)).mul(0.1)).add(0.3);
  const size = float(0.17);
  const centre = bendWorld(attribute("origin", "vec3").add(wander));
  one.positionNode = centre.add(basis.right.mul(positionGeometry.x.mul(size))).add(basis.up.mul(positionGeometry.y.mul(size)));
  const core = smoothstep(0.46, 0.1, uv().sub(0.5).length());
  one.opacityNode = on.mul(core).mul(smoothstep(NEAR, NEAR + 2, centre.distance(cameraPosition)));
  return one;
 }, [glow, basis]);
 useEffect(
  () => () => {
   glow.dispose();
   geometry.dispose();
   material.dispose();
  },
  [glow, geometry, material],
 );
 return <mesh name="luciérnagas" geometry={geometry} material={material} frustumCulled={false} renderOrder={5} />;
}

const BATS = 9;
function createBat() {
 const positions = [
  0.14, 0, 0, -0.12, 0.03, 0, -0.12, -0.03, 0,
  0.06, 0, 0, -0.06, 0, 0, 0.02, 0.02, 0.36,
  -0.06, 0, 0, -0.1, 0.02, 0.3, 0.02, 0.02, 0.36,
  0.06, 0, 0, 0.02, 0.02, -0.36, -0.06, 0, 0,
  -0.06, 0, 0, 0.02, 0.02, -0.36, -0.1, 0.02, -0.3,
 ];
 const geometry = new THREE.BufferGeometry();
 geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
 return geometry;
}
export function Bats() {
 const geometry = useMemo(() => {
  const bat = createBat();
  const instanced = new THREE.InstancedBufferGeometry();
  instanced.setAttribute("position", bat.attributes.position);
  const ring = [], lift = [], speed = [], phase = [];
  for (let i = 0; i < BATS; i++) {
   ring.push(6 + (i % 4) * 2.6);
   lift.push(2 + ((i * 7) % 9));
   speed.push((0.32 + (i % 3) * 0.08) * (i % 2 ? 1 : -1));
   phase.push(i * 1.7);
  }
  for (const [name, values] of [["ring", ring], ["lift", lift], ["speed", speed], ["phase", phase]]) instanced.setAttribute(name, new THREE.InstancedBufferAttribute(new Float32Array(values), 1));
  instanced.instanceCount = BATS;
  instanced.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e5);
  bat.dispose();
  return instanced;
 }, []);
 const material = useMemo(() => {
  const one = new MeshBasicNodeMaterial({ color: "#150f22", side: THREE.DoubleSide });
  one.userData.flat = true;
  const angle = attribute("phase", "float").add(uniforms.uTime.mul(attribute("speed", "float")));
  const r = attribute("ring", "float").mul(clockwork.scatter.mul(1.9).add(1));
  const p = positionGeometry;
  const flap = sin(uniforms.uTime.mul(13).add(attribute("phase", "float").mul(3))).mul(abs(p.z)).mul(0.9);
  const local = vec3(p.x, p.y.add(flap), p.z).mul(2.2);
  const sign = attribute("speed", "float").sign();
  const yaw = angle.add(sign.mul(Math.PI / 2));
  const turned = vec3(local.x.mul(cos(yaw)).add(local.z.mul(sin(yaw))), local.y, local.z.mul(cos(yaw)).sub(local.x.mul(sin(yaw))));
  const centre = vec3(BELL.x, BELL.y, BELL.z).add(vec3(cos(angle).mul(r), attribute("lift", "float").add(sin(angle.mul(2)).mul(0.9)).add(clockwork.scatter.mul(5)), sin(angle).mul(r).negate()));
  one.positionNode = bendWorld(centre.add(turned));
  return one;
 }, []);
 useEffect(
  () => () => {
   geometry.dispose();
   material.dispose();
  },
  [geometry, material],
 );
 return <mesh name="murciélagos" geometry={geometry} material={material} frustumCulled={false} />;
}

// Cada hoja cae en bucle desde su copa: una vuelta por caída y sin física
const LEAVES = { perTree: 4, fall: 5.5, top: 4.2, size: 0.17 };
export function Leaves() {
 const basis = useCameraBasis();
 const geometry = useMemo(() => {
  const origin = [], drop = [], phase = [], tint = [], color = new THREE.Color();
  BIG_TREES.forEach((tree, t) => {
   for (let i = 0; i < LEAVES.perTree; i++) {
    const angle = t * 2.3 + i * 1.9, r = 0.8 + (i % 3) * 0.7;
    const x = tree.x + Math.cos(angle) * r, z = tree.z + Math.sin(angle) * r;
    origin.push(x, height(x, z) + LEAVES.top * tree.scale, z);
    drop.push(LEAVES.top * tree.scale);
    phase.push(t * 0.37 + i * 0.29);
    color.set(tree.tint).multiplyScalar(0.6);
    tint.push(color.r, color.g, color.b);
   }
  });
  return billboards(drop.length, [["origin", 3, origin], ["drop", 1, drop], ["phase", 1, phase], ["tint", 3, tint]]);
 }, []);
 const material = useMemo(() => {
  const one = new MeshBasicNodeMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide });
  one.userData.flat = true;
  const t = uniforms.uTime.div(LEAVES.fall).add(attribute("phase", "float")), k = fract(t);
  const sway = vec3(sin(t.mul(9.4)).mul(0.55), 0, cos(t.mul(6.9)).mul(0.45)).mul(k);
  const centre = bendWorld(attribute("origin", "vec3").sub(vec3(0, k.mul(attribute("drop", "float")), 0)).add(sway));
  const flip = cos(uniforms.uTime.mul(3.1).add(attribute("phase", "float").mul(17)));
  one.positionNode = centre.add(basis.right.mul(positionGeometry.x.mul(flip).mul(LEAVES.size))).add(basis.up.mul(positionGeometry.y.mul(LEAVES.size * 0.7)));
  one.colorNode = attribute("tint", "vec3").mul(flip.abs().mul(0.5).add(0.5));
  const leaf = smoothstep(0.52, 0.44, abs(uv().x.sub(0.5)).add(abs(uv().y.sub(0.5))));
  one.opacityNode = leaf.mul(smoothstep(0, 0.06, k)).mul(smoothstep(1, 0.92, k));
  return one;
 }, [basis]);
 useEffect(
  () => () => {
   geometry.dispose();
   material.dispose();
  },
  [geometry, material],
 );
 return <mesh name="hojas que caen" geometry={geometry} material={material} frustumCulled={false} renderOrder={4} />;
}

// Estrellas fugaces: cada una cruza su trozo de cielo una vez cada tanto, siempre a la misma distancia de la cámara
const METEORS = [
 { from: [-70, 75, -150], to: [10, 42, -160], every: 11, offset: 0 },
 { from: [90, 85, -110], to: [35, 52, -165], every: 15, offset: 6 },
 { from: [-140, 70, -30], to: [-110, 38, -110], every: 19, offset: 12 },
];
const STREAK = { show: 0.09, length: 26, width: 0.5 };
export function ShootingStars() {
 const geometry = useMemo(
  () =>
   billboards(METEORS.length, [
    ["start", 3, METEORS.flatMap((one) => one.from)],
    ["finish", 3, METEORS.flatMap((one) => one.to)],
    ["every", 1, METEORS.map((one) => one.every)],
    ["offset", 1, METEORS.map((one) => one.offset)],
   ]),
  [],
 );
 const material = useMemo(() => {
  const one = new MeshBasicNodeMaterial({ color: new THREE.Color(1.5, 1.4, 1.9), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, toneMapped: false });
  one.userData.flat = true;
  const from = attribute("start", "vec3"), to = attribute("finish", "vec3");
  const k = fract(uniforms.uTime.add(attribute("offset", "float")).div(attribute("every", "float")));
  const p = k.div(STREAK.show).min(1);
  const along = to.sub(from).normalize(), head = mix(from, to, p);
  const side = cross(along, head).normalize();
  const x = positionGeometry.x.add(0.5);
  one.positionNode = cameraPosition.add(head).sub(along.mul(float(1).sub(x).mul(STREAK.length))).add(side.mul(positionGeometry.y.mul(STREAK.width)));
  one.opacityNode = step(k, STREAK.show).mul(sin(p.mul(Math.PI))).mul(x.mul(x)).mul(smoothstep(0.5, 0.1, abs(uv().y.sub(0.5))));
  return one;
 }, []);
 useEffect(
  () => () => {
   geometry.dispose();
   material.dispose();
  },
  [geometry, material],
 );
 return <mesh name="estrella fugaz" geometry={geometry} material={material} frustumCulled={false} renderOrder={-7} />;
}

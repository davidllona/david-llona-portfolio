import * as THREE from "three";
import { clone } from "three/examples/jsm/utils/SkeletonUtils.js";
import { reach } from "../../../characters/bones";
import { randomFrom } from "../../living/kit/geometry";
import { createCard } from "./card";

export const smooth = (from, to, x) => {
 const k = THREE.MathUtils.clamp((x - from) / (to - from), 0, 1);
 return k * k * (3 - 2 * k);
};
export const lerp = THREE.MathUtils.lerp;
const target = new THREE.Vector3(), wrist = new THREE.Vector3();

// Un actor: copia del personaje con su propio mezclador; la pose se fija por tiempo, así cada fotograma sale igual aunque se salte
export function puppet(gltf, scale) {
 const body = clone(gltf.scene);
 body.scale.setScalar(scale);
 const root = new THREE.Group();
 root.add(body);
 const mixer = new THREE.AnimationMixer(body);
 const clips = new Map(gltf.animations.map((clip) => [clip.name, clip]));
 const bones = new Map();
 let action = null;
 const bone = (name) => {
  if (!bones.has(name)) bones.set(name, body.getObjectByName(name));
  return bones.get(name);
 };
 const pose = (name, time, loop = true) => {
  const clip = clips.get(name);
  if (action?.getClip() !== clip) {
   action?.stop();
   action = mixer.clipAction(clip);
   action.play();
  }
  action.time = loop ? time % clip.duration : Math.min(time, clip.duration - 0.001);
  mixer.update(0);
  root.updateMatrixWorld(true);
 };
 // Varios clips seguidos: [nombre, segundos] y el último se repite
 const chain = (steps, time) => {
  let left = time;
  for (const [index, [name, length]] of steps.entries()) {
   if (left < length || index === steps.length - 1) return pose(name, left, index === steps.length - 1);
   left -= length;
  }
 };
 const place = (x, y, z, facing = 0) => {
  root.visible = true;
  root.position.set(x, y, z);
  root.rotation.set(0, facing, 0);
 };
 const at = (name, into = new THREE.Vector3()) => bone(name).getWorldPosition(into);
 // Lleva una mano («L» o «R») hacia un punto; con poco peso apenas se separa de la pose
 const handTo = (side, point, weight = 1) => {
  if (weight <= 0) return;
  const end = bone(`Hand_${side}`);
  end.getWorldPosition(wrist).lerp(point, weight);
  reach(bone(`UpperArm_${side}`), bone(`Forearm_${side}`), end, wrist);
 };
 return { root, body, bone, pose, chain, place, at, reach: handTo, dispose: () => mixer.stopAllAction() };
}

// El alien entero, con el brazo derecho suelto y la punta de la mano medida para darle cosas
export function alienActor(parts) {
 const root = new THREE.Group();
 const inner = new THREE.Group();
 inner.scale.setScalar(parts.size);
 inner.position.y = -parts.feet * parts.size;
 inner.add(parts.body, parts.decor);
 root.add(inner);
 // La mano es el punto del brazo más lejano al hombro
 const tip = new THREE.Vector3(), point = new THREE.Vector3();
 parts.arm.children.forEach((one) => {
  const position = one.geometry.attributes.position;
  for (let i = 0; i < position.count; i++) {
   point.fromBufferAttribute(position, i).applyMatrix4(one.matrix);
   if (point.lengthSq() > tip.lengthSq()) tip.copy(point);
  }
 });
 const place = (x, y, z, facing = 0) => {
  root.visible = true;
  root.position.set(x, y, z);
  root.rotation.set(0, facing, 0);
 };
 const hand = (into = new THREE.Vector3()) => {
  root.updateMatrixWorld(true);
  return parts.arm.localToWorld(into.copy(tip));
 };
 return { root, parts, place, hand };
}

export function look(camera, from, to) {
 camera.position.set(...from);
 camera.lookAt(target.set(...to));
}

// Un plano tras otro: cada uno recibe sus segundos y cuánto lleva (0 a 1)
export function timeline(shots) {
 const length = shots.reduce((sum, [seconds]) => sum + seconds, 0);
 const run = (time) => {
  let left = time;
  for (const [seconds, shot] of shots) {
   if (left < seconds) return shot(left, left / seconds);
   left -= seconds;
  }
  const [seconds, shot] = shots.at(-1);
  return shot(seconds, 1);
 };
 return { length, run };
}

// El plató: una escena aparte con su cámara y unas luces fijas que cada corto recoloca; cambiar de corto no recompila nada
export function createStage({ astronaut, woody, alien }) {
 const scene = new THREE.Scene();
 scene.background = new THREE.Color("#000000");
 scene.fog = new THREE.Fog("#000000", 8, 40);
 const camera = new THREE.PerspectiveCamera(36, 16 / 9, 0.05, 120);
 const sky = new THREE.HemisphereLight("#ffffff", "#000000", 0.4);
 const key = new THREE.DirectionalLight("#ffffff", 2);
 const lamp = new THREE.SpotLight("#ffd9a0", 0, 9, 0.7, 0.55, 1.6);
 const glow = new THREE.PointLight("#ffffff", 0, 8, 1.6);
 scene.add(sky, key, key.target, lamp, lamp.target, glow);
 const cast = { astronaut, woody, alien };
 Object.values(cast).forEach((one) => scene.add(one.root));
 const card = createCard(camera);
 scene.add(card.mesh);
 return { scene, camera, lights: { sky, key, lamp, glow }, cast, card };
}

// Cada corto deja las luces, la niebla y el reparto como los quiere
export function setLights(stage, { background, fog: [near, far], sky, ground = "#000000", ambient, key, keyFrom, keyPower, lamp = 0, lampColor = "#ffd9a0", glow = 0, glowColor = "#ffffff" }) {
 const { scene, lights } = stage;
 scene.background.set(background);
 scene.fog.color.set(background);
 scene.fog.near = near;
 scene.fog.far = far;
 lights.sky.color.set(sky);
 lights.sky.groundColor.set(ground);
 lights.sky.intensity = ambient;
 lights.key.color.set(key);
 lights.key.intensity = keyPower;
 lights.key.position.set(...keyFrom);
 lights.lamp.intensity = lamp;
 lights.lamp.color.set(lampColor);
 lights.glow.intensity = glow;
 lights.glow.color.set(glowColor);
}

export function castOnly(stage, ...names) {
 for (const [name, one] of Object.entries(stage.cast)) one.root.visible = names.includes(name);
}

export const cardShot = (stage, seconds, content) => [seconds, () => {
 castOnly(stage);
 stage.card.show(content);
}];

export function starField(seed, count = 160) {
 const random = randomFrom(seed);
 const at = Array.from({ length: count }, () => {
  const angle = random() * Math.PI * 2, up = 0.04 + random() * 0.9, far = 60;
  return [Math.cos(angle) * Math.cos(up) * far, Math.sin(up) * far, Math.sin(angle) * Math.cos(up) * far];
 });
 const mesh = new THREE.InstancedMesh(new THREE.OctahedronGeometry(0.16, 0), new THREE.MeshBasicMaterial({ color: "#ffffff", fog: false }), count);
 const matrix = new THREE.Matrix4();
 at.forEach((spot, i) => mesh.setMatrixAt(i, matrix.makeTranslation(...spot)));
 mesh.frustumCulled = false;
 return mesh;
}

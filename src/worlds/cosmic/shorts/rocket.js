import * as THREE from "three";
import { CINEMA } from "../../../content/cosmic";
import { lambert } from "../../../experience/materials";
import { createFin, createHull, createNose, hullRadius } from "../../../experience/rocketShape";
import { merge, piece, randomFrom } from "../../living/kit/geometry";
import { cardShot, castOnly, lerp, look, setLights, smooth, starField, timeline } from "./stage";

// Corto 5: el cohete no arranca ni empujando, hasta que Woody ve el enchufe
const { cards } = CINEMA.shorts.cohete;
const SCALE = 0.44;
const DUSK = { background: "#2a2438", fog: [12, 34], sky: "#b8a8d8", ground: "#3a2c28", ambient: 1.1, key: "#ffd8a8", keyFrom: [-4, 5, 6], keyPower: 2.2, glow: 0, glowColor: "#ffc070" };
const POST = { x: 1.9, z: 0.9, socket: 0.5 };
const CABLE = { from: [0.55, 0.22, 0.45], links: 26, sag: 0.22 };
const PUFFS = 9;
const PUSH = { x: -0.98, z: 0.35 };
const box = (w, h, d) => new THREE.BoxGeometry(w, h, d).translate(0, h / 2, 0);

function createShip() {
 const fins = [0, 1, 2].map((i) => piece(createFin(), { color: i ? "#c8501c" : "#f07028", rotation: [0, (i * Math.PI * 2) / 3 + Math.PI / 2, 0] }));
 const ring = (y) => piece(new THREE.CylinderGeometry(hullRadius(y) + 0.04, hullRadius(y) + 0.04, 0.36, 16), { color: "#f07028", position: [0, y, 0] });
 return merge([
  piece(createHull(), { color: "#f2e6d0" }),
  piece(createNose(), { color: "#f07028" }),
  ...fins,
  ring(5.42),
  ring(1.72),
  piece(new THREE.CylinderGeometry(0.5, 0.78, 0.62, 12, 1, true), { color: "#5a4a44", position: [0, 0.72, 0] }),
  piece(new THREE.CylinderGeometry(0.6, 0.6, 0.3, 16).rotateX(Math.PI / 2), { color: "#f07028", position: [0, 4.3, hullRadius(4.3) - 0.1] }),
 ]).scale(SCALE, SCALE, SCALE);
}

function createGround() {
 const random = randomFrom(0.37);
 const rocks = Array.from({ length: 22 }, () => {
  const angle = random() * 6.28, far = 4.5 + random() * 11;
  return piece(new THREE.IcosahedronGeometry(0.2 + random() * 0.5, 0), { color: "#6a5a58", vary: 0.1, position: [Math.cos(angle) * far, 0, Math.sin(angle) * far - 3], scale: [1, 0.6, 1] });
 });
 return merge([
  piece(new THREE.CircleGeometry(40, 32).rotateX(-Math.PI / 2), { color: "#7a6660" }),
  ...rocks,
  piece(box(0.1, 0.62, 0.1), { color: "#3a3434", position: [POST.x, 0, POST.z] }),
  piece(box(0.26, 0.26, 0.12), { color: "#d8cdb8", position: [POST.x, POST.socket - 0.05, POST.z] }),
 ]);
}

const createPlug = () => merge([piece(new THREE.CylinderGeometry(0.075, 0.095, 0.16, 8).rotateX(Math.PI / 2), { color: "#e8e0cc" }), ...[-0.03, 0.03].map((x) => piece(new THREE.BoxGeometry(0.015, 0.03, 0.09), { color: "#a8a8a8", position: [x, 0, -0.12] }))]);

export function createRocketShort(stage) {
 const material = lambert();
 const ship = new THREE.Mesh(createShip(), material);
 const ground = new THREE.Mesh(createGround(), material);
 const plug = new THREE.Mesh(createPlug(), material);
 const stars = starField(0.21);
 const window = new THREE.Mesh(new THREE.CircleGeometry(0.44 * SCALE, 16), new THREE.MeshBasicMaterial());
 window.position.set(0, 4.3 * SCALE, (hullRadius(4.3) + 0.08) * SCALE);
 ship.add(window);
 const puffs = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 1), lambert({ vertexColors: false, color: "#e8e0d8" }), PUFFS);
 const cable = new THREE.InstancedMesh(new THREE.SphereGeometry(0.03, 6, 5), lambert({ vertexColors: false, color: "#2a2426" }), CABLE.links);
 puffs.frustumCulled = cable.frustumCulled = false;
 const group = new THREE.Group();
 group.add(ship, ground, plug, stars, puffs, cable);
 const { astronaut, woody } = stage.cast;
 const { glow } = stage.lights;
 const helper = new THREE.Object3D(), end = new THREE.Vector3(), hand = new THREE.Vector3();

 const scene = (...names) => {
  castOnly(stage, ...names);
  setLights(stage, DUSK);
  ship.position.set(0, 0, 0);
  ship.rotation.set(0, 0, 0);
  window.material.color.set("#2a3038");
  puff(-1);
 };
 // La tos del motor y el humo del despegue: las mismas bolas, a otro ritmo y otro tamaño
 const puff = (time, { spread = 0.5, size = 0.3, life = 1.6 } = {}) => {
  for (let i = 0; i < PUFFS; i++) {
   const t = time - i * 0.07, k = Math.max(0, Math.min(1, t / life)), angle = i * 2.4;
   helper.position.set(Math.cos(angle) * spread * k * 1.6, 0.15 + k * 0.5, Math.sin(angle) * spread * k * 1.6);
   helper.scale.setScalar(t > 0 ? size * Math.sin(k * Math.PI) * (0.7 + (i % 3) * 0.25) + 1e-4 : 1e-4);
   helper.updateMatrix();
   puffs.setMatrixAt(i, helper.matrix);
  }
  puffs.instanceMatrix.needsUpdate = true;
 };
 const cord = (x, y, z) => {
  end.set(x, y, z);
  for (let i = 0; i < CABLE.links; i++) {
   const k = i / (CABLE.links - 1), [fx, fy, fz] = CABLE.from;
   helper.position.set(lerp(fx, end.x, k), Math.max(0.03, lerp(fy, end.y, k) - Math.sin(k * Math.PI) * CABLE.sag), lerp(fz, end.z, k));
   helper.scale.setScalar(1);
   helper.updateMatrix();
   cable.setMatrixAt(i, helper.matrix);
  }
  cable.instanceMatrix.needsUpdate = true;
 };
 // Hasta que Woody lo coge, el enchufe está tirado en el suelo
 const loose = () => {
  plug.position.set(2.7, 0.08, 2.2);
  plug.rotation.set(0, 0.6, 0);
  cord(2.7, 0.06, 2.2);
 };
 const plugged = () => {
  plug.position.set(POST.x, POST.socket + 0.08, POST.z + 0.14);
  plug.rotation.set(0, 0, 0);
  cord(POST.x, POST.socket + 0.08, POST.z + 0.22);
 };
 const cough = (time) => {
  const shake = Math.exp(-Math.max(0, time) * 2.2) * (time > 0 ? 1 : 0);
  ship.rotation.z = Math.sin(time * 38) * 0.02 * shake;
  puff(time);
 };

 const shots = timeline([
  cardShot(stage, 3.2, cards.title),
  [7, (s, k) => {
   scene("astronaut", "woody");
   loose();
   astronaut.place(-1.45, 0, 1.0, 2.2);
   astronaut.chain([["Astro_Idle_Breathe", 0.6], ["Astro_PushButton", 1], ["Astro_LookUp", 1.6], ["Astro_Shrug", 1.2], ["Astro_Idle_LookAround", 5]], s);
   woody.place(2.0, 0, 2.6, -2.4);
   woody.pose("Woody_SitIdle", s);
   cough(s - 1.5);
   look(stage.camera, [lerp(3.4, 2.8, k), 1.5, lerp(7.6, 7.0, k)], [0.1, 1.75, 0]);
  }],
  cardShot(stage, 2.6, cards.push),
  [7, (s) => {
   scene("astronaut", "woody");
   loose();
   const heave = Math.max(0, Math.sin(s * 2.1)) * smooth(0.3, 1.2, s);
   astronaut.place(PUSH.x - 0.28, 0, PUSH.z + 0.1, Math.PI / 2);
   astronaut.root.rotation.order = "YXZ";
   astronaut.root.rotation.x = 0.22 + heave * 0.12;
   astronaut.pose("Astro_Walk", s * 0.8);
   for (const [side, z] of [["L", 0.12], ["R", 0.42]]) astronaut.reach(side, hand.set(-0.56 + heave * 0.06, 1.25, z), 1);
   ship.rotation.z = -heave * 0.05;
   woody.place(2.3, 0, 2.2, -2.0);
   if (s < 3) woody.pose("Woody_HeadTiltLeft", s, false);
   else woody.pose("Woody_HeadTiltRight", s - 3, false);
   look(stage.camera, [2.6, 1.0, 5.6], [-0.15, 1.15, 0.4]);
  }],
  cardShot(stage, 2.8, cards.plug),
  [7, (s, k) => {
   scene("woody");
   const walk = smooth(0.4, 3.9, s), done = s > 4.3;
   woody.place(lerp(3.6, POST.x + 0.12, walk), 0, lerp(3.4, POST.z + 0.95, walk), lerp(-2.5, -3.0, walk));
   woody.chain([["Woody_Trot", 3.9], ["Woody_SniffObject", 0.8], ["Woody_TailWag_Happy", 1]], s);
   if (done) plugged();
   else {
    woody.bone("SOCKET_mouth").getWorldPosition(plug.position);
    plug.rotation.set(0, woody.root.rotation.y + Math.PI, 0);
    cord(plug.position.x, plug.position.y, plug.position.z);
   }
   if (done) {
    window.material.color.set("#ffe2a0");
    glow.intensity = 5 + Math.sin(s * 23) * 1.2;
    glow.position.set(0, 0.4, 1.2);
    cough(s - 4.4);
   }
   look(stage.camera, [lerp(4.6, 4.2, k), 1.15, lerp(4.6, 4.2, k)], [1.2, 0.85, 0.8]);
  }],
  [6.5, (s) => {
   scene("astronaut", "woody");
   const up = Math.max(0, s - 1.1);
   plugged();
   if (up > 0) cord(POST.x + 0.3, 0.05, POST.z + 0.9);
   ship.position.set(Math.sin(s * 30) * 0.015, 0.75 * up * up, 0);
   window.material.color.set("#ffe2a0");
   glow.intensity = 14;
   glow.position.set(0, ship.position.y + 0.1, 0.4);
   puff(s - 0.3, { spread: 2.2, size: 0.95, life: 4.5 });
   astronaut.place(-2.3, 0, 2.2, 2.5);
   astronaut.root.rotation.order = "XYZ";
   astronaut.chain([["Astro_Surprised", 0.8], ["Astro_LookUp", 0.95], ["Astro_GreetWave", 1.7]], s);
   woody.place(-1.3, 0, 2.7, 2.7);
   woody.pose("Woody_TailWag_Slow", s);
   look(stage.camera, [1.6, 0.8, 8.4], [0, 1.6 + Math.min(3.2, ship.position.y * 0.45), 0]);
  }],
  cardShot(stage, 3, cards.missed),
  cardShot(stage, 2.4, cards.end),
 ]);

 return {
  id: "cohete",
  group,
  length: shots.length,
  tint: "#f0e2c8",
  light: 0.7,
  frame: shots.run,
  dispose: () => [ship.geometry, ground.geometry, plug.geometry, material, window.geometry, window.material, puffs.geometry, puffs.material, cable.geometry, cable.material, stars.geometry, stars.material].forEach((one) => one.dispose()),
 };
}

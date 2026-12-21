import * as THREE from "three";
import { CINEMA } from "../../../content/cosmic";
import { lambert, unlit } from "../../../experience/materials";
import { merge, piece, randomFrom } from "../../living/kit/geometry";
import { cardShot, castOnly, lerp, look, setLights, smooth, starField, timeline } from "./stage";

// Corto 6: Woody confunde la luna con su pelota y se la lleva
const { cards } = CINEMA.shorts.luna;
const R = 0.85;
const SKY = { x: 0.4, y: 3.5, z: -5.2 };
const HILL = { r: 30, y: -30 };
const NIGHT = { background: "#0c1226", fog: [10, 40], sky: "#5a6aa0", ground: "#141a26", ambient: 0.75, key: "#c8d8ff", keyFrom: [1, 5, -4], keyPower: 1.1, glow: 14, glowColor: "#fff2cc" };
const DARK = { ...NIGHT, background: "#05070f", ambient: 0.28, keyPower: 0.15, glow: 16 };
const DROP = { gravity: 7, bounce: 0.55 };
const floor = (x, z) => HILL.y + Math.sqrt(HILL.r * HILL.r - x * x - z * z);

function createMoon() {
 const random = randomFrom(0.44);
 const craters = Array.from({ length: 16 }, () => {
  const y = random() * 2 - 1, a = random() * 6.28, flat = Math.sqrt(1 - y * y), r = 0.08 + random() * 0.14;
  const spot = new THREE.Vector3(Math.cos(a) * flat, y, Math.sin(a) * flat);
  const turn = new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), spot));
  return piece(new THREE.CircleGeometry(r, 10), { color: "#b8ac8c", position: spot.multiplyScalar(R * 1.004).toArray(), rotation: [turn.x, turn.y, turn.z] });
 });
 return merge([piece(new THREE.SphereGeometry(R, 24, 16), { color: "#f6ecca" }), ...craters]);
}
// La tirita que le ponen al devolverla
const createPlaster = () => merge([-1, 1].map((side) => piece(new THREE.BoxGeometry(0.7, 0.2, 0.04), { color: "#c8926a", rotation: [0, 0, side * 0.7] })));

// Lo que bota desde «y» hasta quedarse quieta, con el tiempo como única entrada
function bounce(y, time) {
 let left = time, height = y, fall = Math.sqrt((2 * height) / DROP.gravity);
 if (left < fall) return height - 0.5 * DROP.gravity * left * left;
 left -= fall;
 let speed = fall * DROP.gravity * DROP.bounce;
 while (speed > 0.4) {
  const air = (2 * speed) / DROP.gravity;
  if (left < air) return speed * left - 0.5 * DROP.gravity * left * left;
  left -= air;
  speed *= DROP.bounce;
 }
 return 0;
}

export function createMoonShort(stage) {
 const material = lambert(), shine = unlit({ vertexColors: true, fog: false });
 const hill = new THREE.Mesh(merge([piece(new THREE.SphereGeometry(HILL.r, 48, 24, 0, Math.PI * 2, 0, 0.6).translate(0, HILL.y, 0), { color: "#3e5248", vary: 0.06 })]), material);
 const moon = new THREE.Mesh(createMoon(), shine);
 const plaster = new THREE.Mesh(createPlaster(), shine);
 plaster.position.set(0.12, 0.18, R * 0.97);
 moon.add(plaster);
 const stars = starField(0.73);
 const group = new THREE.Group();
 group.add(hill, moon, stars);
 const { astronaut, woody } = stage.cast;
 const { glow } = stage.lights;

 const scene = (lights) => {
  castOnly(stage, "astronaut", "woody");
  setLights(stage, lights);
  plaster.visible = false;
 };
 const moonAt = (x, y, z, turn = 0) => {
  moon.position.set(x, y, z);
  moon.rotation.set(0, 0, turn);
  glow.position.set(x, y + 0.2, z + R + 0.5);
 };
 const stand = (actor, x, z, facing) => actor.place(x, floor(x, z), z, facing);
 // Sentado en la loma, el cuerpo baja lo que levanta la silla del clip
 const seated = (time) => {
  astronaut.place(-0.75, floor(-0.75, 0.6) - 0.42, 0.6, Math.PI);
  astronaut.pose("Astro_SitIdle", time);
 };

 const shots = timeline([
  cardShot(stage, 3.2, cards.title),
  [7, (s, k) => {
   scene(NIGHT);
   moonAt(SKY.x, SKY.y, SKY.z);
   seated(s);
   stand(woody, 0.55, 0.7, Math.PI);
   if (s < 4) woody.pose("Woody_SitIdle", s);
   else woody.pose("Woody_HeadTiltRight", s - 4, false);
   look(stage.camera, [0, 1.0, lerp(6.6, 5.6, k)], [0.1, 1.55, -1]);
  }],
  cardShot(stage, 2.6, cards.ball),
  [5.5, (s) => {
   scene(NIGHT);
   // Con Woody colgado delante, la luz de la luna lo dejaría blanco
   glow.intensity = 2;
   seated(7 + s);
   const run = smooth(0.2, 1.6, s), leap = THREE.MathUtils.clamp((s - 1.6) / 1.2, 0, 1), caught = s > 2.8;
   const x = lerp(0.55, SKY.x, run), z = lerp(0.7, -2.4, run);
   if (!caught) {
    const y = lerp(floor(x, z), SKY.y - R - 0.35, Math.sin((leap * Math.PI) / 2));
    woody.place(x, y, lerp(z, SKY.z + 0.55, leap), Math.PI);
    woody.chain([["Woody_Run", 1.6], ["Woody_JumpUp", 0.45], ["Woody_JumpLoop", 2]], s);
    moonAt(SKY.x, SKY.y, SKY.z);
   } else {
    // Cuelga de ella un momento, y la luna empieza a ceder
    const hang = s - 2.8;
    const give = smooth(0, 2.6, hang) * 0.7;
    moonAt(SKY.x + Math.sin(hang * 9) * 0.05, SKY.y - give, SKY.z, Math.sin(hang * 7) * 0.08);
    woody.place(SKY.x + Math.sin(hang * 9) * 0.12, SKY.y - give - R - 0.35, SKY.z + 0.55, Math.PI);
    woody.pose("Woody_JumpLoop", hang);
   }
   look(stage.camera, [1.9, 1.3, 5.2], [0.2, 2.1, -2.6]);
  }],
  [5, (s) => {
   scene(NIGHT);
   const z = lerp(SKY.z, -1.4, smooth(0, 2.6, s)), ground = floor(SKY.x, z) + R;
   moonAt(SKY.x, ground + bounce(SKY.y - 0.7 - ground, s), z);
   moon.rotation.x = s * 1.4 * (1 - smooth(1.5, 4, s) * 0.5);
   astronaut.place(-1.7, floor(-1.7, 0.4), 0.4, 2.5);
   astronaut.chain([["Astro_Surprised", 0.8], ["Astro_NoHeadshake", 1.2], ["Astro_ScaredMild", 1.5]], s);
   stand(woody, 1.9, -0.6, -1.4);
   woody.pose("Woody_CelebrateGoal", s);
   look(stage.camera, [0.2, 1.7, 6.4], [0.1, 1.3, -1]);
  }],
  cardShot(stage, 2.6, cards.dark),
  [7, (s, k) => {
   scene(DARK);
   const x = lerp(-4.2, 4.4, k), z = -0.6;
   moonAt(x, floor(x, z) + R, z, -x / R);
   stand(woody, x - R - 0.55, z + 0.1, Math.PI / 2);
   woody.pose("Woody_Trot", s);
   const behind = x - 3.0;
   stand(astronaut, behind, z + 0.3, Math.PI / 2);
   astronaut.pose("Astro_Run", s);
   look(stage.camera, [x * 0.55, 1.5, 6.8], [x * 0.75 - 0.5, 1.0, -0.6]);
  }],
  cardShot(stage, 2.8, cards.back),
  [6, (s, k) => {
   scene(NIGHT);
   moonAt(SKY.x, SKY.y, SKY.z, Math.sin(s * 0.8) * 0.03);
   plaster.visible = true;
   seated(s);
   stand(woody, 0.55, 0.7, Math.PI + 0.25);
   woody.pose("Woody_TailWag_Happy", s);
   look(stage.camera, [0, lerp(1.0, 1.25, k), lerp(5.6, 6.8, k)], [0.1, 1.6, -1]);
  }],
  cardShot(stage, 2.4, cards.end),
 ]);

 return {
  id: "luna",
  group,
  length: shots.length,
  tint: "#cfd8f4",
  light: 0.6,
  frame: shots.run,
  dispose: () => [hill.geometry, moon.geometry, plaster.geometry, material, shine, stars.geometry, stars.material].forEach((one) => one.dispose()),
 };
}

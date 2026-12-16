import * as THREE from "three";
import { lambert } from "../../../experience/materials";
import { merge } from "../../living/kit/geometry";
import { OFFICE_ROOM, createBone, createOfficeFurniture, createOfficeWalls, createOrange } from "../winks/models";
import { castOnly, lerp, look, setLights, smooth, timeline } from "./stage";

// Corto 4: un despacho en penumbra con la lámpara encima; el alien le ofrece un hueso a Woody y una naranja rueda por la mesa
const ROOM = { width: 5, depth: 4.5 };
const DESK = { top: OFFICE_ROOM.desk, z: OFFICE_ROOM.at };
const BOSS = { z: -1.25, y: 0.2 };
const DOG = { from: 0.95, to: 0.55 };
const ORANGE = { from: -0.82, to: 0.93, start: 0.6, roll: 3.2, r: 0.065 };
const GIVE = { raise: [0.5, 2.6], take: 4.9 };
const DARK = { background: "#050302", fog: [4, 11], sky: "#806048", ground: "#100804", ambient: 0.45, key: "#8aa0c0", keyFrom: [-3, 2.5, 2], keyPower: 0.35, lamp: 60, lampColor: "#ffc880", glow: 2.2, glowColor: "#ffb060" };

export function createOffice(stage) {
 const walls = new THREE.Mesh(createOfficeWalls(ROOM), lambert({ color: "#6a4434" }));
 const furniture = new THREE.Mesh(createOfficeFurniture(ROOM), lambert());
 const material = lambert();
 const bone = new THREE.Mesh(createBone(), material);
 const orange = new THREE.Mesh(merge([createOrange()]), material);
 const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.07, 8, 6), new THREE.MeshBasicMaterial({ color: "#ffe2b0" }));
 bulb.position.set(0, 1.94, DESK.z);
 const group = new THREE.Group();
 group.add(walls, furniture, bone, orange, bulb);
 const { alien, woody } = stage.cast;
 const { lamp, glow } = stage.lights;

 const light = () => {
  setLights(stage, DARK);
  lamp.position.set(0, 1.9, DESK.z);
  lamp.target.position.set(0, 0, DESK.z + 0.1);
  glow.position.set(0.4, 1.2, 1.6);
 };
 const boss = (time, offer) => {
  alien.place(0, BOSS.y + Math.sin(time * 0.8) * 0.02, BOSS.z, 0);
  alien.parts.body.rotation.z = Math.sin(time * 0.5) * 0.02;
  alien.parts.decor.rotation.y = time * 0.3;
  alien.parts.arm.rotation.set(1.3 * offer, 0, -0.2 * offer);
 };
 const dog = (step) => woody.place(0.05, 0, lerp(DOG.from, DOG.to, step), Math.PI);
 const rolling = (time) => {
  const t = Math.max(0, time - ORANGE.start), k = Math.min(1, t / ORANGE.roll);
  const x = lerp(ORANGE.from, ORANGE.to, k * (2 - k));
  const off = Math.max(0, t - ORANGE.roll);
  orange.position.set(x + off * 0.5, DESK.top + ORANGE.r - Math.min(DESK.top, 4.9 * off * off), DESK.z + 0.15);
  orange.rotation.set(0, 0, -(x - ORANGE.from) / ORANGE.r);
 };
 const settle = () => {
  orange.position.set(1.25, ORANGE.r, DESK.z + 0.35);
  orange.rotation.set(0, 0, -20);
 };
 const held = () => {
  woody.bone("SOCKET_mouth").getWorldPosition(bone.position);
  woody.bone("SOCKET_mouth").getWorldQuaternion(bone.quaternion);
 };
 const offered = () => {
  alien.hand(bone.position);
  bone.rotation.set(0, Math.PI / 2, 0);
 };

 const shots = timeline([
  [8, (s, k) => {
   light();
   castOnly(stage, "alien");
   boss(s, 0);
   orange.position.set(ORANGE.from, DESK.top + ORANGE.r, DESK.z + 0.15);
   bone.visible = false;
   look(stage.camera, [0, lerp(1.35, 1.45, k), lerp(3.8, 1.7, smooth(0, 1, k))], [0, 1.3, BOSS.z]);
  }],
  [5, (s) => {
   light();
   castOnly(stage, "alien", "woody");
   boss(8 + s, 0);
   dog(0);
   woody.pose(s < 2.5 ? "Woody_SitIdle" : "Woody_HeadTiltLeft", s < 2.5 ? s : s - 2.5, s < 2.5);
   look(stage.camera, [-0.8, 2.1, -1.6], [0, 0.35, DOG.from]);
  }],
  [7, (s) => {
   light();
   castOnly(stage, "alien", "woody");
   boss(13 + s, smooth(GIVE.raise[0], GIVE.raise[1], s) * (1 - smooth(GIVE.take + 0.3, GIVE.take + 1.4, s)));
   dog(smooth(2.6, 4.6, s));
   bone.visible = true;
   if (s < GIVE.take) {
    woody.chain([["Woody_SitIdle", 2.6], ["Woody_StandUp", 0.67], ["Woody_Walk", 1.4], ["Woody_SniffObject", 2]], s);
    offered();
   } else {
    woody.pose("Woody_TailWag_Happy", s - GIVE.take);
    held();
   }
   look(stage.camera, [2.3, 1.05, 1], [0, 0.8, -0.2]);
  }],
  [5, (s) => {
   light();
   castOnly(stage, "alien");
   boss(20 + s, 0);
   bone.visible = false;
   rolling(s);
   look(stage.camera, [0.5, 1.05, 0.95], [0.25, 0.82, DESK.z]);
  }],
  [4, (s, k) => {
   light();
   castOnly(stage, "alien", "woody");
   boss(25 + s, 0);
   woody.place(0.05, 0, DOG.to, Math.PI - 0.4);
   woody.pose("Woody_SitIdle", s);
   bone.visible = true;
   held();
   settle();
   look(stage.camera, [lerp(-1.75, -1.6, k), 1.6, 1.85], [0, 0.9, -0.6]);
  }],
 ]);

 return {
  id: "despacho",
  group,
  length: shots.length,
  tint: "#f0b878",
  light: 0.35,
  frame: shots.run,
  dispose: () => [walls.geometry, walls.material, furniture.geometry, furniture.material, bone.geometry, orange.geometry, material, bulb.geometry, bulb.material].forEach((one) => one.dispose()),
 };
}

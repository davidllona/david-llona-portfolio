import * as THREE from "three";
import { attribute, fract, positionLocal, vec3 } from "three/tsl";
import { MeshBasicNodeMaterial } from "three/webgpu";
import { lambert } from "../../../experience/materials";
import { uniforms } from "../../../experience/theme";
import { merge, piece, randomFrom } from "../../living/kit/geometry";
import { castOnly, lerp, look, setLights, smooth, timeline } from "./stage";

// Corto 3: el astronauta sale reptando de un túnel, se pone de pie bajo la lluvia y abre los brazos
const PIPE = { r: 0.78, length: 11 };
// Solo fuera: dentro del túnel no llueve
const DROPS = { count: 1400, box: [14, 9, 9], center: [0, 0, 4.8], fall: 0.85 };
const STRIKES = [2.6, 6.2, 13.4, 19.6, 22.1, 27];
const NIGHT = { background: "#0a1018", fog: [6, 24], sky: "#7a90b8", ground: "#10141c", ambient: 0.5, key: "#b8ccff", keyFrom: [-3, 6, 5], keyPower: 0.6, glow: 0, glowColor: "#c8dcff" };
const box = (w, h, d) => new THREE.BoxGeometry(w, h, d).translate(0, h / 2, 0);

function createSet() {
 const pipe = piece(new THREE.CylinderGeometry(PIPE.r, PIPE.r, PIPE.length, 14, 1, true).rotateX(Math.PI / 2).translate(0, PIPE.r, -PIPE.length / 2), { color: "#6a645a", jitter: 0.02 });
 const lip = piece(new THREE.TorusGeometry(PIPE.r + 0.06, 0.08, 6, 16).translate(0, PIPE.r, 0.02), { color: "#7a7468" });
 const wall = [-1, 1].map((side) => piece(box(6, 3.2, 1.2), { color: "#3a3630", jitter: 0.08, seed: side, position: [side * (3 + PIPE.r + 0.05), 0, -0.6] }));
 const top = piece(box(PIPE.r * 2 + 0.2, 3.2 - PIPE.r * 2 - 0.1, 1.2), { color: "#3a3630", jitter: 0.05, position: [0, PIPE.r * 2 + 0.1, -0.6] });
 const ground = piece(box(40, 0.02, 30).translate(0, -0.02, 10), { color: "#2a2620" });
 const puddles = [[1.4, 2.4, 1.2], [-1.6, 4.2, 0.9], [0.4, 5.6, 1.4]].map(([x, z, r]) => piece(new THREE.CylinderGeometry(r, r, 0.01, 12), { color: "#4a5870", position: [x, 0.005, z] }));
 return merge([pipe, lip, ...wall, top, ground, ...puddles]);
}

// Cada gota es una raya que cae y vuelve a empezar arriba; las cuentas van en el sombreador
function createRain() {
 const random = randomFrom(0.83), parts = [], spots = [];
 const [width, height, depth] = DROPS.box;
 for (let i = 0; i < DROPS.count; i++) {
  const drop = piece(new THREE.BoxGeometry(0.009, 0.32, 0.009));
  const spot = [DROPS.center[0] + (random() - 0.5) * width, DROPS.center[2] + (random() - 0.5) * depth, random()];
  parts.push(drop);
  spots.push(...Array.from({ length: drop.attributes.position.count }, () => spot).flat());
 }
 const geometry = merge(parts);
 geometry.setAttribute("spot", new THREE.Float32BufferAttribute(spots, 3));
 const material = new MeshBasicNodeMaterial({ transparent: true, opacity: 0.35, depthWrite: false });
 const spot = attribute("spot", "vec3");
 material.positionNode = positionLocal.add(vec3(spot.x, fract(spot.z.sub(uniforms.uTime.mul(DROPS.fall))).mul(height), spot.y));
 material.colorNode = vec3(0.75, 0.82, 0.95);
 const mesh = new THREE.Mesh(geometry, material);
 mesh.frustumCulled = false;
 return mesh;
}

const flashAt = (time) => STRIKES.reduce((sum, at) => sum + (time > at ? Math.exp(-(time - at) * 9) * (1 + Math.sin((time - at) * 60) * 0.4) : 0), 0);

export function createRainShort(stage) {
 const material = lambert();
 const set = new THREE.Mesh(createSet(), material);
 const rain = createRain();
 const group = new THREE.Group();
 group.add(set, rain);
 const { astronaut } = stage.cast;
 const sky = new THREE.Color(), left = new THREE.Vector3(), right = new THREE.Vector3();
 // Dentro del túnel solo llega el resplandor de la boca
 const light = (time, inside = false) => {
  const flash = Math.min(1.5, flashAt(time));
  setLights(stage, inside ? { ...NIGHT, keyPower: 0.2, glow: 1.2 + flash * 8 } : { ...NIGHT, keyPower: NIGHT.keyPower + flash * 3, ambient: NIGHT.ambient + flash * 0.8 });
  stage.scene.background.copy(sky.set(NIGHT.background).lerp(new THREE.Color("#8aa0c8"), Math.min(1, flash * 0.6)));
  stage.scene.fog.color.copy(stage.scene.background);
 };
 const crawl = (time) => {
  const z = Math.min(0.9, -7.5 + 0.72 * time + Math.sin(time * 4.5) * 0.05);
  astronaut.place(0, 0.08, z, 0);
  astronaut.root.rotation.x = 0.5;
  astronaut.pose("Astro_CrouchIdle", time * 0.8);
  return z;
 };
 // Los brazos se abren hacia los lados y un poco hacia arriba, con la cara al cielo
 const open = (amount) => {
  if (amount <= 0) return;
  astronaut.at("UpperArm_L", left).add(new THREE.Vector3(0.75, 0.3, 0.1));
  astronaut.at("UpperArm_R", right).add(new THREE.Vector3(-0.75, 0.3, 0.1));
  astronaut.reach("L", left, amount);
  astronaut.reach("R", right, amount);
 };
 const standing = (time, arms) => {
  astronaut.place(0, 0, 2.6, 0);
  astronaut.root.rotation.x = 0;
  astronaut.pose("Astro_LookUp", 0.3 + arms * 0.25, false);
  open(arms);
 };

 const shots = timeline([
  [8, (s, k) => {
   light(s, true);
   castOnly(stage, "astronaut");
   crawl(s);
   stage.lights.glow.position.set(0, 1.2, 1.5);
   look(stage.camera, [0.25, 0.75, lerp(2.4, 1.6, k)], [0, 0.6, -6]);
  }],
  [7, (s, k) => {
   const time = 8 + s;
   light(time);
   castOnly(stage, "astronaut");
   if (s < 2.2) crawl(time);
   else {
    astronaut.place(0, 0, lerp(0.9, 2.6, smooth(2.8, 6.5, s)), 0);
    astronaut.root.rotation.x = 0;
    astronaut.chain([["Astro_StandUp", 0.4], ["Astro_Idle_Breathe", 0.4], ["Astro_Walk", 3]], s - 2.2);
   }
   look(stage.camera, [lerp(4.8, 4.2, k), 1.5, lerp(4.4, 4.8, k)], [0, 0.9, 1]);
  }],
  [10, (s) => {
   light(15 + s);
   castOnly(stage, "astronaut");
   standing(15 + s, smooth(1.5, 7, s));
   look(stage.camera, [0.5, 0.35, 5.4], [0, 2.1, 2.4]);
  }],
  [6, (s, k) => {
   light(25 + s);
   castOnly(stage, "astronaut");
   standing(25 + s, 1);
   look(stage.camera, [0, lerp(2.2, 7.5, smooth(0, 1, k)), lerp(7, 9.5, k)], [0, 1, 2.6]);
  }],
 ]);

 return {
  id: "lluvia",
  group,
  length: shots.length,
  tint: "#a8c0ff",
  light: 0.55,
  frame: shots.run,
  dispose: () => [set.geometry, material, rain.geometry, rain.material].forEach((one) => one.dispose()),
 };
}

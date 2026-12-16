import * as THREE from "three";
import { attribute, cameraPosition, float, max, mix, normalize, positionLocal, positionWorld, pow, sin, smoothstep, uniform, vec3 } from "three/tsl";
import { MeshBasicNodeMaterial } from "three/webgpu";
import { lambert } from "../../../experience/materials";
import { uniforms } from "../../../experience/theme";
import { merge, piece, randomFrom } from "../../living/kit/geometry";
import { castOnly, look, setLights, timeline } from "./stage";

// Corto 2: una mano roza las espigas a contraluz dorado
// Tupido junto al camino del astronauta y más claro lejos, donde la niebla ya lo tapa
const FIELD = { left: -5, right: 6, near: 7, far: -14, dense: [-1.5, 2.5], spacing: [0.2, 0.36] };
const WALK = { from: 3, speed: 0.42, stride: 0.77 };
const HAND = { side: 0.42, height: 0.95, reach: 0.5 };
const SUN = new THREE.Vector3(0.05, 0.07, -1).normalize();
const GOLD = { background: "#c8803c", fog: [10, 34], sky: "#ffc070", ground: "#4a2a10", ambient: 0.9, key: "#ffd890", keyFrom: [SUN.x * 10, SUN.y * 10, SUN.z * 10], keyPower: 2.4 };

function createStalks() {
 const random = randomFrom(0.27), parts = [], roots = [];
 for (let x = FIELD.left; x < FIELD.right; ) {
  const spacing = x > FIELD.dense[0] && x < FIELD.dense[1] ? FIELD.spacing[0] : FIELD.spacing[1];
  for (let z = FIELD.far; z < FIELD.near; z += spacing) {
   const at = [x + (random() - 0.5) * spacing, z + (random() - 0.5) * spacing];
   const tall = 0.85 + random() * 0.25, phase = random() * 6.3;
   const stem = piece(new THREE.CylinderGeometry(0.006, 0.012, tall, 3, 1, true).translate(at[0], tall / 2, at[1]), { bottom: "#5a4018", top: "#c89a48" });
   const ear = piece(new THREE.OctahedronGeometry(0.022, 0).scale(1, 3.4, 1).translate(at[0], tall + 0.05, at[1]), { color: "#f0c060", vary: 0.1, seed: x * z });
   for (const one of [stem, ear]) {
    parts.push(one);
    roots.push(...Array.from({ length: one.attributes.position.count }, () => [...at, phase]).flat());
   }
  }
  x += spacing;
 }
 const geometry = merge(parts);
 geometry.setAttribute("root", new THREE.Float32BufferAttribute(roots, 3));
 return geometry;
}

// Se mecen con el viento y se apartan de la mano que pasa
function createWheatMaterial(hand) {
 const material = lambert();
 const root = attribute("root", "vec3");
 const bend = pow(positionLocal.y, 2);
 const wind = sin(uniforms.uTime.mul(1.5).add(root.z).sub(root.x.mul(0.5))).mul(0.05).add(0.03);
 const away = positionLocal.xz.sub(hand.xz);
 const push = smoothstep(HAND.reach, 0, away.length()).mul(smoothstep(0.3, 0.9, hand.y));
 const shove = normalize(away.add(0.0001)).mul(push.mul(0.22));
 material.positionNode = positionLocal.add(vec3(wind.add(shove.x), 0, wind.mul(0.6).add(shove.y)).mul(bend));
 return material;
}

// El cielo lleva el sol: blanco en el centro, oro alrededor y más oscuro arriba
function createSky() {
 const material = new MeshBasicNodeMaterial({ side: THREE.BackSide, fog: false, depthWrite: false });
 const dir = normalize(positionWorld.sub(cameraPosition));
 const sun = max(dir.dot(vec3(SUN.x, SUN.y, SUN.z)), 0);
 const sky = mix(vec3(0.8, 0.46, 0.18), vec3(0.2, 0.11, 0.14), smoothstep(0.02, 0.5, dir.y));
 material.colorNode = sky.add(vec3(1.0, 0.8, 0.45).mul(pow(sun, float(24)).mul(0.9))).add(vec3(1, 0.97, 0.85).mul(smoothstep(0.9984, 0.9992, sun).mul(1.6)));
 return new THREE.Mesh(new THREE.SphereGeometry(80, 24, 12), material);
}

export function createWheat(stage) {
 const hand = uniform(new THREE.Vector3(0, -10, 0));
 const material = createWheatMaterial(hand);
 const stalks = new THREE.Mesh(createStalks(), material);
 const soil = new THREE.Mesh(merge([piece(new THREE.BoxGeometry(80, 0.02, 80).translate(0, -0.01, -20), { color: "#6a4418" })]), lambert());
 const sky = createSky();
 const group = new THREE.Group();
 group.add(stalks, soil, sky);
 const { astronaut } = stage.cast;
 const palm = new THREE.Vector3();
 const z = (time) => WALK.from - WALK.speed * time;
 const walk = (time) => {
  const at = z(time);
  castOnly(stage, "astronaut");
  setLights(stage, GOLD);
  astronaut.place(0, 0, at, Math.PI);
  astronaut.pose("Astro_Walk", (WALK.speed * time) / WALK.stride);
  palm.set(HAND.side, HAND.height + Math.sin(time * 2.1) * 0.03, at - 0.15);
  astronaut.reach("R", palm, 1);
  astronaut.at("Hand_R", hand.value);
  return at;
 };

 const shots = timeline([
  [7, (s, k) => {
   const at = walk(s);
   look(stage.camera, [1.4, 1.0 + k * 0.1, at + 4.5], [0.2, 1.4, at - 20]);
  }],
  [9, (s) => {
   const at = walk(7 + s);
   look(stage.camera, [1.5, 1.35, at - 0.1], [HAND.side, 0.9, at - 0.3]);
  }],
  [5, (s, k) => {
   const at = walk(16 + s);
   look(stage.camera, [0.98 - k * 0.08, 1, at + 0.45], [HAND.side, 0.92, at - 0.3]);
  }],
  [6, (s, k) => {
   const at = walk(21 + s);
   look(stage.camera, [-2.2, 0.75 + k * 0.3, at + 5.5], [0, 1.6, at - 30]);
  }],
 ]);

 return {
  id: "trigo",
  group,
  length: shots.length,
  tint: "#ffd890",
  light: 1.2,
  frame: (time) => {
   shots.run(time);
   sky.position.copy(stage.camera.position);
  },
  dispose: () => [stalks.geometry, material, soil.geometry, soil.material, sky.geometry, sky.material].forEach((one) => one.dispose()),
 };
}

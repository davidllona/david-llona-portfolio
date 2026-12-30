import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { useGLTF } from "@react-three/drei";
import { useFrame } from "@react-three/fiber";
import { attribute, float, mix, vec3 } from "three/tsl";
import { MeshBasicNodeMaterial } from "three/webgpu";
import { taleCard } from "../../content/cards";
import { CLOCK, STORY } from "../../content/twisted";
import { TOOLBOX, TOOLBOX_TITLE } from "../../content/tools";
import { withSeeThrough } from "../../experience/environment/seeThrough";
import { useInteractable } from "../../experience/interact";
import { addWarmSource } from "../../experience/lightSources";
import { lambert, unlit } from "../../experience/materials";
import { emit } from "../../experience/state";
import { createGlowTexture } from "../../experience/textures";
import { registerGlow, uniforms } from "../../experience/theme";
import { clockwork, GEAR_IN, SPIN_AT } from "./clockwork";
import { Smoke } from "./Details";
import { quest } from "../../game/moonQuest";
import { Greenhouse } from "./Greenhouse";
import { BUILDINGS, HOUSE, QUEST_STOPS, STORY_DOOR, ground, siteFloor } from "./layout";
import { frosted, glass, moonlit, pool, solid } from "./materials";
import { STONE, WARM, createGear } from "./models";
import { Door } from "./Door";
import { TOWER, createTower } from "./tower";
import { Halos } from "../living/props/Halos";
import { merge, piece } from "../../kit/geometry";
import { clock } from "../../game/clock";
import { MIDNIGHT, ease, midnight } from "./midnightClock";

const url = (site) => (site.from === "living" ? `/models/living/buildings/${site.model}.glb` : `/models/twisted/${site.model}.glb`);
const GLASS_RGB = [1.0, 0.82, 0.5];
const GLASS = vec3(...GLASS_RGB);

function createNightMaterial(veil = 1, saturation = 0.42) {
 const material = lambert({ side: THREE.DoubleSide });
 const tone = attribute("color", "vec3");
 const window = float(1).sub(tone.sub(GLASS).length().mul(30).clamp(0, 1));
 const grey = tone.dot(vec3(0.3, 0.5, 0.2));
 const night = mix(tone, mix(vec3(grey), tone, saturation).mul(vec3(0.76, 0.68, 0.98)).mul(0.95), veil);
 material.colorNode = mix(night, vec3(0.05, 0.03, 0.02), window);
 // Con la luna a la espalda la lambert quedaría en negro: el mismo relleno de luna que la torre y los riscos
 moonlit(material, 0.2, 0.22);
 material.emissiveNode = material.emissiveNode.add(frosted(vec3(1.25, 0.82, 0.4)).mul(window).mul(uniforms.uGlow));
 return withSeeThrough(material, { whole: true });
}

function useConverted(site) {
 const { scene } = useGLTF(url(site));
 const geometry = useMemo(() => {
  let source = null;
  scene.traverse((node) => node.isMesh && (source = node.geometry));
  const made = new THREE.BufferGeometry();
  made.setAttribute("position", source.attributes.position);
  made.setIndex(source.index);
  const from = source.attributes.color;
  const colors = new Float32Array(from.count * 3);
  const recolor = RECOLOR[site.model], tone = new THREE.Color();
  for (let i = 0; i < from.count; i++) {
   if (recolor) recolor(from.getX(i), from.getY(i), from.getZ(i), source.attributes.position.getY(i), tone).toArray(colors, i * 3);
   else colors.set([from.getX(i), from.getY(i), from.getZ(i)], i * 3);
  }
  made.setAttribute("color", new THREE.BufferAttribute(colors, 3));
  made.computeVertexNormals();
  made.computeBoundingSphere();
  return made;
 }, [scene, site.model]);
 useEffect(() => () => geometry.dispose(), [geometry]);
 return geometry;
}

function Building({ name, site, material, children }) {
 const geometry = useConverted(site);
 return (
  <group name={name} userData={{ rests: 0, sink: site.sink }} position={[site.x, siteFloor(site), site.z]} rotation-y={site.turn}>
   <mesh geometry={geometry} material={material} scale={site.size} castShadow receiveShadow />
   {children}
  </group>
 );
}

const LEAN = [-0.035, 0, 0.05];
const STOPPED = 10 + 10 / 60;
function Tower({ site }) {
 const model = useMemo(createTower, []);
 const hands = useRef([]);
 const cogs = useRef([]);
 const lit = useMemo(() => {
  const dial = unlit({ toneMapped: false });
  dial.colorNode = vec3(1.0, 0.8, 0.5).mul(clockwork.dial);
  const stone = moonlit(solid({ side: THREE.DoubleSide }), 0.05, 0.18), slate = moonlit(solid({ side: THREE.DoubleSide }), 0.16, 0.6);
  const map = createGlowTexture();
  const flare = (color) => new MeshBasicNodeMaterial({ map, color, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, fog: false });
  const windows = flare("#ffa24e"), dials = flare("#ffc27a");
  dials.opacityNode = clockwork.glow.mul(0.34);
  const stop = registerGlow(windows, 0, 0.5, "opacity");
  return { warm: glass(WARM), dial, spill: pool("#ff9a3c", 0.55), stone, slate, windows, dials, map: { dispose: () => (stop(), map.dispose()) } };
 }, []);
 const handGeometry = useMemo(() => {
  const r = TOWER.clockR;
  const blade = (length, width) => new THREE.BoxGeometry(width, length, 0.05).translate(0, length / 2 - width, 0);
  return { hour: blade(r * 0.55, r * 0.1), minute: blade(r * 0.84, r * 0.065), pin: new THREE.CylinderGeometry(r * 0.08, r * 0.08, 0.08, 8).rotateX(Math.PI / 2) };
 }, []);
 const handMaterial = useMemo(() => new THREE.MeshBasicMaterial({ color: "#1b1228" }), []);
 const cog = useMemo(() => createGear(9), []);
 const pinion = useMemo(() => createGear(7), []);
 const wheels = useRef([]);
 const y = siteFloor(site);
 const placed = useMemo(() => {
  const lean = new THREE.Euler(...LEAN), up = new THREE.Vector3(0, 1, 0);
  const toWorld = (at) => new THREE.Vector3(...at).applyEuler(lean).applyAxisAngle(up, site.turn).add(new THREE.Vector3(site.x, y, site.z)).toArray();
  const door = toWorld([0.3, 0, 3.1]);
  return {
   dial: toWorld(model.faces[0].position),
   door,
   lamp: toWorld([1.02, 2.8, 2.5]),
   lantern: [toWorld(model.lamp)],
  };
 }, [model, site, y]);
 const dialLight = useRef(null);
 useEffect(() => {
  const dial = addWarmSource({ x: placed.dial[0], y: placed.dial[1] - 1.2, z: placed.dial[2] + 1.4, power: 0, reach: 9, flicker: 0.02, color: "#ffc27a" });
  dialLight.current = dial.source;
  const stop = [addWarmSource({ x: placed.lamp[0], y: placed.lamp[1], z: placed.lamp[2], power: 1.0, reach: 7.5, flicker: 0.06, color: "#ffa552" }), dial];
  return () => stop.forEach((off) => off());
 }, [placed]);
 useEffect(
  () => () => {
   [model.body, model.door.leaf, model.roof, model.warm, model.dial, model.glow.warm, model.glow.dial, cog, pinion, ...Object.values(handGeometry)].forEach((one) => one.dispose());
   Object.values(lit).forEach((one) => one.dispose());
   handMaterial.dispose();
  },
  [model, lit, handGeometry, handMaterial, cog, pinion],
 );
 const plane = useMemo(() => new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), []);
 useEffect(() => () => plane.dispose(), [plane]);
 useFrame(({ clock: time }) => {
  const t = clockwork.update();
  const { hour } = clock();
  const angles = (h) => [((h % 12) / 12) * Math.PI * 2, (h % 1) * Math.PI * 2];
  const [stoppedHours, stoppedMinutes] = angles(STOPPED), [realHours, realMinutes] = angles(hour);
  const k = Math.min(1, Math.max(0, (t - 3.0) / 2.2)), run = k * k * (3 - 2 * k);
  const forward = (from, to) => from + ((((to - from) % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2)) * run;
  let hours = run >= 1 ? realHours : forward(stoppedHours, realHours);
  let minute = run >= 1 ? realMinutes : forward(stoppedMinutes, realMinutes) + (run > 0 ? Math.PI * 4 * run : 0);
  const wound = Math.max(midnight.toll, midnight.phase === "idle" ? 0 : midnight.phase === "winding" ? ease(Math.min(1, midnight.t / MIDNIGHT.wind)) : midnight.phase === "striking" ? 1 : 1 - ease(Math.min(1, midnight.t / MIDNIGHT.settle)));
  if (wound > 0) {
   // La aguja larga da doce vueltas por cada una de la corta: así las dos llegan juntas a las doce
   const toTwelve = Math.PI * 2 - (((hours % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2));
   hours += toTwelve * wound;
   minute += toTwelve * 12 * wound;
  }
  for (const face of hands.current) {
   if (face?.hour) face.hour.rotation.z = -hours;
   if (face?.minute) face.minute.rotation.z = -minute;
  }
  if (dialLight.current) dialLight.current.power = 0.8 * clockwork.level;
  const spinning = t > SPIN_AT ? Math.min(1, (t - SPIN_AT) / 0.8) : 0;
  const turn = (one, i) => one.dir * time.elapsedTime * 0.7 * (0.34 / one.r) * spinning + i * 0.37;
  model.gears.forEach((one, i) => wheels.current[i] && (wheels.current[i].rotation.z = turn(one, i + 4)));
  model.slots.forEach((one, i) => {
   const mesh = cogs.current[i], r = one.r;
   if (!mesh) return;
   const into = Math.min(1, Math.max(0, (t - GEAR_IN(i)) / 0.45));
   const pop = into <= 0 ? 0 : into < 1 ? 1 + Math.sin(into * Math.PI) * 0.35 * (1 - into) - (1 - into) ** 2 : 1;
   mesh.visible = pop > 0.001;
   mesh.scale.setScalar(Math.max(0.001, pop) * r);
   mesh.rotation.z = turn(one, i);
  });
  if (import.meta.env.DEV) window.__world.towerClock = { hour, hourAngle: hours, minuteAngle: minute, running: quest.running(), level: clockwork.level, sequence: t, cogs: cogs.current.filter((mesh) => mesh?.visible).length };
 });
 return (
  <>
   <group name="torre" userData={{ rests: 0 }} position={[site.x, y, site.z]} rotation-y={site.turn}>
    <group rotation={LEAN}>
     <mesh name="torre: piedra, tejado y buhardillas" geometry={model.body} material={lit.stone} castShadow receiveShadow />
     <Door name="puerta de la torre" door={model.door}>
      <mesh geometry={model.door.leaf} material={lit.stone} castShadow receiveShadow />
     </Door>
     <mesh name="tejado de la torre" geometry={model.roof} material={lit.slate} castShadow receiveShadow />
     <mesh name="resplandor de las ventanas de la torre" geometry={model.glow.warm} material={lit.windows} renderOrder={3} />
     <mesh name="halo de las esferas" geometry={model.glow.dial} material={lit.dials} renderOrder={3} />
     <mesh geometry={model.warm} material={lit.warm.material} />
     <mesh name="esferas del reloj" geometry={model.dial} material={lit.dial} />
     {model.faces.map((face, i) => (
      <group key={i} position={face.position} rotation-y={face.yaw}>
       <mesh ref={(node) => ((hands.current[i] ??= {}).hour = node)} name="aguja de las horas" geometry={handGeometry.hour} material={handMaterial} position-z={0.02} />
       <mesh ref={(node) => ((hands.current[i] ??= {}).minute = node)} name="aguja de los minutos" geometry={handGeometry.minute} material={handMaterial} position-z={0.05} />
       <mesh geometry={handGeometry.pin} material={handMaterial} position-z={0.06} />
      </group>
     ))}
     {model.slots.map((one, i) => (
      <mesh key={i} ref={(node) => (cogs.current[i] = node)} name="engranaje de la torre" geometry={cog} material={lit.stone} position={one.at} castShadow />
     ))}
     {model.gears.map((one, i) => (
      <mesh key={i} ref={(node) => (wheels.current[i] = node)} name="maquinaria de la torre" geometry={one.teeth === 7 ? pinion : cog} material={lit.stone} position={one.at} scale={one.r} castShadow />
     ))}
    </group>
   </group>
   <mesh geometry={plane} material={lit.spill.material} position={[placed.door[0], ground(placed.door[0], placed.door[2]) + 0.07, placed.door[2]]} scale={4.4} renderOrder={2} />
   <Halos points={placed.lantern} size={0.9} color="#ffa24e" night={0.42} />
  </>
 );
}

const mixed = (a, b, t) => a.clone().lerp(b, Math.min(1, Math.max(0, t)));
const OBS_TONES = { stone: new THREE.Color("#9a96b2"), stoneDark: new THREE.Color("#6f6b88"), band: new THREE.Color("#3d3a55"), copper: new THREE.Color("#4aa08e"), copperLight: new THREE.Color("#8fd6bd"), brass: new THREE.Color("#d2a044"), brassLight: new THREE.Color("#e2bb62") };
// La casa sobre tronco trae marrones y grises de su textura; con el velo de la noche quedaría negra
const TRUNK_HOUSE = [
 { from: [0.83, 0.83, 0.82], low: "#8d86a8", high: "#c4b2c8" },
 { from: [0.28, 0.12, 0.04], low: "#4a3550", high: "#4a3550" },
 { from: [0.45, 0.28, 0.12], low: "#6e5878", high: "#8a6a62" },
 { from: [0.46, 0.3, 0.14], low: "#7c6170", high: "#a07a64" },
 { from: [0.46, 0.46, 0.46], low: "#5a6290", high: "#5a6290" },
 { from: [0.34, 0.34, 0.34], low: "#414873", high: "#414873" },
].map((one) => ({ ...one, low: new THREE.Color(one.low), high: new THREE.Color(one.high) }));
const TRUNK_TOP = 0.42;
const RECOLOR = {
 "casa-tronco": (r, g, b, y, out) => {
  const near = TRUNK_HOUSE.reduce((best, one) => (Math.hypot(r - one.from[0], g - one.from[1], b - one.from[2]) < Math.hypot(r - best.from[0], g - best.from[1], b - best.from[2]) ? one : best));
  return out.copy(y < TRUNK_TOP ? near.low : near.high);
 },
 observatorio: (r, g, b, y, out) => {
  const T = OBS_TONES;
  if (Math.abs(r - GLASS_RGB[0]) + Math.abs(g - GLASS_RGB[1]) + Math.abs(b - GLASS_RGB[2]) < 0.04) return out.setRGB(r, g, b);
  if (r > 0.75 && g < 0.5) return out.copy(T.stone);
  if (r > 0.4 && g < 0.3) return out.copy(T.stoneDark);
  if (Math.abs(r - g) < 0.08 && r > 0.4 && r < 0.75) return out.copy(mixed(T.copper, T.copperLight, (y - 0.7) / 0.34));
  if (r > 0.85 && g > 0.85) return out.copy(T.brassLight);
  if (r < 0.2 && g < 0.2 && b < 0.2) return out.copy(y > 0.9 ? T.brass : T.band);
  return out.setRGB(r, g, b);
 },
};
const OBS_WINDOW = { yaw: -0.2, y: 2.3, r: 2.56 };
function ObservatoryWindow({ site, material }) {
 const model = useMemo(() => {
  const { yaw, y, r } = OBS_WINDOW, at = [Math.sin(yaw) * r, y, Math.cos(yaw) * r];
  const part = (geometry, options, dx, dy, dz = 0) => {
   const made = piece(geometry, { ...options, position: [dx, dy, dz] });
   made.applyMatrix4(new THREE.Matrix4().makeRotationY(yaw)).translate(...at);
   return made;
  };
  return {
   frame: merge([
    part(new THREE.BoxGeometry(0.12, 0.95, 0.16), { color: "#a39fb8" }, -0.36, 0),
    part(new THREE.BoxGeometry(0.12, 0.95, 0.16), { color: "#a39fb8" }, 0.36, 0),
    part(new THREE.TorusGeometry(0.36, 0.07, 4, 8, Math.PI), { color: "#a39fb8" }, 0, 0.45),
    part(new THREE.BoxGeometry(0.98, 0.1, 0.3), { color: "#8d89a3" }, 0, -0.52, 0.05),
    part(new THREE.BoxGeometry(0.04, 1.2, 0.04), { color: "#1d1c2b" }, 0, 0.15, 0.02),
    part(new THREE.BoxGeometry(0.62, 0.04, 0.04), { color: "#1d1c2b" }, 0, 0.1, 0.02),
   ]),
   glass: merge([part(new THREE.PlaneGeometry(0.62, 0.9), {}, 0, 0), part(new THREE.CircleGeometry(0.31, 8, 0, Math.PI), {}, 0, 0.45)]),
  };
 }, []);
 const lit = useMemo(() => glass(WARM), []);
 const base = siteFloor(site);
 const halo = useMemo(() => {
  const { yaw, y, r } = OBS_WINDOW, turn = site.turn + yaw;
  return [[site.x + Math.sin(turn) * (r + 0.3), base + y, site.z + Math.cos(turn) * (r + 0.3)]];
 }, [site, base]);
 useEffect(() => {
  const stop = addWarmSource({ x: halo[0][0], y: halo[0][1] - 0.3, z: halo[0][2], power: 0.7, reach: 6, flicker: 0.04, color: "#ffa552" });
  return () => {
   stop();
   model.frame.dispose();
   model.glass.dispose();
   lit.dispose();
  };
 }, [model, lit, halo]);
 return (
  <>
   <group position={[site.x, base, site.z]} rotation-y={site.turn}>
    <mesh name="ventana del observatorio" geometry={model.frame} material={material} castShadow />
    <mesh geometry={model.glass} material={lit.material} />
   </group>
   <Halos points={halo} size={1.7} color="#ffa24e" night={0.5} />
  </>
 );
}

const CASITA_CHIMNEY = [0.27, 0.46, -0.16];
function chimneyTop(site) {
 const [cx, base, cz] = CASITA_CHIMNEY.map((v) => v * site.size);
 const tall = site.size * 0.42;
 const x = site.x + cx * Math.cos(site.turn) + cz * Math.sin(site.turn), z = site.z - cx * Math.sin(site.turn) + cz * Math.cos(site.turn);
 return [x, siteFloor(site) + base + tall + 0.1, z];
}
function Chimney({ site, material }) {
 const model = useMemo(() => {
  const [cx, base, cz] = CASITA_CHIMNEY.map((v) => v * site.size), tall = site.size * 0.42;
  return merge([
   piece(new THREE.BoxGeometry(0.62, tall, 0.62), { bottom: STONE.dark, top: STONE.light, jitter: 0.03, vary: 0.12, position: [cx, base + tall / 2, cz], rotation: [0.04, 0.2, -0.06] }),
   piece(new THREE.BoxGeometry(0.8, 0.14, 0.8), { color: STONE.dark, position: [cx - 0.04, base + tall, cz], rotation: [0, 0.2, -0.06] }),
  ]);
 }, [site]);
 useEffect(() => () => model.dispose(), [model]);
 return <mesh name="chimenea de la casita" position={[site.x, siteFloor(site), site.z]} rotation-y={site.turn} geometry={model} material={material} castShadow />;
}

// La fachada del modelo es un hastial liso: encima van tablas, vigas, el marco de la puerta y un farol
const FRONT = { z: 2.58, half: 2.24, plinth: 0.62, eave: 1.46, door: [0.56, 1.12], eye: [2.68, 0.3], lamp: [0.95, 1.5, 0.42] };
// El borde de abajo del tejado, medido en el modelo: las tablas se quedan por debajo
const GABLE = [[0, 2.78], [0.75, 2.58], [1, 2.31], [1.25, 2.2], [1.5, 1.95], [1.75, 1.7], [2, 1.56], [2.24, 1.56]];
const TIMBER = { dark: "#3d2c30", mid: "#5c4340", light: "#86644f", pale: "#9a765a" };
const gableTop = (x) => {
 const at = Math.abs(x), i = GABLE.findIndex(([edge]) => edge >= at);
 if (i <= 0) return GABLE[0][1];
 const [x0, y0] = GABLE[i - 1], [x1, y1] = GABLE[i];
 return y0 + ((y1 - y0) * (at - x0)) / (x1 - x0);
};
function createFront() {
 const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
 const { z, half, plinth, eave, door: [doorHalf, doorTop], eye: [eyeY, eyeR] } = FRONT;
 const parts = [];
 const board = (x, from, to, wide, k) => {
  if (to - from < 0.12) return;
  parts.push(piece(box(wide - 0.035, to - from, 0.07), { bottom: k % 3 ? TIMBER.mid : TIMBER.dark, top: k % 2 ? TIMBER.light : TIMBER.pale, vary: 0.1, jitter: 0.006, seed: 31 + k, position: [x, (from + to) / 2, z + (k % 2) * 0.016], rotation: [0, 0, ((k % 5) - 2) * 0.006] }));
 };
 const WIDE = 0.32, count = Math.round((half * 2) / WIDE);
 for (let k = 0; k < count; k++) {
  const x = -half + WIDE * (k + 0.5), top = gableTop(x) - 0.06;
  const overDoor = Math.abs(x) < doorHalf + 0.1, byEye = Math.abs(x) < eyeR + 0.14;
  if (!byEye) board(x, overDoor ? doorTop + 0.12 : plinth, top, WIDE, k);
  else {
   board(x, overDoor ? doorTop + 0.12 : plinth, eyeY - eyeR - 0.1, WIDE, k);
   board(x, eyeY + eyeR + 0.1, top, WIDE, k);
  }
 }
 const beam = (w, h, at, turn = 0, tone = TIMBER.mid) => parts.push(piece(box(w, h, 0.16), { bottom: tone, top: TIMBER.light, vary: 0.06, position: at, rotation: [0, 0, turn] }));
 beam(half * 2 + 0.2, 0.16, [0, plinth, z + 0.06], 0.004);
 for (const side of [-1, 1]) {
  beam(0.18, eave - plinth, [side * (half - 0.06), (plinth + eave) / 2, z + 0.06], side * 0.01);
  beam(0.14, doorTop + 0.1, [side * (doorHalf + 0.07), (doorTop + 0.1) / 2, z + 0.08]);
 }
 beam(doorHalf * 2 + 0.44, 0.16, [0, doorTop + 0.14, z + 0.09], 0.012);
 parts.push(
  ...[-0.36, -0.12, 0.12, 0.36].map((x, k) => piece(box(0.225, doorTop, 0.06), { bottom: "#4a2f2a", top: "#7a4e3a", vary: 0.08, seed: 51 + k, position: [x, doorTop / 2, z - 0.06] })),
  piece(box(doorHalf * 2 - 0.1, 0.07, 0.03), { color: "#1d1c2b", position: [0, 0.3, z - 0.02] }),
  piece(box(doorHalf * 2 - 0.1, 0.07, 0.03), { color: "#1d1c2b", position: [0, 0.86, z - 0.02] }),
  piece(new THREE.SphereGeometry(0.05, 6, 5), { color: "#c1933f", position: [0.34, 0.6, z] }),
  piece(new THREE.TorusGeometry(eyeR + 0.05, 0.07, 5, 12), { bottom: TIMBER.dark, top: TIMBER.mid, position: [0, eyeY, z + 0.04] }),
  piece(box(1.5, 0.16, 0.62), { bottom: STONE.dark, top: STONE.light, jitter: 0.02, vary: 0.1, position: [0, 0.06, z + 0.26], rotation: [0, 0.03, 0] }),
 );
 const [lx, ly, lz] = FRONT.lamp;
 parts.push(
  piece(box(0.04, 0.04, lz), { color: "#1d1c2b", position: [lx, ly + 0.3, z + lz / 2] }),
  piece(box(0.025, 0.16, 0.025), { color: "#1d1c2b", position: [lx, ly + 0.22, z + lz] }),
  piece(new THREE.ConeGeometry(0.15, 0.14, 4), { color: "#1d1c2b", position: [lx, ly + 0.13, z + lz], rotation: [0, Math.PI / 4, 0] }),
  piece(box(0.2, 0.03, 0.2), { color: "#1d1c2b", position: [lx, ly - 0.11, z + lz] }),
 );
 return { wood: merge(parts), glass: new THREE.BoxGeometry(0.15, 0.2, 0.15).translate(lx, ly, z + lz) };
}
function CottageFront({ site, material }) {
 const model = useMemo(createFront, []);
 const lit = useMemo(() => glass(WARM), []);
 const base = siteFloor(site);
 const halo = useMemo(() => {
  const [lx, ly, lz] = FRONT.lamp, out = FRONT.z + lz;
  return [[site.x + lx * Math.cos(site.turn) + out * Math.sin(site.turn), base + ly, site.z - lx * Math.sin(site.turn) + out * Math.cos(site.turn)]];
 }, [site, base]);
 useEffect(() => {
  const stop = addWarmSource({ x: halo[0][0], y: halo[0][1] - 0.2, z: halo[0][2], power: 0.85, reach: 6.5, flicker: 0.05, color: "#ffa552" });
  return () => {
   stop();
   model.wood.dispose();
   model.glass.dispose();
   lit.dispose();
  };
 }, [model, lit, halo]);
 return (
  <>
   <group position={[site.x, base, site.z]} rotation-y={site.turn}>
    <mesh name="fachada de la casita" userData={{ rests: 0 }} geometry={model.wood} material={material} castShadow receiveShadow />
    <mesh name="farol de la casita" geometry={model.glass} material={lit.material} />
   </group>
   <Halos points={halo} size={1.5} color="#ffa24e" night={0.5} />
  </>
 );
}

const ALCHEMIST_SMOKE = [-2.0, 10.3, -1.0];
function alchemistChimney() {
 const [lx, ly, lz] = ALCHEMIST_SMOKE.map((v) => v * HOUSE.scale);
 return [HOUSE.x + lx * Math.cos(HOUSE.turn) + lz * Math.sin(HOUSE.turn), ground(HOUSE.x, HOUSE.z) + ly, HOUSE.z - lx * Math.sin(HOUSE.turn) + lz * Math.cos(HOUSE.turn)];
}

export function Buildings() {
 const material = useMemo(() => {
  const all = { plain: createNightMaterial(0) };
  for (const site of Object.values(BUILDINGS)) {
   const key = `velo ${site.saturation ?? 0.42}`;
   all[key] ??= createNightMaterial(1, site.saturation ?? 0.42);
  }
  return all;
 }, []);
 useEffect(() => () => Object.values(material).forEach((one) => one.dispose()), [material]);
 const story = BUILDINGS["casa-tronco"];
 useInteractable({
  position: STORY_DOOR,
  radius: 2.6,
  height: 2.6,
  hint: "Leer mi historia",
  action: () => {
   const next = quest.missing()[0];
   emit("open", { ...taleCard("historia", { place: STORY.place, title: STORY.headline, paragraphs: STORY.paragraphs }), kind: "about", toolbox: TOOLBOX, toolboxTitle: TOOLBOX_TITLE, guide: next ? QUEST_STOPS[next].node : "torre", guideLabel: CLOCK.next, at: { x: story.x, y: ground(story.x, story.z) + 3, z: story.z + 1, distance: 0.9 } });
  },
 });
 useEffect(() => {
  const y = ground(STORY_DOOR.x, STORY_DOOR.z);
  const stop = [addWarmSource({ x: STORY_DOOR.x, y: y + 1.6, z: STORY_DOOR.z, power: 1.0, reach: 8, flicker: 0.05, color: "#ffa552" })];
  return () => stop.forEach((off) => off());
 }, []);
 const chimneys = useMemo(() => ({ casita: [chimneyTop(BUILDINGS.casita)], alchemist: [alchemistChimney()] }), []);
 return (
  <>
   {Object.entries(BUILDINGS).map(([name, site]) =>
    name === "torre" ? (
     <Tower key={name} site={site} />
    ) : (
     <Building key={name} name={name} site={site} material={site.painted ? material.plain : material[`velo ${site.saturation ?? 0.42}`]} />
    ),
   )}
   <Chimney site={BUILDINGS.casita} material={material.plain} />
   <CottageFront site={BUILDINGS.casita} material={material.plain} />
   <ObservatoryWindow site={BUILDINGS.observatorio} material={material.plain} />
   <Greenhouse />
   <Smoke sources={chimneys.casita} />
   <Smoke name="humo violeta" sources={chimneys.alchemist} color="#b884ff" opacity={0.46} size={1.5} rise={3.8} puffs={9} />
  </>
 );
}

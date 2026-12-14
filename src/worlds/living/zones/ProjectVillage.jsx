import { Suspense, useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { useTexture } from "@react-three/drei";
import { useFrame } from "@react-three/fiber";
import { projectCard } from "../../../content/cards";
import { PROJECTS } from "../../../content/projects";
import { Instances } from "../../../experience/Instances";
import { useInteractable } from "../../../experience/interact";
import { lambert } from "../../../experience/materials";
import { emit, player } from "../../../experience/state";
import { Glow } from "../buildings/Glow";
import { createModelMaterial, preloadModel, useModel } from "../buildings/useModel";
import { SIGN_RATIO, SignFace } from "../props/Signpost";
import { withSeeThrough } from "../../../experience/environment/seeThrough";
import { blob, merge, piece, randomFrom } from "../kit/geometry";
import { STONE, WOOD } from "../kit/palette";
import { BENCHES, PLAZA, PROJECT_CABINS, WELL, cabinParts } from "../layout";
import { COBBLE_TONES, SLAB_THICKNESS, createSlab } from "../props/cobbles";
import { createEmblem } from "./projectEmblems";
import { LANTERN_GLASS, LANTERN_GLASS_SIZE, createLantern } from "../props/lampModel";

const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);

// Como object-fit: cover, pegado arriba: las capturas no se deforman en el escaparate
function coverTop(source, aspect) {
 const texture = source.clone();
 const image = source.image.width / source.image.height;
 if (image > aspect) {
  texture.repeat.set(aspect / image, 1);
  texture.offset.set((1 - texture.repeat.x) / 2, 0);
 } else {
  texture.repeat.set(1, image / aspect);
  texture.offset.set(0, 1 - texture.repeat.y);
 }
 return texture;
}

function Picture({ url, width, height, lift = 0.06 }) {
 const source = useTexture(url);
 const texture = useMemo(() => coverTop(source, width / height), [source, width, height]);
 useEffect(() => () => texture.dispose(), [texture]);
 return (
  <mesh position-z={lift}>
   <planeGeometry args={[width, height]} />
   <meshBasicMaterial map={texture} toneMapped={false} fog={false} />
  </mesh>
 );
}

function drawShowcaseSheet(project) {
 const canvas = document.createElement("canvas");
 canvas.width = 512;
 canvas.height = 280;
 const ctx = canvas.getContext("2d");
 ctx.fillStyle = "#fbf6ea";
 ctx.fillRect(0, 0, canvas.width, canvas.height);
 ctx.strokeStyle = "#3a2416";
 ctx.lineWidth = 5;
 ctx.textAlign = "center";
 ctx.textBaseline = "middle";
 ctx.font = '800 26px "Bricolage Grotesque", sans-serif';
 const steps = project.flow ?? [project.name];
 const width = Math.min(150, 440 / steps.length - 24), gap = (440 - width * steps.length) / Math.max(1, steps.length - 1);
 steps.forEach((step, i) => {
  const x = 36 + i * (width + gap);
  ctx.fillStyle = i === steps.length - 1 ? project.color : "#ffffff";
  ctx.beginPath();
  ctx.roundRect(x, 92, width, 96, 16);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = "#3a2416";
  ctx.fillText(step, x + width / 2, 140, width - 16);
  if (i < steps.length - 1) {
   ctx.beginPath();
   ctx.moveTo(x + width + 8, 140);
   ctx.lineTo(x + width + gap - 8, 140);
   ctx.stroke();
  }
 });
 const texture = new THREE.CanvasTexture(canvas);
 texture.colorSpace = THREE.SRGBColorSpace;
 return texture;
}

function Sheet({ project, width, height, lift = 0.06 }) {
 const texture = useMemo(() => drawShowcaseSheet(project), [project]);
 useEffect(() => () => texture.dispose(), [texture]);
 return (
  <mesh position-z={lift}>
   <planeGeometry args={[width, height]} />
   <meshBasicMaterial map={texture} toneMapped={false} fog={false} />
  </mesh>
 );
}

function openProject(index, browsing = false) {
 const site = PROJECT_CABINS[index];
 emit("open", {
  ...projectCard(PROJECTS[index], index, PROJECTS.length),
  at: site ? { ...cabinParts(site).at(0, 0.6), y: 1.3 } : null,
  browsing,
  browse: (step) => openProject((index + step + PROJECTS.length) % PROJECTS.length, true),
 });
}

const SHOWCASE = { width: 2.06, base: 0.4, tilt: -0.24 };
const createShowcaseBase = () =>
 merge([
  piece(box(SHOWCASE.width + 0.1, SHOWCASE.base, 0.62), { bottom: STONE.dark, top: STONE.light, jitter: 0.03, vary: 0.1, position: [0, SHOWCASE.base / 2, 0] }),
  piece(box(1.5, 0.2, 0.26), { bottom: WOOD.dark, top: WOOD.mid, vary: 0.1, position: [0, 0.1, 0.44] }),
  ...[-0.5, -0.1, 0.35].map((x, i) => piece(blob(0), { bottom: "#3a8a47", top: "#86c95e", jitter: 0.16, seed: i, position: [x, 0.27, 0.44], scale: [0.2, 0.14, 0.14] })),
  ...[-0.35, 0.15, 0.55].map((x, i) => piece(new THREE.OctahedronGeometry(0.05, 0), { color: ["#ffd45a", "#ff8fb5", "#ffffff"][i], position: [x, 0.4, 0.46] })),
 ]);
const createShowcaseTop = () =>
 merge([
  piece(box(SHOWCASE.width - 0.08, 1.24, 0.08), { color: "#2a211b", position: [0, 0.66, 0] }),
  // Desde detrás de las casas el fondo oscuro se veía como un agujero negro: se tapa con tablas
  piece(box(SHOWCASE.width - 0.08, 1.24, 0.02), { bottom: WOOD.dark, top: WOOD.mid, vary: 0.1, position: [0, 0.66, -0.05] }),
  ...[-1, 1].map((side) => piece(box(0.11, 1.32, 0.16), { bottom: WOOD.dark, top: WOOD.mid, vary: 0.08, position: [(side * (SHOWCASE.width - 0.03)) / 2, 0.66, 0.02] })),
  piece(box(SHOWCASE.width + 0.08, 0.1, 0.18), { color: WOOD.dark, position: [0, 0.05, 0.02] }),
  piece(box(SHOWCASE.width + 0.2, 0.62, 0.1), { bottom: WOOD.mid, top: WOOD.light, vary: 0.1, position: [0, 1.63, 0.03] }),
  piece(box(SHOWCASE.width + 0.3, 0.07, 0.16), { color: WOOD.dark, position: [0, 1.97, 0.03] }),
 ]);

const WALL_LAMP = { y: 1.9, side: 1.2, depth: 0.16 };
const EMBLEM = { y: 1.62, bob: 0.06, spin: 0.55, size: 1.15, aside: 1.66, plinth: 0.92 };

const createPlinth = () =>
 merge([
  piece(box(0.56, 0.14, 0.56), { color: STONE.dark, jitter: 0.02, position: [0, 0.07, 0] }),
  piece(box(0.42, EMBLEM.plinth - 0.24, 0.42), { bottom: STONE.dark, top: STONE.light, jitter: 0.02, vary: 0.08, position: [0, EMBLEM.plinth / 2, 0] }),
  piece(box(0.6, 0.1, 0.6), { color: STONE.light, jitter: 0.015, position: [0, EMBLEM.plinth - 0.05, 0] }),
 ]);

function Emblem({ project, material, near, side }) {
 const geometry = useMemo(() => createEmblem(project), [project]);
 const plinth = useMemo(createPlinth, []);
 useEffect(
  () => () => {
   geometry.dispose();
   plinth.dispose();
  },
  [geometry, plinth],
 );
 const spinner = useRef(null);
 const halo = useRef(null);
 const turn = useRef(0);
 useFrame(({ clock }, delta) => {
  const close = near.current;
  turn.current += delta * EMBLEM.spin * (1 + close * 2.5);
  spinner.current.rotation.y = turn.current;
  spinner.current.position.y = EMBLEM.y + Math.sin(clock.elapsedTime * 1.6) * EMBLEM.bob + close * 0.15;
  spinner.current.scale.setScalar(EMBLEM.size * (1 + close * 0.25));
  halo.current.material.opacity = 0.45 + close * 0.45;
  halo.current.scale.setScalar(1 + close * 0.2 + Math.sin(clock.elapsedTime * 2.4) * 0.04);
 });
 return (
  <group position={[side * EMBLEM.aside, 0, 0.15]}>
   <mesh name="peana del emblema" userData={{ rests: 0 }} geometry={plinth} material={material} castShadow receiveShadow />
   <mesh ref={halo} position-y={EMBLEM.plinth + 0.012} rotation-x={-Math.PI / 2}>
    <ringGeometry args={[0.2, 0.27, 32]} />
    <meshBasicMaterial color={project.color} transparent depthWrite={false} side={THREE.DoubleSide} toneMapped={false} />
   </mesh>
   <group ref={spinner} name={`emblema de «${project.name}»`}>
    <mesh geometry={geometry} material={material} castShadow />
   </group>
  </group>
 );
}

// El farolillo se cuelga de la fachada del modelo, que no siempre llega al borde de su caja
function onFacade(geometry, x, size) {
 const ray = new THREE.Raycaster(new THREE.Vector3(x / size, WALL_LAMP.y / size, 1), new THREE.Vector3(0, 0, -1));
 const [hit] = ray.intersectObject(new THREE.Mesh(geometry));
 return (hit ? hit.point.z : 0.5) * size + WALL_LAMP.depth / 2;
}

PROJECT_CABINS.forEach((site) => preloadModel(site.model));
preloadModel("pozo");
const WELL_SIZE = 3.2;

function Project({ index, site, models }) {
 const project = PROJECTS[index];
 const { x, z, turn } = site;
 const house = useModel(site.model);
 const lamp = useRef(null);
 const lampX = site.window.x > 0 ? -WALL_LAMP.side : WALL_LAMP.side;
 const lampZ = useMemo(() => onFacade(house, lampX, site.size), [house, lampX, site.size]);

 const front = useMemo(() => cabinParts(site).at(0, 4), [site]);
 const click = useInteractable({ position: front, radius: 3.6, hint: `Ver «${project.name}»`, anywhere: true, action: () => openProject(index) });

 const near = useRef(0);
 useFrame((_, delta) => {
  const close = Math.hypot(player.position.x - front.x, player.position.z - front.z) < 3.6 ? 1 : 0;
  near.current += (close - near.current) * Math.min(1, delta * 4);
  lamp.current.scale.setScalar(1 + near.current * 0.5);
 });

 return (
  <group name={`casa de «${project.name}»`} userData={{ rests: 0 }} position={[x, 0, z - 1.6]} rotation-y={turn} {...click}>
   <mesh geometry={house} material={models.house} scale={site.size} castShadow receiveShadow />
   <Glow power={0.55} forward={1.0} drop={0.4} position={[lampX, WALL_LAMP.y, lampZ]}>
    <boxGeometry args={[WALL_LAMP.depth, 0.24, WALL_LAMP.depth]} />
   </Glow>

   <group position={[site.window.x, 0, site.window.z]} rotation-y={site.window.turn}>
    <mesh geometry={models.showcaseBase} material={models.material} castShadow receiveShadow />
    <group position-y={SHOWCASE.base} rotation-x={SHOWCASE.tilt}>
     <mesh geometry={models.showcaseTop} material={models.material} castShadow />
     <group position={[0, 0.66, 0]}>
      {project.images.length ? (
       <Suspense fallback={null}>
        <Picture url={project.images[0].src} width={SHOWCASE.width - 0.24} height={1.12} />
       </Suspense>
      ) : (
       <Sheet project={project} width={SHOWCASE.width - 0.24} height={1.12} />
      )}
     </group>
     <mesh position={[0, 1.66, 0.06]}>
      <boxGeometry args={[SHOWCASE.width + 0.3, (SHOWCASE.width + 0.22) / SIGN_RATIO + 0.08, 0.06]} />
      <meshLambertMaterial color={WOOD.dark} flatShading />
     </mesh>
     <SignFace text={project.name.toUpperCase()} icon="projects" width={SHOWCASE.width + 0.22} position={[0, 1.66, 0.094]} />
     <mesh position={[0, 1.31, 0.1]}>
      <boxGeometry args={[SHOWCASE.width + 0.32, 0.07, 0.06]} />
      <meshLambertMaterial color={project.color} flatShading />
     </mesh>
     <group ref={lamp} position={[0, 1.24, 0.12]}>
      <Glow power={0.3} reach={6} forward={1.3} drop={0.5} night={1.2}>
       <boxGeometry args={[1.3, 0.05, 0.06]} />
      </Glow>
     </group>
    </group>
    <Emblem project={project} material={models.material} near={near} side={site.emblem ?? Math.sign(site.window.x)} />
   </group>
  </group>
 );
}

const createBench = () =>
 merge([
  piece(box(1.5, 0.08, 0.45), { bottom: WOOD.mid, top: WOOD.light, vary: 0.1, position: [0, 0.46, 0] }),
  piece(box(1.5, 0.42, 0.07), { color: WOOD.mid, vary: 0.1, position: [0, 0.74, 0.19], rotation: [-0.16, 0, 0] }),
  ...[-0.6, 0.6].map((x) => piece(box(0.1, 0.46, 0.4), { color: WOOD.dark, position: [x, 0.23, 0] })),
 ]);

export function ProjectVillage() {
 const models = useMemo(() => ({ house: createModelMaterial(), material: withSeeThrough(lambert()), ground: lambert({ userData: { snow: 0.5 } }), showcaseBase: createShowcaseBase(), showcaseTop: createShowcaseTop(), bench: createBench(), lamp: createLantern() }), []);
 const stone = useMemo(createSlab, []);
 const well = useModel("pozo");
 useEffect(
  () => () => {
   Object.values(models).forEach((one) => one.dispose());
   stone.dispose();
  },
  [models, stone],
 );
 const cobbles = useMemo(() => {
  const random = randomFrom(0.44);
  const list = [];
  const DEPTH = 0.58, JOINT = 0.04;
  for (let radius = DEPTH * 0.5, ring = 0; radius < PLAZA.r - 0.25; radius += DEPTH, ring++) {
   const count = Math.max(5, Math.round((Math.PI * 2 * radius) / (0.62 + random() * 0.14)));
   const offset = random() * Math.PI * 2;
   const fade = Math.max(0, (radius - (PLAZA.r - 1.5)) / 1.5);
   for (let i = 0; i < count; i++) {
    if (random() < fade * 0.55) continue;
    const angle = offset + (i / count) * Math.PI * 2;
    const x = PLAZA.x + Math.cos(angle) * radius, z = PLAZA.z + Math.sin(angle) * radius;
    if (Math.hypot(x - WELL.x, z - WELL.z) < 1.05) continue;
    const tone = COBBLE_TONES[Math.floor(random() * COBBLE_TONES.length)];
    list.push({ position: [x, 0.015 - SLAB_THICKNESS / 2, z], rotation: [0, -angle + (random() - 0.5) * 0.04, 0], scale: [DEPTH - JOINT, 1, (Math.PI * 2 * radius) / count - JOINT], color: tone });
   }
  }
  return list;
 }, []);
 const lamps = [
  [PLAZA.x + PLAZA.r + 0.9, 2.2, 0],
  [PLAZA.x - PLAZA.r - 0.2, 1.7, Math.PI],
 ];

 return (
  <>
   <Instances name="adoquín de plaza" geometry={stone} material={models.ground} items={cobbles} colored receiveShadow />
   <mesh name="pozo" userData={{ rests: 0 }} geometry={well} material={models.house} position={[WELL.x, 0, WELL.z]} scale={WELL_SIZE} castShadow receiveShadow />
   {BENCHES.map((bench) => (
    <mesh key={bench.x} name="banco" userData={{ rests: 0 }} geometry={models.bench} material={models.material} position={[bench.x, 0, bench.z]} rotation-y={bench.turn} castShadow />
   ))}
   {lamps.map(([lx, lz, turn], i) => (
    <group key={i} position={[lx, 0, lz]} rotation-y={turn}>
     <mesh name="farola de la plaza" userData={{ rests: 0 }} geometry={models.lamp} material={models.material} castShadow />
     <Glow power={0.9} reach={10} forward={0.7} drop={0.9} night={3} position={LANTERN_GLASS}>
      <boxGeometry args={LANTERN_GLASS_SIZE} />
     </Glow>
    </group>
   ))}
   {PROJECT_CABINS.map((site, i) => PROJECTS[i] && <Project key={PROJECTS[i].id} index={i} site={site} models={models} />)}
  </>
 );
}

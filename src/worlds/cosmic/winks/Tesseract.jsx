import { useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { useFrame, useThree } from "@react-three/fiber";
import { useGLTF } from "@react-three/drei";
import { clone } from "three/examples/jsm/utils/SkeletonUtils.js";
import { positionView, smoothstep, vec3 } from "three/tsl";
import { ASTRONAUT_SCALE, WOODY_SCALE } from "../../../characters/looks";
import { TESSERACT_TEXT } from "../../../content/guinos";
import { Instances } from "../../../experience/Instances";
import { useInteractable } from "../../../experience/interact";
import { HAMMOCK_MID, HAMMOCK_TURN, createHammock } from "../../../experience/intro/hammock";
import { createIslet } from "../../../experience/intro/isletModels";
import { addWarmSource } from "../../../experience/lightSources";
import { lambert, unlit } from "../../../experience/materials";
import { emit } from "../../../experience/state";
import { merge, piece, randomFrom } from "../../living/kit/geometry";
import { POCKET } from "../layout";

const CELL = 3.2;
const BOOKS = 7;
// Las celdas del muro empiezan aquí; dentro queda la sala por la que se anda
const ROOM = { front: -9.6, back: 12.8, side: 9.6 };
const WINDOW = { x: 0, y: 1.6, z: -9.6 };
const DESK = { x: 2.6, z: -6.3 };
const DOOR = { x: -3.6, y: 1.3, z: 3.2 };
const WORD = "DAVID";
const BITS = [...WORD].map((letter) => letter.charCodeAt(0).toString(2).padStart(8, "0"));
const FAR = { from: 9, to: 30 };
const steps = (from, to) => Array.from({ length: Math.round((to - from) / CELL) + 1 }, (_, i) => from + i * CELL);
const XS = steps(-19.2, 19.2), ZS = steps(-22.4, 19.2);

function createShelf() {
 const random = randomFrom(0.77), parts = [];
 for (const side of [-1, 1]) parts.push(piece(new THREE.BoxGeometry(0.1, CELL, 0.9), { color: "#3a2412", position: [side * (CELL / 2 - 0.05), 0, 0] }));
 for (let row = 0; row < 4; row++) {
  const y = -CELL / 2 + row * 0.8;
  parts.push(piece(new THREE.BoxGeometry(CELL, 0.06, 0.9), { color: "#4a2e16", position: [0, y + 0.03, 0] }));
  let x = -CELL / 2 + 0.15;
  for (let i = 0; i < BOOKS && x < CELL / 2 - 0.3; i++) {
   const wide = 0.18 + random() * 0.22, tall = 0.42 + random() * 0.28;
   const tint = ["#7a2a1e", "#1e4a6a", "#c9a04a", "#2a5a3a", "#d8cfb8", "#5a2a5a"][Math.floor(random() * 6)];
   parts.push(piece(new THREE.BoxGeometry(wide, tall, 0.62), { color: tint, vary: 0.1, seed: row * 9 + i, position: [x + wide / 2, y + 0.06 + tall / 2, 0], rotation: [0, 0, random() < 0.15 ? 0.2 : 0] }));
   x += wide + 0.04 + random() * 0.18;
  }
 }
 return merge(parts);
}

function useCells() {
 return useMemo(() => {
  const random = randomFrom(0.21), items = [];
  const add = (x, y, z) => items.push({ position: [x, y, z], rotation: [0, random() < 0.5 ? 0 : Math.PI, 0], color: new THREE.Color().setHSL(0.08, 0.3, 0.55 + random() * 0.35) });
  for (const x of XS) {
   for (const z of ZS) {
    for (const y of [-3.2, -6.4]) add(x, y, z);
    const wall = z <= ROOM.front || z >= ROOM.back || Math.abs(x) >= ROOM.side;
    for (const y of [1.6, 4.8]) if (wall && !(x === WINDOW.x && z === WINDOW.z && y === WINDOW.y)) add(x, y, z);
   }
  }
  return items;
 }, []);
}

// Hilos de luz dorada por las aristas de las celdas; dentro de la sala solo los del suelo
const EDGES = { x: steps(-20.8, 20.8), z: steps(-24, 20.8), y: [-8, -4.8, -1.6, 0, 3.2, 6.4] };
const WIDE = { x: 41.6, z: 44.8, middle: -1.6 };
const open = (x, z) => Math.abs(x) < ROOM.side - CELL / 2 - 0.01 && z > ROOM.front + CELL / 2 + 0.01 && z < ROOM.back - CELL / 2 - 0.01;

function useLines() {
 return useMemo(() => {
  const items = [];
  for (const y of EDGES.y) {
   for (const z of EDGES.z) if (y <= 0 || !open(0, z)) items.push({ position: [0, y, z], scale: [WIDE.x, 1, 1] });
   for (const x of EDGES.x) if (y <= 0 || !open(x, 0)) items.push({ position: [x, y, WIDE.middle], rotation: [0, Math.PI / 2, 0], scale: [WIDE.z, 1, 1] });
  }
  for (const x of EDGES.x) for (const z of EDGES.z) items.push(open(x, z) ? { position: [x, -4, z], rotation: [0, 0, Math.PI / 2], scale: [8, 1, 1] } : { position: [x, -0.8, z], rotation: [0, 0, Math.PI / 2], scale: [14.4, 1, 1] });
  return items;
 }, []);
}

const fading = () => smoothstep(FAR.to, FAR.from, positionView.z.negate());

function createMaterials() {
 const shelf = lambert();
 shelf.colorNode = vec3(fading());
 const line = unlit({ toneMapped: false, fog: false });
 line.colorNode = vec3(1.8, 1.25, 0.5).mul(fading());
 const floor = unlit({ transparent: true, depthWrite: false, color: "#120a04", opacity: 0.45 });
 const dark = new THREE.MeshBasicMaterial({ color: "#000000", side: THREE.BackSide, fog: false });
 return { shelf, line, floor, dark };
}

// La isla de la portada en pequeño, con el astronauta y Woody; se ve desde una estantería como si fuera el pasado
function createDiorama(astronaut, dog) {
 const scene = new THREE.Scene();
 scene.background = new THREE.Color("#0b1233");
 scene.add(new THREE.HemisphereLight("#9fb4ff", "#2a2040", 1.4));
 const moon = new THREE.DirectionalLight("#d8e4ff", 1.8);
 moon.position.set(-4, 8, 6);
 scene.add(moon);
 const ground = lambert();
 const islet = new THREE.Mesh(createIslet(), ground);
 const hammock = new THREE.Mesh(createHammock(), ground);
 hammock.position.set(...HAMMOCK_MID);
 hammock.rotation.y = HAMMOCK_TURN;
 const sky = new THREE.Mesh(new THREE.CircleGeometry(0.9, 20), new THREE.MeshBasicMaterial({ color: "#f4f0d8" }));
 sky.position.set(3.5, 5.5, -6);
 scene.add(islet, hammock, sky, astronaut, dog);
 const camera = new THREE.PerspectiveCamera(38, 1, 0.1, 60);
 camera.position.set(0.6, 4.2, 9.5);
 camera.lookAt(0, 0.9, 0);
 return { scene, camera, dispose: () => [islet.geometry, hammock.geometry, sky.geometry, sky.material, ground].forEach((one) => one.dispose()) };
}

function posed(gltf, clipName, scale) {
 const copy = clone(gltf.scene);
 copy.scale.setScalar(scale);
 const clip = gltf.animations.find((one) => one.name === clipName);
 const mixer = new THREE.AnimationMixer(copy);
 if (clip) mixer.clipAction(clip).play();
 mixer.update(0.5);
 return copy;
}

function PastWindow() {
 const gl = useThree((state) => state.gl);
 const astronaut = useGLTF("/models/characters/astronauta.glb");
 const woody = useGLTF("/models/characters/woody.glb");
 const stage = useMemo(() => {
  const sitter = posed(astronaut, "Astro_SitIdle", ASTRONAUT_SCALE);
  sitter.position.set(0.9, 0.05, 1.2);
  sitter.rotation.y = 0.4;
  const dog = posed(woody, "Woody_Sleep", WOODY_SCALE);
  dog.position.set(1.8, 0.05, 1.5);
  dog.rotation.y = -1.1;
  return createDiorama(sitter, dog);
 }, [astronaut, woody]);
 const target = useMemo(() => new THREE.RenderTarget(320, 320), []);
 const frame = useRef(0);
 useEffect(
  () => () => {
   stage.dispose();
   target.dispose();
  },
  [stage, target],
 );
 useFrame(() => {
  if (frame.current++ % 3) return;
  const previous = gl.getRenderTarget();
  gl.setRenderTarget(target);
  gl.render(stage.scene, stage.camera);
  gl.setRenderTarget(previous);
 });
 return (
  <group position={[WINDOW.x, WINDOW.y, WINDOW.z + CELL / 2 - 0.3]}>
   <mesh name="ventana al pasado">
    <planeGeometry args={[CELL - 0.3, CELL - 0.3]} />
    <meshBasicMaterial map={target.texture} toneMapped={false} />
   </mesh>
  </group>
 );
}

// Cada empujón tira una fila de ocho libros al suelo: de pie son unos y tumbados ceros; las cinco filas dicen DAVID
const FLOOR = { x: 2.6, z: -4.7, step: 0.32, row: 0.42, fall: 0.5, stagger: 0.06 };
const TINTS = ["#7a2a1e", "#1e4a6a", "#c9a04a", "#2a5a3a", "#5a2a5a"].map((tint) => new THREE.Color(tint));

function Books({ free }) {
 const [pushed, setPushed] = useState(0);
 const fell = useRef([]);
 const parts = useMemo(() => ({ ledge: merge([piece(new THREE.BoxGeometry(1.6, 1.0, 0.5).translate(0, 0.5, 0), { color: "#3a2412" })]), book: piece(new THREE.BoxGeometry(0.2, 0.42, 0.5), { color: "#7a2a1e" }), small: new THREE.BoxGeometry(0.07, 0.3, 0.22), material: lambert(), plain: lambert({ vertexColors: false }) }), []);
 const shelf = useRef(null);
 const floor = useRef(null);
 const helper = useMemo(() => new THREE.Object3D(), []);
 useEffect(() => () => Object.values(parts).forEach((one) => one.dispose()), [parts]);
 useEffect(() => {
  BITS.forEach((_, row) => [...BITS[row]].forEach((__, i) => floor.current.setColorAt(row * 8 + i, TINTS[(row + i) % TINTS.length])));
  floor.current.instanceColor.needsUpdate = true;
 }, []);
 useEffect(() => {
  if (pushed < BITS.length) return;
  emit("secret", { id: "mas-alla-del-tiempo" });
  emit("toast", { text: WORD.split("").join(" "), at: { x: POCKET.x + FLOOR.x, y: POCKET.y + 1.4, z: POCKET.z + FLOOR.z + FLOOR.row * 2 } });
 }, [pushed]);
 useInteractable({
  position: { x: POCKET.x + DESK.x, y: POCKET.y, z: POCKET.z + DESK.z + 1.0 },
  radius: 1.3,
  height: 1.8,
  hint: TESSERACT_TEXT.push,
  enabled: () => free() && fell.current.length < BITS.length,
  action: () => {
   emit("sound", { id: "libro" });
   fell.current.push(performance.now());
   setPushed(fell.current.length);
  },
 });
 const place = (mesh, index, x, y, z, turn = 0, size = 1) => {
  helper.position.set(x, y, z);
  helper.rotation.set(0, 0, turn);
  helper.scale.setScalar(size);
  helper.updateMatrix();
  mesh.setMatrixAt(index, helper.matrix);
 };
 useFrame(() => {
  const now = performance.now();
  for (let i = 0; i < BITS.length; i++) place(shelf.current, i, DESK.x - 0.5 + i * 0.25, 1.21, DESK.z - (i < fell.current.length ? 0.22 : 0));
  BITS.forEach((bits, row) => {
   [...bits].forEach((bit, i) => {
    const at = fell.current[row];
    const k = at === undefined ? 0 : Math.min(1, Math.max(0, (now - at) / 1000 - i * FLOOR.stagger) / FLOOR.fall);
    const lying = bit === "0" ? Math.PI / 2 : 0;
    place(floor.current, row * 8 + i, FLOOR.x - FLOOR.step * 3.5 + i * FLOOR.step, (1.3 + 0.15) * (1 - k * k) + (lying ? 0.035 : 0.15), FLOOR.z + row * FLOOR.row, lying * k + (1 - k) * 0.8 * (i % 2 ? 1 : -1), k > 0 ? 1 : 0);
   });
  });
  shelf.current.instanceMatrix.needsUpdate = true;
  floor.current.instanceMatrix.needsUpdate = true;
 });
 return (
  <>
   <mesh geometry={parts.ledge} material={parts.material} position={[DESK.x, 0, DESK.z]} castShadow />
   <instancedMesh ref={shelf} args={[parts.book, parts.material, BITS.length]} frustumCulled={false} />
   <instancedMesh ref={floor} name="DAVID en binario" args={[parts.small, parts.plain, BITS.length * 8]} frustumCulled={false} castShadow />
  </>
 );
}

function Door({ free, onLeave }) {
 const ring = useMemo(() => new THREE.TorusGeometry(0.85, 0.06, 6, 40), []);
 const glow = useMemo(() => new THREE.MeshBasicMaterial({ color: new THREE.Color(2.2, 1.4, 0.55), toneMapped: false }), []);
 useEffect(() => () => [ring, glow].forEach((one) => one.dispose()), [ring, glow]);
 useInteractable({ position: { x: POCKET.x + DOOR.x, y: POCKET.y, z: POCKET.z + DOOR.z }, radius: 1.3, height: 2.4, hint: TESSERACT_TEXT.leave, enabled: free, action: onLeave });
 return <mesh name="salida del teseracto" geometry={ring} material={glow} position={[DOOR.x, DOOR.y, DOOR.z]} rotation-y={0.6} />;
}

export default function Tesseract({ free, onLeave }) {
 const cells = useCells();
 const lines = useLines();
 const shelf = useMemo(createShelf, []);
 const line = useMemo(() => new THREE.BoxGeometry(1, 0.035, 0.035), []);
 const material = useMemo(createMaterials, []);
 useEffect(() => {
  const lamp = addWarmSource({ x: POCKET.x, y: POCKET.y + 3.2, z: POCKET.z - 1, color: "#ffc46a", power: 1.6, reach: 16, flicker: 0.02 });
  return () => {
   lamp();
   [shelf, line, ...Object.values(material)].forEach((one) => one.dispose());
  };
 }, [shelf, line, material]);
 return (
  <group name="teseracto" position={[POCKET.x, POCKET.y, POCKET.z]}>
   <mesh name="fondo" material={material.dark} scale={46}>
    <sphereGeometry args={[1, 16, 10]} />
   </mesh>
   <Instances name="estanterías" geometry={shelf} material={material.shelf} items={cells} colored receiveShadow />
   <Instances name="hilos de luz" geometry={line} material={material.line} items={lines} />
   <mesh name="suelo del teseracto" material={material.floor} rotation-x={-Math.PI / 2} position={[0, -0.01, (ROOM.front + ROOM.back) / 2]}>
    <planeGeometry args={[ROOM.side * 2, ROOM.back - ROOM.front]} />
   </mesh>
   <PastWindow />
   <Books free={free} />
   <Door free={free} onLeave={onLeave} />
  </group>
 );
}

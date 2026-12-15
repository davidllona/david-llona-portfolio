import { useEffect, useMemo } from "react";
import * as THREE from "three";
import { positionLocal, sin, smoothstep, vec3 } from "three/tsl";
import { ARCADE, HUESOS } from "../../content/recreativos";
import { Instances } from "../../experience/Instances";
import { useInteractable } from "../../experience/interact";
import { addWarmSource } from "../../experience/lightSources";
import { unlit } from "../../experience/materials";
import { emit, events } from "../../experience/state";
import { uniforms } from "../../experience/theme";
import { huesosBoard } from "../../game/scores";
import { CABINETS, DOME, ground } from "./layout";
import { glassy, growing } from "./materials";
import { createArcadeDome, createArcadeSigns } from "./models";
import { preloadLabModel, useLabModel } from "./useLabModel";

preloadLabModel("recreativa");

const SIZE = { small: 1.9, big: 2.5 };
const TINTS = { assassins: "#d9d2ff", resident: "#ffc2d6", "red-dead": "#ffd9b0", huesos: "#bff7ff" };
// Medidas sobre el modelo de la recreativa, que mide 1,29 de alto con el frente hacia +z
const CELLS = [
 { column: 0, width: 0.92, height: 0.22, y: 1.38, z: 0.18 },
 { column: 1, width: 0.5, height: 0.36, y: 0.74, z: 0.43, tilt: -0.22 },
];
const FONT = '"Bricolage Grotesque", system-ui, sans-serif';
const base = ground(DOME.x, DOME.z);
const MACHINES = CABINETS.map((cabinet) => ({ ...cabinet, base, size: cabinet.big ? SIZE.big : SIZE.small, saga: ARCADE.sagas.find((one) => one.id === cabinet.id) }));

function wrap(ctx, text, x, y, width, line) {
 let row = "", rows = 0;
 for (const word of text.split(" ")) {
  const next = row ? `${row} ${word}` : word;
  if (ctx.measureText(next).width > width && row) {
   ctx.fillText(row, x, y + rows++ * line);
   row = word;
  } else row = next;
 }
 if (row) ctx.fillText(row, x, y + rows * line);
}

// Una fila por máquina: a la izquierda la marquesina, a la derecha la pantalla
function drawSigns(ctx, best) {
 const cell = { width: 512, height: 256 };
 ctx.fillStyle = "#0a0618";
 ctx.fillRect(0, 0, 1024, 1024);
 ctx.textAlign = "center";
 ctx.textBaseline = "middle";
 MACHINES.forEach((machine, i) => {
  const top = i * cell.height, name = machine.saga?.name ?? HUESOS.title;
  const glow = ctx.createLinearGradient(0, top, 0, top + cell.height);
  glow.addColorStop(0, machine.big ? "#ff4fc8" : "#3a1a6a");
  glow.addColorStop(1, machine.big ? "#7a1a8a" : "#140a2c");
  ctx.fillStyle = glow;
  ctx.fillRect(0, top, cell.width, cell.height);
  ctx.fillStyle = "#ffe27a";
  ctx.font = `800 ${name.length > 16 ? 50 : 62}px ${FONT}`;
  ctx.shadowColor = "#ff4fc8";
  ctx.shadowBlur = 18;
  ctx.fillText(name.toUpperCase(), cell.width / 2, top + cell.height / 2, cell.width - 30);
  ctx.shadowBlur = 0;
  ctx.fillStyle = "#120a30";
  ctx.fillRect(cell.width, top, cell.width, cell.height);
  ctx.fillStyle = "#f4eeff";
  if (machine.big) {
   ctx.font = `700 46px ${FONT}`;
   ctx.fillText(HUESOS.title, cell.width * 1.5, top + 80);
   ctx.font = `500 34px ${FONT}`;
   ctx.fillStyle = "#3ff2dc";
   ctx.fillText(best ? `Récord: ${best}` : HUESOS.play, cell.width * 1.5, top + 160);
  } else {
   ctx.font = `500 30px ${FONT}`;
   wrap(ctx, machine.saga.why[0] ?? ARCADE.intro, cell.width * 1.5, top + 70, cell.width - 60, 38);
  }
 });
}

function useSigns() {
 return useMemo(() => {
  const canvas = Object.assign(document.createElement("canvas"), { width: 1024, height: 1024 });
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  const redraw = () => {
   drawSigns(canvas.getContext("2d"), huesosBoard.myBest()?.score ?? 0);
   texture.needsUpdate = true;
  };
  redraw();
  return { texture, redraw, geometry: createArcadeSigns(MACHINES, CELLS), material: new THREE.MeshBasicMaterial({ map: texture, toneMapped: false }) };
 }, []);
}

function createFloor() {
 const material = unlit();
 const cell = positionLocal.xy.mul(0.85).fract().sub(0.5).abs();
 const line = smoothstep(0.42, 0.48, cell.x.max(cell.y));
 const pulse = sin(uniforms.uTime.mul(1.6).sub(positionLocal.xy.length().mul(0.9))).mul(0.25).add(0.75);
 material.colorNode = vec3(0.05, 0.02, 0.1).add(vec3(1.0, 0.25, 0.8).mul(line).mul(pulse).mul(1.3));
 return material;
}

function Cabinet({ machine }) {
 useInteractable({
  position: machine.use,
  radius: 1.6,
  height: 2.6,
  hint: machine.big ? HUESOS.hint : `${ARCADE.look} ${machine.saga.name}`,
  action: () =>
   machine.big
    ? emit("huesos", { type: "open" })
    : emit("open", { kind: "arcade", eyebrow: ARCADE.title, title: machine.saga.name, paragraphs: [ARCADE.intro, ...machine.saga.why], at: { x: machine.x, y: base + 1.6, z: machine.z, distance: 0.7 } }),
 });
 return null;
}

export function Arcade() {
 const dome = useMemo(() => createArcadeDome({ r: DOME.r, door: DOME.door, back: 1.1 }), []);
 const material = useMemo(() => ({ frame: growing({ gain: 1.8, cut: true }), glass: glassy("#ffb8ec", { body: 0.02, rim: 0.18 }), floor: createFloor(), cabinet: growing({ gain: 1.2, cut: true }) }), []);
 const cabinet = useLabModel("recreativa");
 const signs = useSigns();
 const items = useMemo(() => MACHINES.map((one) => ({ position: [one.x, base, one.z], rotation: [0, one.turn, 0], scale: one.size, color: TINTS[one.id] })), []);
 useEffect(() => {
  const onBones = (event) => event.detail?.type === "end" && signs.redraw();
  events.addEventListener("huesos", onBones);
  const lights = [addWarmSource({ x: DOME.x, y: base + 3.2, z: DOME.z, color: "#ff4fc8", power: 0.9, reach: 9, flicker: 0.05 })];
  return () => {
   events.removeEventListener("huesos", onBones);
   lights.forEach((stop) => stop());
   [dome.glass, dome.frame, ...Object.values(material), signs.texture, signs.geometry, signs.material].forEach((one) => one.dispose());
  };
 }, [dome, material, signs]);
 return (
  <group name="recreativos">
   <group position={[DOME.x, base, DOME.z]} rotation-y={DOME.turn}>
    <mesh name="estructura de la cúpula" geometry={dome.frame} material={material.frame} castShadow />
    <mesh name="cristal de la cúpula" geometry={dome.glass} material={material.glass} renderOrder={4} />
    <mesh name="suelo de neón" material={material.floor} position-y={0.04} rotation-x={-Math.PI / 2} receiveShadow>
     <circleGeometry args={[DOME.r - 0.1, 48]} />
    </mesh>
   </group>
   <Instances name="recreativas" geometry={cabinet} material={material.cabinet} items={items} colored castShadow receiveShadow />
   <mesh name="marquesinas y pantallas" geometry={signs.geometry} material={signs.material} />
   {MACHINES.map((machine) => (
    <Cabinet key={machine.id} machine={machine} />
   ))}
  </group>
 );
}

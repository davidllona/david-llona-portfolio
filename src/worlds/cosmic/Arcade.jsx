import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import { mix, normalView, positionLocal, sin, smoothstep, step, texture, uniform, uv, vec3 } from "three/tsl";
import { ARCADE, HUESOS } from "../../content/recreativos";
import { Instances } from "../../experience/Instances";
import { useInteractable } from "../../experience/interact";
import { addWarmSource } from "../../experience/lightSources";
import { unlit } from "../../experience/materials";
import { emit, events, player } from "../../experience/state";
import { uniforms } from "../../experience/theme";
import { huesosBoard } from "../../game/scores";
import { FONT } from "./cinema";
import { CABINETS, DOME, ground } from "./layout";
import { growing } from "./materials";
import { ARCH, createArcadeDome, createArcadeSigns } from "./models";
import { preloadLabModel, useLabModel } from "./useLabModel";

preloadLabModel("recreativa");

const SIZE = { small: 1.6, big: 2.0 };
// Medidas sobre el modelo de la recreativa, que mide 1,29 de alto con el frente hacia +z
const CELLS = [
 { column: 0, width: 0.92, height: 0.22, y: 1.38, z: 0.18 },
 { column: 1, width: 0.5, height: 0.36, y: 0.74, z: 0.43, tilt: -0.22 },
];
// Cada celda del lienzo mide 512 × 256, pero la marquesina es más apaisada y la pantalla, menos: el texto se dibuja estrecho o ancho para que no salga deformado
const STRETCH = CELLS.map((cell) => cell.width / cell.height / 2);
const SIGN = { width: 4.2, height: 0.92, y: ARCH.spring + DOME.door + 0.85, tilt: -0.35 };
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

// Dibuja con la x encogida por «stretch», para que al estirarse en la celda quede con sus proporciones
function squeezed(ctx, stretch, x, draw) {
 ctx.save();
 ctx.translate(x, 0);
 ctx.scale(1 / stretch, 1);
 draw();
 ctx.restore();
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
  squeezed(ctx, STRETCH[0], cell.width / 2, () => {
   ctx.fillStyle = "#ffe27a";
   ctx.font = `800 150px ${FONT}`;
   ctx.shadowColor = "#ff4fc8";
   ctx.shadowBlur = 20;
   ctx.fillText(name.toUpperCase(), 0, top + cell.height / 2 + 8, cell.width * STRETCH[0] - 60);
   ctx.shadowBlur = 0;
  });
  ctx.fillStyle = "#120a30";
  ctx.fillRect(cell.width, top, cell.width, cell.height);
  squeezed(ctx, STRETCH[1], cell.width * 1.5, () => {
   ctx.fillStyle = "#f4eeff";
   if (machine.big) {
    ctx.font = `700 52px ${FONT}`;
    ctx.fillText(HUESOS.title, 0, top + 84, cell.width * STRETCH[1] - 40);
    ctx.font = `600 40px ${FONT}`;
    ctx.fillStyle = "#3ff2dc";
    ctx.fillText(best ? `Récord: ${best}` : HUESOS.play, 0, top + 168);
   } else {
    ctx.font = `500 30px ${FONT}`;
    wrap(ctx, machine.saga.why[0] ?? ARCADE.intro, 0, top + 70, cell.width * STRETCH[1] - 60, 38);
   }
  });
 });
}

// Las marquesinas brillan de más para el bloom; las pantallas llevan líneas de barrido y una franja de luz que baja despacio
function createSignMaterial(map) {
 const material = unlit();
 const at = uv(), picture = texture(map, at);
 const screen = step(0.5, at.x), inCell = at.y.mul(MACHINES.length).fract();
 const lines = sin(at.y.mul(1400)).mul(0.08).add(0.92);
 const sweep = smoothstep(0.1, 0, inCell.sub(uniforms.uTime.mul(-0.22).fract()).abs());
 const hue = sin(uniforms.uTime.mul(0.7).add(at.y.mul(9))).mul(0.5).add(0.5);
 const glow = mix(vec3(0.05, 0.02, 0.18), vec3(0.02, 0.16, 0.22), hue).mul(screen);
 material.colorNode = mix(picture.rgb.mul(1.7), picture.rgb.mul(lines).mul(1.35).add(glow).add(vec3(0.25, 0.85, 1.0).mul(sweep).mul(0.3)), screen);
 material.toneMapped = false;
 return material;
}

function useSigns() {
 return useMemo(() => {
  const canvas = Object.assign(document.createElement("canvas"), { width: 1024, height: 1024 });
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;
  const redraw = () => {
   drawSigns(canvas.getContext("2d"), huesosBoard.myBest()?.score ?? 0);
   map.needsUpdate = true;
  };
  redraw();
  document.fonts?.ready.then(redraw);
  return { map, redraw, geometry: createArcadeSigns(MACHINES, CELLS), material: createSignMaterial(map) };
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

// Cristal magenta oscuro, más claro en el canto; «clear» lo aclara mientras el astronauta está dentro
function createGlass(clear) {
 const material = unlit({ transparent: true, depthWrite: false, side: THREE.DoubleSide });
 const edge = normalView.normalize().z.abs().oneMinus();
 material.colorNode = mix(vec3(0.16, 0.015, 0.13), vec3(1.0, 0.3, 0.78), edge.pow(2.5));
 material.opacityNode = edge.pow(1.6).mul(0.45).add(0.34).mul(clear.mul(-0.7).add(1));
 return material;
}

// El resplandor del anillo sobre el suelo, que se apaga hacia fuera
function createHalo() {
 const material = unlit({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
 const away = positionLocal.xy.length().sub(DOME.r).div(1.4).clamp(0, 1);
 material.colorNode = vec3(1.0, 0.25, 0.75);
 material.opacityNode = away.oneMinus().pow(2).mul(0.55);
 return material;
}

function useNeonSign() {
 return useMemo(() => {
  const canvas = Object.assign(document.createElement("canvas"), { width: 1024, height: 224 });
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  const draw = () => {
   const ctx = canvas.getContext("2d");
   ctx.clearRect(0, 0, canvas.width, canvas.height);
   ctx.fillStyle = "rgba(20, 6, 30, 0.82)";
   ctx.beginPath();
   ctx.roundRect(8, 8, canvas.width - 16, canvas.height - 16, 40);
   ctx.fill();
   ctx.textAlign = "center";
   ctx.textBaseline = "middle";
   ctx.font = `800 150px ${FONT}`;
   ctx.lineJoin = "round";
   ctx.shadowColor = "#ff4fc8";
   ctx.shadowBlur = 30;
   ctx.strokeStyle = "#ff4fc8";
   ctx.lineWidth = 16;
   ctx.strokeText(ARCADE.sign.toUpperCase(), canvas.width / 2, canvas.height / 2 + 6, canvas.width - 50);
   ctx.shadowBlur = 0;
   ctx.fillStyle = "#ffe0f4";
   ctx.fillText(ARCADE.sign.toUpperCase(), canvas.width / 2, canvas.height / 2 + 6, canvas.width - 50);
   map.needsUpdate = true;
  };
  draw();
  document.fonts?.ready.then(draw);
  return { map, material: new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false, toneMapped: false }) };
 }, []);
}

function Cabinet({ machine }) {
 useInteractable({
  position: machine.use,
  radius: 1.4,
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
 const clear = useMemo(() => uniform(0), []);
 const material = useMemo(() => ({ frame: growing({ gain: 2.6, cut: true }), glass: createGlass(clear), floor: createFloor(), halo: createHalo(), cabinet: growing({ gain: 1.2, cut: true }) }), [clear]);
 const cabinet = useLabModel("recreativa", { lit: 0 });
 const signs = useSigns();
 const neon = useNeonSign();
 const flicker = useRef({ until: 0, next: 4 });
 const items = useMemo(() => MACHINES.map((one) => ({ position: [one.x, base, one.z], rotation: [0, one.turn, 0], scale: one.size })), []);
 useEffect(() => {
  const onBones = (event) => event.detail?.type === "end" && signs.redraw();
  events.addEventListener("huesos", onBones);
  const lights = [addWarmSource({ x: DOME.x, y: base + 3.2, z: DOME.z, color: "#ff4fc8", power: 0.9, reach: 9, flicker: 0.05 })];
  return () => {
   events.removeEventListener("huesos", onBones);
   lights.forEach((stop) => stop());
   [dome.glass, dome.frame, ...Object.values(material), signs.map, signs.geometry, signs.material, neon.map, neon.material].forEach((one) => one.dispose());
  };
 }, [dome, material, signs, neon]);
 // El rótulo falla de vez en cuando: medio segundo de parpadeo cada pocos segundos
 useFrame(({ clock }, delta) => {
  const t = clock.elapsedTime, f = flicker.current;
  if (t > f.next) Object.assign(f, { until: t + 0.5, next: t + 4 + Math.random() * 7 });
  const on = t < f.until && Math.sin(t * 70) > 0.1 ? 0.25 : 1;
  neon.material.color.setScalar(1.8 * on);
  const inside = Math.hypot(player.position.x - DOME.x, player.position.z - DOME.z) < DOME.r + 0.6 ? 1 : 0;
  clear.value += (inside - clear.value) * Math.min(1, delta * 4);
 });
 return (
  <group name="recreativos">
   <group position={[DOME.x, base, DOME.z]} rotation-y={DOME.turn}>
    <mesh name="estructura de la cúpula" geometry={dome.frame} material={material.frame} castShadow />
    <mesh name="cristal de la cúpula" geometry={dome.glass} material={material.glass} renderOrder={4} />
    <mesh name="suelo de neón" material={material.floor} position-y={0.04} rotation-x={-Math.PI / 2} receiveShadow>
     <circleGeometry args={[DOME.r - 0.1, 48]} />
    </mesh>
    <mesh name="resplandor del anillo" material={material.halo} position-y={0.06} rotation-x={-Math.PI / 2} renderOrder={3}>
     <ringGeometry args={[DOME.r - 0.1, DOME.r + 1.4, 64]} />
    </mesh>
    <mesh name="rótulo de los recreativos" material={neon.material} position={[0, SIGN.y, DOME.r + 0.2]} rotation-x={SIGN.tilt} renderOrder={5}>
     <planeGeometry args={[SIGN.width, SIGN.height]} />
    </mesh>
   </group>
   <Instances name="recreativas" geometry={cabinet} material={material.cabinet} items={items} castShadow receiveShadow />
   <mesh name="marquesinas y pantallas" geometry={signs.geometry} material={signs.material} />
   {MACHINES.map((machine) => (
    <Cabinet key={machine.id} machine={machine} />
   ))}
  </group>
 );
}

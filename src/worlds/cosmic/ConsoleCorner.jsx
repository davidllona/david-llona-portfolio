import { useEffect, useMemo } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import { playSample } from "../../audio/engine";
import { ARCADE } from "../../content/recreativos";
import { useInteractable } from "../../experience/interact";
import { addWarmSource } from "../../experience/lightSources";
import { emit } from "../../experience/state";
import { FONT } from "./canvas";
import { CASE, CRT, createCase, createConsole, createCornerRug, createCornerShelf, createCrt, createPouf } from "./corner";
import { CORNER, CORNER_PROPS, CORNER_SPOTS, ahead, ground } from "./layout";
import { growing } from "./materials";

const base = ground(CORNER.x, CORNER.z);
const SHELF_TURN = 0.4;
const PICK = { ahead: 0.6, radius: 1.1 };
const SPINES = ["#d8d2c4", "#6a1a1c", "#9a5424"];
const TYPE = { static: 0.25, letters: 38 };

function wrap(ctx, text, width) {
 const lines = [];
 let line = "";
 for (const word of text.split(" ")) {
  const next = line ? `${line} ${word}` : word;
  if (ctx.measureText(next).width > width && line) {
   lines.push(line);
   line = word;
  } else line = next;
 }
 return [...lines, line];
}

// La pantalla escribe la frase letra a letra después de un chispazo de estática
function drawScreen(ctx, time) {
 const { width: w, height: h } = ctx.canvas;
 if (time < TYPE.static) {
  for (let y = 0; y < h; y += 4) {
   const grey = Math.floor(Math.random() * 200 + 30);
   ctx.fillStyle = `rgb(${grey}, ${grey}, ${grey})`;
   ctx.fillRect(0, y, w, 4);
  }
  return;
 }
 const glow = ctx.createRadialGradient(w / 2, h / 2, 10, w / 2, h / 2, w * 0.7);
 glow.addColorStop(0, "#1c2c6a");
 glow.addColorStop(1, "#05081a");
 ctx.fillStyle = glow;
 ctx.fillRect(0, 0, w, h);
 ctx.font = `800 30px ${FONT}`;
 ctx.textAlign = "center";
 ctx.textBaseline = "middle";
 const shown = ARCADE.intro.slice(0, Math.floor((time - TYPE.static) * TYPE.letters));
 const lines = wrap(ctx, ARCADE.intro, w - 50);
 let left = shown.length;
 lines.forEach((line, i) => {
  const part = line.slice(0, Math.max(0, left));
  left -= line.length + 1;
  ctx.fillStyle = "#f4f0ff";
  ctx.fillText(part, w / 2, h / 2 + (i - (lines.length - 1) / 2) * 38);
 });
 ctx.fillStyle = "rgba(0, 0, 0, 0.18)";
 for (let y = 0; y < h; y += 4) ctx.fillRect(0, y, w, 1);
}

function drawSpine(name, color) {
 const canvas = Object.assign(document.createElement("canvas"), { width: 72, height: 340 });
 const ctx = canvas.getContext("2d");
 ctx.fillStyle = color;
 ctx.fillRect(0, 0, 72, 340);
 ctx.fillStyle = "rgba(0, 0, 0, 0.25)";
 ctx.fillRect(0, 0, 72, 34);
 ctx.translate(36, 190);
 ctx.rotate(-Math.PI / 2);
 ctx.font = `800 30px ${FONT}`;
 ctx.textAlign = "center";
 ctx.textBaseline = "middle";
 ctx.fillStyle = color === SPINES[0] ? "#1c1a18" : "#f6f0e4";
 ctx.fillText(name, 0, 0, 280);
 const texture = new THREE.CanvasTexture(canvas);
 texture.colorSpace = THREE.SRGBColorSpace;
 return texture;
}

function useScreen() {
 return useMemo(() => {
  const canvas = Object.assign(document.createElement("canvas"), { width: 360, height: 270 });
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  const material = new THREE.MeshBasicMaterial({ color: "#070709", toneMapped: false });
  const at = ahead(CORNER_PROPS.tv, CORNER.turn, 0.8);
  const light = addWarmSource({ ...at, y: base + 0.9, color: "#8fb0ff", power: 0, reach: 4, flicker: 0.06 });
  const screen = { on: false, time: 0 };
  return {
   screen,
   material,
   toggle: () => {
    Object.assign(screen, { on: !screen.on, time: 0 });
    Object.assign(material, { map: screen.on ? texture : null, color: new THREE.Color(screen.on ? "#ffffff" : "#070709") });
    material.needsUpdate = true;
    if (screen.on) playSample("tele-encender", { x: CORNER_PROPS.tv.x, z: CORNER_PROPS.tv.z, gain: 0.5 });
    light.source.power = 0;
   },
   tick: (dt) => {
    if (!screen.on) return;
    screen.time += dt;
    if (screen.time < TYPE.static + ARCADE.intro.length / TYPE.letters + 0.2) {
     drawScreen(canvas.getContext("2d"), screen.time);
     texture.needsUpdate = true;
    }
    light.source.power = Math.min(1, screen.time * 3) * 0.9;
   },
   dispose: () => {
    light();
    texture.dispose();
    material.dispose();
   },
  };
 }, []);
}

function GameCase({ saga, index, material }) {
 const geometry = useMemo(createCase, []);
 const spine = useMemo(() => new THREE.MeshBasicMaterial({ map: drawSpine(saga.name, SPINES[index]) }), [saga, index]);
 const x = (index - 1) * (CASE.width + CASE.gap);
 useEffect(() => () => [geometry, spine.map, spine].forEach((one) => one.dispose()), [geometry, spine]);
 return (
  <group position={[x, CASE.y, 0]}>
   <mesh name={`caja de ${saga.name}`} geometry={geometry} material={material} castShadow />
   <mesh position={[0, CASE.tall / 2, CASE.deep / 2 + 0.002]} material={spine}>
    <planeGeometry args={[CASE.width, CASE.tall]} />
   </mesh>
  </group>
 );
}

// Junto a los recreativos, la consola de casa: al encenderla, la tele de tubo dice a qué juega David
export function ConsoleCorner() {
 const parts = useMemo(() => {
  const [tx, tz] = CORNER_SPOTS.tv, [cx, cz] = CORNER_SPOTS.console;
  return { crt: createCrt(), console: createConsole({ x: tx + 0.3 - cx, z: tz - 0.15 - cz }), pouf: createPouf(), rug: createCornerRug(), shelf: createCornerShelf() };
 }, []);
 const material = useMemo(() => growing({ gain: 1.6, cut: true }), []);
 const plastic = useMemo(() => new THREE.MeshLambertMaterial({ color: "#2a2630" }), []);
 const tv = useScreen();
 useEffect(() => {
  const lamp = addWarmSource({ x: CORNER.x, y: base + 1.4, z: CORNER.z, color: "#ffb070", power: 0.45, reach: 4.5, flicker: 0.03 });
  return () => {
   lamp();
   Object.values(parts).forEach((one) => one.dispose());
   [material, plastic].forEach((one) => one.dispose());
   tv.dispose();
  };
 }, [parts, material, plastic, tv]);
 useInteractable({
  position: { ...CORNER_PROPS.console, y: base },
  radius: 1.3,
  height: 1.1,
  priority: 1,
  hint: () => (tv.screen.on ? ARCADE.off : ARCADE.on),
  action: tv.toggle,
 });
 useInteractable({
  position: { ...ahead(CORNER_PROPS.shelf, CORNER.turn + SHELF_TURN, PICK.ahead), y: base },
  radius: PICK.radius,
  height: 1.3,
  hint: ARCADE.shelf,
  enabled: () => Boolean(ARCADE.why) || ARCADE.sagas.some((saga) => saga.why),
  action: () =>
   emit("open", {
    title: ARCADE.title,
    paragraphs: [ARCADE.why].filter(Boolean),
    features: ARCADE.sagas.map((saga) => (saga.why ? `${saga.name}. ${saga.why}` : saga.name)),
    featuresLabel: ARCADE.title,
    at: { x: CORNER_PROPS.shelf.x, y: base + 0.7, z: CORNER_PROPS.shelf.z, distance: 0.45 },
   }),
 });
 useFrame((_, delta) => tv.tick(Math.min(delta, 0.05)));
 if (import.meta.env.DEV) window.__world.corner = tv.screen;

 const at = ([x, z]) => [x, 0, z];
 return (
  <group name="rincón de la consola" position={[CORNER.x, base, CORNER.z]} rotation-y={CORNER.turn}>
   <mesh name="alfombra del rincón" geometry={parts.rug} material={material} receiveShadow />
   <mesh name="puf" geometry={parts.pouf} material={material} position={at(CORNER_SPOTS.pouf)} castShadow receiveShadow />
   <group name="tele de tubo" position={at(CORNER_SPOTS.tv)}>
    <mesh geometry={parts.crt} material={material} castShadow receiveShadow />
    <mesh name="pantalla de la tele de tubo" material={tv.material} position={[0, CRT.screen.y, CRT.screen.z]}>
     <planeGeometry args={[CRT.screen.width, CRT.screen.height]} />
    </mesh>
   </group>
   <mesh name="consola" geometry={parts.console} material={material} position={at(CORNER_SPOTS.console)} castShadow />
   <group name="estantería de juegos" position={at(CORNER_SPOTS.shelf)} rotation-y={SHELF_TURN}>
    <mesh geometry={parts.shelf} material={material} castShadow receiveShadow />
    {ARCADE.sagas.map((saga, i) => (
     <GameCase key={saga.id} saga={saga} index={i} material={plastic} />
    ))}
   </group>
  </group>
 );
}

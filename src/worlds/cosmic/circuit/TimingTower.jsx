import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import { CIRCUIT } from "../../../content/circuito";
import { useInteractable } from "../../../experience/interact";
import { emit, events, player } from "../../../experience/state";
import { circuitBoard } from "../../../game/scores";
import { TopTen } from "../../../ui/cards/Scores";
import { FONT, paintedTexture } from "../canvas";
import { TOWER, ahead, ground } from "../layout";
import { createTimingTower } from "./models";
import { race } from "./state";

const SIZE = { width: TOWER.width, height: 4.6, depth: 0.36 };
const FACE = { width: SIZE.width - 0.14, height: 4.2, y: 2.65, pixels: [600, 1830] };
// Los tiempos se piden al acercarse, como Rapier: quien no pasa por el foso no gasta una lectura
const LOAD_NEAR = 16;
const TEXT = { title: "#d8ff5c", sub: "#ff4fb0", rank: "#62f6e6", name: "#f4eefc", time: "#d8ff5c", soft: "#b9a6dc" };
const BASE = ground(TOWER.x, TOWER.z);

function header(ctx, width) {
 ctx.textAlign = "center";
 ctx.shadowColor = TEXT.title;
 ctx.shadowBlur = 18;
 ctx.fillStyle = TEXT.title;
 ctx.font = `800 120px ${FONT}`;
 ctx.fillText(CIRCUIT.board.title, width / 2, 110);
 ctx.shadowBlur = 0;
 ctx.fillStyle = TEXT.sub;
 ctx.font = `800 56px ${FONT}`;
 ctx.fillText(CIRCUIT.board.subtitle, width / 2, 210);
 ctx.fillStyle = "rgba(255, 79, 176, 0.6)";
 ctx.fillRect(40, 262, width - 80, 5);
}

function row(ctx, width, y, rank, name, time, strong) {
 ctx.textAlign = "left";
 ctx.fillStyle = strong ? TEXT.rank : TEXT.soft;
 ctx.font = `800 54px ${FONT}`;
 ctx.fillText(rank, 34, y);
 ctx.fillStyle = TEXT.name;
 ctx.font = `700 44px ${FONT}`;
 ctx.fillText(name, 120, y, 250);
 ctx.textAlign = "right";
 ctx.fillStyle = TEXT.time;
 ctx.font = `800 44px ${FONT}`;
 ctx.fillText(time, width - 30, y);
}

function paint(ctx, width, height, top) {
 ctx.fillStyle = "#120c24";
 ctx.fillRect(0, 0, width, height);
 ctx.textBaseline = "middle";
 header(ctx, width);
 if (!top?.rows.length) {
  ctx.textAlign = "center";
  ctx.fillStyle = TEXT.name;
  ctx.font = `700 46px ${FONT}`;
  (top ? CIRCUIT.board.empty : CIRCUIT.board.waiting).forEach((line, i) => ctx.fillText(line, width / 2, 700 + i * 70, width - 60));
 } else top.rows.forEach((one, i) => row(ctx, width, 340 + i * 118, String(i + 1), one.name, circuitBoard.format(one.score), i < 3));
 const mine = circuitBoard.myBest();
 if (mine) {
  ctx.fillStyle = "rgba(98, 246, 230, 0.12)";
  ctx.fillRect(16, 1560, width - 32, 110);
  row(ctx, width, 1615, CIRCUIT.board.you, mine.name ?? "", circuitBoard.format(mine.score), true);
 }
 if (top?.mode === "local") {
  ctx.textAlign = "center";
  ctx.fillStyle = TEXT.soft;
  ctx.font = `700 34px ${FONT}`;
  ctx.fillText(top.failed ? CIRCUIT.board.offline : CIRCUIT.board.local, width / 2, height - 60, width - 40);
 }
}

const card = () => ({
 variant: "cartel",
 kind: "circuito-top",
 wide: true,
 eyebrow: CIRCUIT.title,
 title: CIRCUIT.board.card,
 body: <TopTen board={circuitBoard} idle={CIRCUIT.board.idle} />,
 at: { x: TOWER.x, y: BASE + FACE.y, z: TOWER.z, distance: 0.7 },
});

// La torre de tiempos del foso: las dos caras enseñan lo mismo, una hacia el camino y otra hacia la pista
export function TimingTower({ material }) {
 const asked = useRef(false);
 const parts = useMemo(() => {
  const shown = { top: circuitBoard.peekTop() };
  const face = paintedTexture(...FACE.pixels, (ctx, width, height) => paint(ctx, width, height, shown.top));
  const show = (top) => {
   shown.top = top;
   face.redraw();
  };
  return { geometry: createTimingTower(SIZE), face, show, material: new THREE.MeshBasicMaterial({ map: face.texture, toneMapped: false, fog: false }) };
 }, []);

 useInteractable({
  position: ahead(TOWER, TOWER.turn, 1.3),
  radius: 2.2,
  sign: { x: TOWER.x, y: BASE + SIZE.height + 0.9, z: TOWER.z },
  hint: CIRCUIT.board.hint,
  enabled: () => !player.hidden && !race.driving,
  action: () => emit("open", card()),
 });

 useEffect(() => {
  const onScores = (event) => ["top", "saved"].includes(event.detail?.type) && parts.show(circuitBoard.peekTop());
  events.addEventListener(circuitBoard.channel, onScores);
  return () => {
   events.removeEventListener(circuitBoard.channel, onScores);
   [parts.geometry, parts.face.texture, parts.material].forEach((one) => one.dispose());
  };
 }, [parts]);

 useFrame(() => {
  if (asked.current || Math.hypot(player.position.x - TOWER.x, player.position.z - TOWER.z) > LOAD_NEAR) return;
  asked.current = true;
  circuitBoard.loadTop().then(parts.show);
 });

 return (
  <group name="torre de tiempos" position={[TOWER.x, BASE, TOWER.z]} rotation-y={TOWER.turn}>
   <mesh geometry={parts.geometry} material={material} castShadow />
   {[1, -1].map((side) => (
    <mesh key={side} name="cara de la torre de tiempos" position={[0, FACE.y, (side * (SIZE.depth / 2 + 0.01))]} rotation-y={side < 0 ? Math.PI : 0} material={parts.material}>
     <planeGeometry args={[FACE.width, FACE.height]} />
    </mesh>
   ))}
  </group>
 );
}

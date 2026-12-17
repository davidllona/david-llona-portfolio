import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import { CIRCUIT } from "../../../content/circuito";
import { useInteractable } from "../../../experience/interact";
import { emit, events, player } from "../../../experience/state";
import { circuitBoard } from "../../../game/scores";
import { TopTen } from "../../../ui/cards/Scores";
import { FONT, paintedTexture } from "../canvas";
import { LAP_BOARD, ahead, ground } from "../layout";
import { createLapBoard } from "./models";
import { race } from "./state";

const SIZE = { width: LAP_BOARD.width, height: 2.05, y: 1.7 };
// Los tiempos se piden al acercarse, como Rapier: quien no pasa por el garaje no gasta una lectura
const LOAD_NEAR = 16;
const TEXT = { title: "#d8ff5c", rank: "#62f6e6", name: "#f4eefc", time: "#d8ff5c", soft: "#b9a6dc" };

function paint(ctx, width, height, top) {
 ctx.fillStyle = "#120c24";
 ctx.fillRect(0, 0, width, height);
 ctx.textBaseline = "middle";
 ctx.textAlign = "center";
 ctx.shadowColor = TEXT.title;
 ctx.shadowBlur = 16;
 ctx.fillStyle = TEXT.title;
 let size = 80;
 ctx.font = `800 ${size}px ${FONT}`;
 while (ctx.measureText(CIRCUIT.board.title).width > width - 120) ctx.font = `800 ${(size -= 4)}px ${FONT}`;
 ctx.fillText(CIRCUIT.board.title, width / 2, 104);
 ctx.shadowBlur = 0;
 ctx.fillStyle = "rgba(255, 79, 176, 0.6)";
 ctx.fillRect(70, 180, width - 140, 5);
 if (!top?.rows.length) {
  ctx.fillStyle = TEXT.name;
  ctx.font = `700 56px ${FONT}`;
  (top ? CIRCUIT.board.empty : CIRCUIT.board.waiting).forEach((line, i) => ctx.fillText(line, width / 2, 400 + i * 84));
 } else {
  top.rows.forEach((row, i) => {
   const x = 50 + (i < 5 ? 0 : 510), y = 260 + (i % 5) * 100;
   ctx.textAlign = "left";
   ctx.fillStyle = i < 3 ? TEXT.rank : TEXT.soft;
   ctx.font = `800 52px ${FONT}`;
   ctx.fillText(String(i + 1), x, y);
   ctx.fillStyle = TEXT.name;
   ctx.font = `700 46px ${FONT}`;
   ctx.fillText(row.name, x + 64, y, 230);
   ctx.textAlign = "right";
   ctx.fillStyle = TEXT.time;
   ctx.font = `800 50px ${FONT}`;
   ctx.fillText(circuitBoard.format(row.score), x + 470, y);
  });
 }
 if (top?.mode === "local") {
  ctx.textAlign = "center";
  ctx.fillStyle = TEXT.soft;
  ctx.font = `700 36px ${FONT}`;
  ctx.fillText(CIRCUIT.board.local, width / 2, height - 44);
 }
}

const card = () => ({
 variant: "cartel",
 kind: "circuito-top",
 wide: true,
 eyebrow: CIRCUIT.title,
 title: CIRCUIT.board.card,
 body: <TopTen board={circuitBoard} idle={CIRCUIT.board.idle} />,
 at: { x: LAP_BOARD.x, y: ground(LAP_BOARD.x, LAP_BOARD.z) + SIZE.y, z: LAP_BOARD.z, distance: 0.7 },
});

export function LapBoard({ material }) {
 const asked = useRef(false);
 const parts = useMemo(() => {
  const shown = { top: circuitBoard.peekTop() };
  const face = paintedTexture(1080, 820, (ctx, width, height) => paint(ctx, width, height, shown.top));
  const show = (top) => {
   shown.top = top;
   face.redraw();
  };
  return { geometry: createLapBoard(SIZE), face, show, material: new THREE.MeshBasicMaterial({ map: face.texture, toneMapped: false, fog: false }) };
 }, []);
 const front = ahead(LAP_BOARD, LAP_BOARD.turn, 1.3);

 useInteractable({
  position: front,
  radius: 2.2,
  sign: { x: LAP_BOARD.x, y: ground(LAP_BOARD.x, LAP_BOARD.z) + SIZE.y + SIZE.height / 2 + 0.5, z: LAP_BOARD.z },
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
  if (asked.current || Math.hypot(player.position.x - LAP_BOARD.x, player.position.z - LAP_BOARD.z) > LOAD_NEAR) return;
  asked.current = true;
  circuitBoard.loadTop().then(parts.show);
 });

 return (
  <group name="tablón de las vueltas" position={[LAP_BOARD.x, ground(LAP_BOARD.x, LAP_BOARD.z), LAP_BOARD.z]} rotation-y={LAP_BOARD.turn}>
   <mesh geometry={parts.geometry} material={material} castShadow />
   <mesh name="cara del tablón de las vueltas" position={[0, SIZE.y, 0.066]} material={parts.material}>
    <planeGeometry args={[SIZE.width - 0.08, SIZE.height - 0.08]} />
   </mesh>
  </group>
 );
}

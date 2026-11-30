import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { ACHIEVEMENTS } from "../../../achievements/list";
import { isUnlocked, progressOf, unlockedCount } from "../../../achievements/store";
import { useInteractable } from "../../../experience/interact";
import { lambert } from "../../../experience/materials";
import { emit, events } from "../../../experience/state";
import { fontReady } from "../../../ui/fonts";
import { Glow } from "../buildings/Glow";
import { limb, merge, piece } from "../kit/geometry";
import { STONE, WOOD } from "../kit/palette";
import { TROPHIES, height } from "../layout";

// El escenario de los logros (objetivo 29): en el claro del este, detrás del
// poste de contacto. Una tarima de piedra, un tablón de madera bajo un
// tejadillo con las 24 medallas —dorada la conseguida, de hierro la que
// falta— y su nombre debajo, y delante, sobre un pedestal, una copa. Con la E
// se abre la vitrina de siempre (la de la barra de arriba), con el detalle.
// Las medallas son una malla con instancias: al conseguir un logro cambia su
// color y se repinta el tablón; no se crea nada nuevo.
const BOARD = { width: 6.0, height: 2.95, y: 0.7, z: -1.0 };
const COLS = 6; // (y cuatro filas)
const CANVAS = { width: 2048, height: 1007 };
// Dónde cae cada medalla en el tablón (en sus ejes: x a lo ancho, y de alto).
const cell = (i) => {
 const col = i % COLS, row = Math.floor(i / COLS);
 return [(-(COLS - 1) / 2 + col) * (BOARD.width / (COLS + 0.25)), BOARD.y + BOARD.height - 0.82 - row * 0.6];
};
const GOLD = new THREE.Color("#f2b632"), IRON = new THREE.Color("#4b4f58"), SOON = new THREE.Color("#33363c");
const FONT = '"Bricolage Grotesque"';

function createStage() {
 const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
 const w = BOARD.width, top = BOARD.y + BOARD.height;
 const parts = [
  // Tarima: dos losas bajas (se pisan) y una alfombra.
  piece(box(w + 1.5, 0.08, 3.9), { bottom: STONE.dark, top: STONE.mid, jitter: 0.02, vary: 0.08, position: [0, 0.04, 0.35] }),
  piece(box(w + 0.7, 0.07, 3.1), { bottom: STONE.mid, top: STONE.light, jitter: 0.015, vary: 0.08, position: [0, 0.115, 0.15] }),
  piece(box(1.5, 0.012, 2.3), { color: "#a3413a", vary: 0.05, position: [0, 0.157, 0.75] }),
  piece(box(1.3, 0.004, 2.1), { color: "#c35547", vary: 0.05, position: [0, 0.164, 0.75] }),
  // El tablón: marco oscuro y fondo (la cara pintada va aparte, encima).
  piece(box(w + 0.24, BOARD.height + 0.24, 0.12), { bottom: WOOD.dark, top: WOOD.mid, vary: 0.08, position: [0, BOARD.y + BOARD.height / 2, BOARD.z - 0.07] }),
  // Tejadillo a un agua, con su vuelo, y el caballete.
  piece(box(w + 1.1, 0.1, 1.2), { bottom: "#7a3b2e", top: "#b5553f", vary: 0.1, position: [0, top + 0.42, BOARD.z + 0.2], rotation: [0.3, 0, 0] }),
  piece(box(w + 1.2, 0.12, 0.16), { color: WOOD.dark, position: [0, top + 0.6, BOARD.z - 0.36] }),
  // Pedestal de la copa.
  piece(box(0.72, 0.5, 0.72), { bottom: STONE.dark, top: STONE.light, jitter: 0.02, vary: 0.1, position: [0, 0.4, 0.7] }),
  piece(box(0.86, 0.08, 0.86), { color: STONE.light, position: [0, 0.68, 0.7] }),
 ];
 // Tejas: hiladas sobre el tejadillo.
 for (let k = 0; k < 4; k++) parts.push(piece(box(w + 1.14, 0.04, 0.3), { color: k % 2 ? "#c9634a" : "#a94a38", vary: 0.12, seed: k + 2, position: [0, top + 0.58 - k * 0.085, BOARD.z - 0.22 + k * 0.28], rotation: [0.3, 0, 0] }));
 // Pies derechos, con su zapata de piedra y su farol colgado de un brazo.
 for (const side of [-1, 1]) {
  const x = side * (w / 2 + 0.3);
  parts.push(
   piece(limb(0.13, 0.1, top + 0.5, 6), { bottom: WOOD.dark, top: WOOD.mid, vary: 0.08, position: [x, 0, BOARD.z] }),
   piece(new THREE.CylinderGeometry(0.22, 0.28, 0.3, 6), { bottom: STONE.dark, top: STONE.light, position: [x, 0.15, BOARD.z] }),
   piece(box(0.07, 0.07, 0.75), { color: WOOD.dark, position: [x, 2.55, BOARD.z + 0.36] }),
   piece(box(0.02, 0.24, 0.02), { color: "#2a2622", position: [x, 2.4, BOARD.z + 0.68] }),
   piece(new THREE.ConeGeometry(0.15, 0.1, 4).rotateY(Math.PI / 4), { color: "#2a2622", position: [x, 2.3, BOARD.z + 0.68] }),
   // Banderola.
   piece(box(0.5, 1.1, 0.03), { bottom: "#e8743b", top: "#f29a55", vary: 0.06, position: [x + side * 0.42, 2.2, BOARD.z + 0.02] }),
   piece(new THREE.CylinderGeometry(0.02, 0.02, 0.66, 5).rotateZ(Math.PI / 2), { color: WOOD.dark, position: [x + side * 0.36, 2.78, BOARD.z + 0.02] }),
  );
 }
 // La copa: pie, tallo, cuenco y dos asas.
 const cup = [0, 0.72, 0.7];
 parts.push(
  piece(new THREE.CylinderGeometry(0.18, 0.22, 0.07, 10), { bottom: "#b98522", top: "#f2c94c", position: [cup[0], cup[1] + 0.035, cup[2]] }),
  piece(new THREE.CylinderGeometry(0.045, 0.07, 0.2, 8), { color: "#d9a52e", position: [cup[0], cup[1] + 0.17, cup[2]] }),
  piece(new THREE.CylinderGeometry(0.26, 0.1, 0.36, 12), { bottom: "#c9962a", top: "#ffd95e", vary: 0.06, position: [cup[0], cup[1] + 0.45, cup[2]] }),
  piece(new THREE.TorusGeometry(0.262, 0.03, 5, 14).rotateX(Math.PI / 2), { color: "#ffe07a", position: [cup[0], cup[1] + 0.63, cup[2]] }),
  ...[-1, 1].map((side) => piece(new THREE.TorusGeometry(0.11, 0.025, 5, 9, Math.PI), { color: "#e6b53a", position: [cup[0] + side * 0.24, cup[1] + 0.48, cup[2]], rotation: [0, 0, -side * Math.PI / 2] })),
 );
 return merge(parts);
}

// La cara del tablón: el título con el recuento y, bajo cada medalla, su cinta y su nombre.
function drawBoard(ctx) {
 const { width: W, height: H } = CANVAS;
 const gradient = ctx.createLinearGradient(0, 0, 0, H);
 gradient.addColorStop(0, "#5b3d2a");
 gradient.addColorStop(1, "#4a3122");
 ctx.fillStyle = gradient;
 ctx.fillRect(0, 0, W, H);
 // Tablas.
 ctx.strokeStyle = "rgba(20, 10, 4, 0.35)";
 ctx.lineWidth = 3;
 for (let k = 1; k < 9; k++) {
  ctx.beginPath();
  ctx.moveTo((W / 9) * k, 0);
  ctx.lineTo((W / 9) * k, H);
  ctx.stroke();
 }
 ctx.textAlign = "center";
 ctx.textBaseline = "middle";
 ctx.fillStyle = "#ffe9c4";
 ctx.font = `800 92px ${FONT}`;
 ctx.fillText("LOGROS", W / 2 - 120, 96);
 ctx.fillStyle = "#ffb469";
 ctx.fillText(`${unlockedCount()}/${ACHIEVEMENTS.length}`, W / 2 + 250, 96);
 const sx = W / BOARD.width, sy = H / BOARD.height;
 ACHIEVEMENTS.forEach((achievement, i) => {
  const [x, y] = cell(i);
  const px = W / 2 + x * sx, py = (BOARD.y + BOARD.height - y) * sy;
  const done = isUnlocked(achievement.id);
  // Cinta: dos tiras que bajan a la medalla.
  ctx.fillStyle = done ? "#d2453a" : "#3a2a20";
  for (const side of [-1, 1]) {
   ctx.beginPath();
   ctx.moveTo(px + side * 30, py - 92);
   ctx.lineTo(px + side * 8, py - 92);
   ctx.lineTo(px + side * 2, py - 40);
   ctx.lineTo(px + side * 28, py - 50);
   ctx.closePath();
   ctx.fill();
  }
  // Nombre, en uno o dos renglones.
  ctx.fillStyle = done ? "#fff3dc" : achievement.ready ? "#c9ad8c" : "#8f775f";
  ctx.font = `${done ? 700 : 600} 27px ${FONT}`;
  // (Un renglón, apretado si hace falta; el progreso, si lleva cuenta y aún no está, al lado.)
  const goal = achievement.goal ?? 1, progress = progressOf(achievement.id);
  const counting = !done && goal > 1 && achievement.ready;
  ctx.fillText(counting ? `${achievement.name} · ${progress}/${goal}` : achievement.name, px, py + 80, 318);
 });
}

export function Trophies() {
 const { x, z, turn } = TROPHIES;
 const y = height(x, z);
 const stage = useMemo(createStage, []);
 const material = useMemo(() => lambert(), []);
 const medals = useRef(null);
 const face = useMemo(() => {
  const canvas = document.createElement("canvas");
  canvas.width = CANVAS.width;
  canvas.height = CANVAS.height;
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  return { canvas, texture, material: new THREE.MeshLambertMaterial({ map: texture }) };
 }, []);
 const medal = useMemo(() => {
  // Disco con canto y una estrella en relieve, de cara a +z.
  const parts = [piece(new THREE.CylinderGeometry(0.17, 0.17, 0.05, 14).rotateX(Math.PI / 2), { bottom: "#bdbdbd", top: "#ffffff" }), piece(new THREE.TorusGeometry(0.165, 0.022, 5, 14), { color: "#e9e9e9", position: [0, 0, 0.02] })];
  for (let k = 0; k < 5; k++) parts.push(piece(new THREE.ConeGeometry(0.045, 0.11, 3), { color: "#ffffff", position: [Math.sin((k / 5) * Math.PI * 2) * 0.06, Math.cos((k / 5) * Math.PI * 2) * 0.06, 0.035], rotation: [0, 0, -(k / 5) * Math.PI * 2] }));
  return merge(parts);
 }, []);
 const medalMaterial = useMemo(() => lambert(), []);

 // Pinta el tablón y da a cada medalla su color: al montar y cada vez que cambia un logro.
 useEffect(() => {
  let live = true;
  const refresh = () => {
   if (!live) return;
   drawBoard(face.canvas.getContext("2d"));
   face.texture.needsUpdate = true;
   const mesh = medals.current;
   if (!mesh) return;
   ACHIEVEMENTS.forEach((achievement, i) => mesh.setColorAt(i, isUnlocked(achievement.id) ? GOLD : achievement.ready ? IRON : SOON));
   mesh.instanceColor.needsUpdate = true;
   if (import.meta.env.DEV) window.__world.trophies = { gold: ACHIEVEMENTS.filter((achievement) => isUnlocked(achievement.id)).length, total: ACHIEVEMENTS.length, at: { x, z } }; // para las pruebas automáticas
  };
  const helper = new THREE.Object3D();
  ACHIEVEMENTS.forEach((_, i) => {
   const [mx, my] = cell(i);
   helper.position.set(mx, my, BOARD.z + 0.05);
   helper.updateMatrix();
   medals.current.setMatrixAt(i, helper.matrix);
  });
  medals.current.instanceMatrix.needsUpdate = true;
  refresh();
  fontReady(`800 92px ${FONT}`).then(refresh);
  events.addEventListener("achievement", refresh);
  events.addEventListener("achievement-progress", refresh);
  return () => {
   live = false;
   events.removeEventListener("achievement", refresh);
   events.removeEventListener("achievement-progress", refresh);
  };
 }, [face, x, z]);
 useEffect(
  () => () => {
   stage.dispose();
   medal.dispose();
   material.dispose();
   medalMaterial.dispose();
   face.texture.dispose();
   face.material.dispose();
  },
  [stage, medal, material, medalMaterial, face],
 );
 const front = { x: x + Math.sin(turn) * 1.9, z: z + Math.cos(turn) * 1.9 };
 const click = useInteractable({ position: front, radius: 3.2, height: 3.1, hint: "Ver los logros", action: () => emit("achievements", {}) });
 return (
  <group position={[x, y, z]} rotation-y={turn} {...click}>
   <mesh name="escenario de los logros" userData={{ rests: 0 }} geometry={stage} material={material} castShadow receiveShadow />
   <mesh name="tablón de los logros" material={face.material} position={[0, BOARD.y + BOARD.height / 2, BOARD.z]}>
    <planeGeometry args={[BOARD.width, BOARD.height]} />
   </mesh>
   <instancedMesh ref={medals} name="medallas" args={[medal, medalMaterial, ACHIEVEMENTS.length]} castShadow />
   {/* Los dos faroles, de noche. */}
   {[-1, 1].map((side) => (
    <Glow key={side} power={0.75} reach={8} forward={0.6} drop={0.4} night={2.4} position={[side * (BOARD.width / 2 + 0.3), 2.16, BOARD.z + 0.68]}>
     <boxGeometry args={[0.17, 0.2, 0.17]} />
    </Glow>
   ))}
  </group>
 );
}

import * as THREE from "three";
import { unlit } from "../../../experience/materials";
import { paintedTexture } from "../canvas";

const SIZE = { width: 1024, height: 576 };
const FACE = 'Georgia, "Times New Roman", serif';
const INK = "#f4ead2";
const AWAY = 0.2;

function frameLines(ctx, width, height) {
 ctx.strokeStyle = INK;
 for (const [inset, line] of [[34, 6], [50, 2]]) {
  ctx.lineWidth = line;
  ctx.strokeRect(inset, inset, width - inset * 2, height - inset * 2);
 }
 ctx.fillStyle = INK;
 for (const [x, y] of [[50, 50], [width - 50, 50], [50, height - 50], [width - 50, height - 50]]) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(Math.PI / 4);
  ctx.fillRect(-13, -13, 26, 26);
  ctx.restore();
 }
}

function wrap(ctx, text, room) {
 const lines = [""];
 for (const word of text.split(" ")) {
  const longer = `${lines.at(-1)} ${word}`.trim();
  if (ctx.measureText(longer).width <= room) lines[lines.length - 1] = longer;
  else lines.push(word);
 }
 return lines;
}

function paint(ctx, width, height, { over, text, title }) {
 ctx.fillStyle = "#050403";
 ctx.fillRect(0, 0, width, height);
 frameLines(ctx, width, height);
 ctx.textAlign = "center";
 ctx.textBaseline = "middle";
 const size = title ? 92 : 72, line = size * 1.22;
 ctx.font = `${title ? "700" : "italic 400"} ${size}px ${FACE}`;
 const lines = wrap(ctx, text, width - 190);
 const top = height / 2 - ((lines.length - 1) * line) / 2 + (over ? 38 : 0);
 lines.forEach((one, i) => ctx.fillText(one, width / 2, top + i * line));
 if (!over) return;
 ctx.font = `italic 400 46px ${FACE}`;
 ctx.fillText(over, width / 2, top - line / 2 - 56);
}

// Las cartelas del cine mudo: un solo lienzo que se repinta al cambiar de texto y tapa el encuadre entero
export function createCard(camera) {
 let shown = { text: "" };
 const painted = paintedTexture(SIZE.width, SIZE.height, (ctx, width, height) => paint(ctx, width, height, shown));
 const material = unlit({ map: painted.texture, fog: false, transparent: true, depthTest: false, depthWrite: false });
 const high = 2 * AWAY * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
 const mesh = new THREE.Mesh(new THREE.PlaneGeometry(high * camera.aspect, high), material);
 Object.assign(mesh, { renderOrder: 100, frustumCulled: false });
 const show = (content) => {
  if (shown !== content) {
   shown = content;
   painted.redraw();
  }
  mesh.visible = true;
  mesh.quaternion.copy(camera.quaternion);
  mesh.position.set(0, 0, -AWAY).applyQuaternion(camera.quaternion).add(camera.position);
 };
 const dispose = () => [mesh.geometry, material, painted.texture].forEach((one) => one.dispose());
 return { mesh, show, dispose };
}

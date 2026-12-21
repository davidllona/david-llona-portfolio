import * as THREE from "three";
import { attribute, float, mix, positionGeometry, sin, smoothstep, texture, vec2, vec3 } from "three/tsl";
import { withSeeThrough } from "../../experience/environment/seeThrough";
import { lambert } from "../../experience/materials";
import { uniforms } from "../../experience/theme";
import { merge, piece, tube } from "../living/kit/geometry";

export const PUMPKIN = { radius: 0.42, tall: 0.8 };
const RIBS = 8;
const CELL = 256;
// Lo que abarca cada cara tallada sobre la calabaza, en metros
const WINDOW = { width: 0.86, height: 0.64, y: 0.31 };

export function createShell() {
 const body = new THREE.SphereGeometry(PUMPKIN.radius, 24, 10);
 const points = body.attributes.position;
 for (let i = 0; i < points.count; i++) {
  const x = points.getX(i), y = points.getY(i), z = points.getZ(i);
  const rib = 1 + 0.075 * Math.cos(Math.atan2(x, z) * RIBS);
  points.setXYZ(i, x * rib, y * 0.76 + 0.31, z * rib);
 }
 return merge([
  piece(body, { bottom: "#b8591a", top: "#f2973a", vary: 0.06 }),
  piece(tube([[0, 0.58, 0], [0.02, 0.7, -0.01], [0.09, 0.78, 0.01], [0.17, 0.77, 0.03]], (t) => 0.055 * (1 - t) + 0.02, { sides: 5, segments: 5 }), { color: "#46542c" }),
 ]);
}

const shape = (points) => (pen) => {
 points.forEach(([x, y], i) => pen[i ? "lineTo" : "moveTo"](x, y));
 pen.closePath();
};
const both = (points) => [shape(points), shape(points.map(([x, y]) => [CELL - x, y]))];
const round = (x, y, rx, ry, turn = 0) => (pen) => {
 pen.moveTo(x + rx * Math.cos(turn), y + rx * Math.sin(turn));
 pen.ellipse(x, y, rx, ry, turn, 0, Math.PI * 2);
};

// Tres caras: la pícara de media sonrisa, la dormilona asustada y la que saca un diente
const FACES = [
 [...both([[54, 104], [82, 66], [108, 108], [84, 116]]), shape([[128, 122], [139, 142], [117, 142]]), shape([[46, 152], [84, 166], [96, 150], [108, 172], [140, 174], [152, 152], [166, 168], [212, 140], [190, 186], [152, 206], [132, 192], [116, 208], [78, 194]])],
 [round(82, 92, 21, 28, 0.18), round(174, 92, 21, 28, -0.18), round(120, 136, 5, 7, 0.3), round(136, 136, 5, 7, -0.3), round(128, 184, 32, 23)],
 [shape([[52, 86], [106, 100], [100, 122], [66, 118]]), shape([[204, 86], [150, 100], [156, 122], [190, 118]]), shape([[128, 128], [142, 146], [114, 146]]), shape([[58, 160], [198, 160], [184, 192], [152, 204], [152, 186], [128, 186], [128, 208], [88, 200]])],
];

// Rojo, el hueco por el que se ve la vela; verde, el canto de la corteza, que también se alumbra
function drawFaces() {
 const canvas = document.createElement("canvas");
 canvas.width = CELL * FACES.length;
 canvas.height = CELL;
 const pen = canvas.getContext("2d");
 pen.globalCompositeOperation = "lighter";
 pen.lineJoin = "round";
 FACES.forEach((cuts, i) => {
  pen.save();
  pen.translate(i * CELL, 0);
  pen.beginPath();
  for (const cut of cuts) cut(pen);
  pen.fillStyle = "#f00";
  pen.fill();
  pen.fillStyle = pen.strokeStyle = "#0f0";
  pen.lineWidth = 13;
  pen.fill();
  pen.stroke();
  pen.restore();
 });
 const map = new THREE.CanvasTexture(canvas);
 map.anisotropy = 4;
 return map;
}

// «level» apaga todas a la vez, como las ventanas de día; lo que alumbra cada una va en su atributo «lit»
export function createPumpkinMaterial(level = float(1)) {
 const map = drawFaces();
 const material = withSeeThrough(lambert());
 const at = positionGeometry;
 const carving = texture(map, vec2(at.x.div(WINDOW.width).add(0.5).clamp(0.02, 0.98).add(attribute("face", "float")).div(FACES.length), at.y.sub(WINDOW.y).div(WINDOW.height).add(0.5)));
 const front = smoothstep(0.04, 0.12, at.z);
 const hole = carving.r.mul(front), edge = carving.g.mul(front).sub(hole).max(0);
 const phase = attribute("face", "float").mul(2.1).add(attribute("spark", "float"));
 const flame = sin(uniforms.uTime.mul(8.3).add(phase)).mul(sin(uniforms.uTime.mul(5.1).add(phase.mul(1.7)))).mul(0.14).add(0.94);
 const light = attribute("lit", "float").mul(level).mul(flame);
 const skin = attribute("color", "vec3");
 material.colorNode = mix(mix(skin, skin.mul(0.6), edge), vec3(0.035, 0.012, 0.006), hole);
 const candle = mix(vec3(1.5, 0.82, 0.26), vec3(1.15, 0.36, 0.06), smoothstep(0.12, 0.5, at.y));
 material.emissiveNode = candle.mul(hole.add(edge.mul(0.42))).add(skin.mul(vec3(0.16, 0.2, 0.14))).mul(light);
 return { material, dispose: () => (map.dispose(), material.dispose()) };
}

import * as THREE from "three";
import { attribute, float, mix, normalView, positionGeometry, sin, smoothstep, uniform, vec2, vec3 } from "three/tsl";
import { unlit } from "../../experience/materials";
import { uniforms } from "../../experience/theme";

export const GHOST = { tall: 1.2 };
const SIDES = 28, ROWS = 16, HEM = 7;
// El contorno de la sábana, de abajo arriba: [radio, altura]
const OUTLINE = [[0.43, 0], [0.37, 0.16], [0.32, 0.36], [0.29, 0.56], [0.275, 0.72], [0.27, 0.86], [0.255, 0.98], [0.2, 1.1], [0.11, 1.18], [0, 1.2]];
const ARM = { y: 0.66, spread: 0.13, wide: 0.5, reach: 0.2, lift: 0.1 };
const FACE = { eye: [0.092, 0.93], size: [0.042, 0.066], mouth: [0, 0.77], open: [0.04, 0.058] };

function createSheet() {
 const curve = new THREE.CatmullRomCurve3(OUTLINE.map(([r, y]) => new THREE.Vector3(r, y, 0)));
 const rows = Array.from({ length: ROWS + 1 }, (_, i) => curve.getPoint(i / ROWS)).map((p) => new THREE.Vector2(Math.max(0, p.x), p.y));
 const sheet = new THREE.LatheGeometry(rows, SIDES);
 const points = sheet.attributes.position;
 for (let i = 0; i < points.count; i++) {
  const x = points.getX(i), y = points.getY(i), z = points.getZ(i), angle = Math.atan2(x, z), low = 1 - y / GHOST.tall;
  const fold = 1 + Math.cos(angle * HEM) * 0.09 * low * low;
  // Los brazos levantan la tela por los dos lados
  const side = Math.exp(-(((Math.abs(angle) - Math.PI / 2 + 0.25) / ARM.wide) ** 2)), arm = Math.exp(-(((y - ARM.y) / ARM.spread) ** 2)) * side;
  points.setXYZ(i, x * fold + Math.sign(x) * arm * ARM.reach, y + arm * ARM.lift + Math.cos(angle * HEM) * 0.05 * low ** 3, z * fold + arm * 0.06);
 }
 return sheet;
}

const paint = (geometry, { solid = 0, foot = 0 } = {}) => {
 const count = geometry.attributes.position.count;
 geometry.deleteAttribute("uv");
 geometry.setAttribute("solid", new THREE.BufferAttribute(new Float32Array(count).fill(solid), 1));
 geometry.setAttribute("foot", new THREE.BufferAttribute(new Float32Array(count).fill(foot), 1));
 return geometry;
};

function join(parts) {
 const joined = new THREE.BufferGeometry(), index = [];
 let base = 0;
 for (const part of parts) {
  for (let i = 0; i < part.index.count; i++) index.push(part.index.getX(i) + base);
  base += part.attributes.position.count;
 }
 for (const name of ["position", "normal", "solid", "foot"]) joined.setAttribute(name, new THREE.Float32BufferAttribute(parts.flatMap((part) => Array.from(part.attributes[name].array)), parts[0].attributes[name].itemSize));
 joined.setIndex(index);
 parts.forEach((part) => part.dispose());
 return joined;
}

// «walks»: asoman dos botines por debajo. «alien»: con las antenas marcadas bajo la sábana
export function createGhost({ walks = false, alien = false } = {}) {
 const sheet = createSheet();
 sheet.computeVertexNormals();
 const parts = [paint(sheet)];
 if (walks) {
  parts[0].translate(0, 0.13, 0);
  for (const side of [-1, 1]) {
   const boot = new THREE.SphereGeometry(0.085, 8, 6).scale(0.85, 0.7, 1.45).translate(side * 0.13, 0.06, 0.05);
   parts.push(paint(boot, { solid: 1, foot: side }), paint(new THREE.CylinderGeometry(0.05, 0.06, 0.16, 7).translate(side * 0.13, 0.15, 0), { solid: 1, foot: side }));
  }
 }
 if (alien) {
  const top = walks ? 0.13 : 0;
  for (const side of [-1, 1]) {
   parts.push(paint(new THREE.CylinderGeometry(0.02, 0.05, 0.3, 7).translate(0, 0.15, 0).rotateZ(-side * 0.38).translate(side * 0.09, 1.1 + top, 0)), paint(new THREE.SphereGeometry(0.06, 10, 8).translate(side * 0.215, 1.41 + top, 0)));
  }
 }
 const ghost = join(parts);
 ghost.userData.lift = walks ? 0.13 : 0;
 return ghost;
}

// «fade» y «step» son atributos por copia o, si el fantasma va suelto, uniformes
export function createGhostMaterial({ lift = 0, fade = uniform(0), step = float(0) } = {}) {
 const material = unlit({ transparent: true, side: THREE.DoubleSide });
 const at = positionGeometry, tall = at.y.sub(lift).div(GHOST.tall).clamp(0, 1), low = tall.oneMinus();
 const solid = attribute("solid", "float"), foot = attribute("foot", "float");
 const { uTime } = uniforms, wave = sin(at.x.mul(9).add(at.y.mul(6)).sub(uTime.mul(3.1)).add(step)), other = sin(at.z.mul(8).add(at.y.mul(5)).sub(uTime.mul(2.6)).add(step));
 const cloth = vec3(wave.mul(0.05), 0, other.mul(0.05).sub(lift ? 0 : 0.16)).mul(low.mul(low)).mul(solid.oneMinus());
 const stride = sin(step.mul(foot).add(foot.mul(1.57)));
 material.positionNode = at.add(cloth).add(vec3(0, stride.max(0).mul(0.09), sin(step.mul(foot)).mul(0.13)).mul(foot.abs()));

 const face = vec2(at.x.abs(), at.y.sub(lift)), front = smoothstep(0.02, 0.08, at.z);
 const spot = (centre, size) => smoothstep(1.12, 0.92, face.sub(vec2(...centre)).div(vec2(...size)).length());
 const dark = spot(FACE.eye, FACE.size).max(spot(FACE.mouth, FACE.open)).mul(front).mul(solid.oneMinus());
 const rim = normalView.z.abs().oneMinus();
 const folds = normalView.y.mul(0.16).add(normalView.x.mul(0.12)).add(0.74);
 const sheet = mix(vec3(0.24, 0.4, 0.78), vec3(0.6, 0.72, 0.88), tall).mul(folds).add(vec3(0.3, 0.55, 0.95).mul(rim.pow(2)).mul(0.6));
 material.colorNode = mix(mix(sheet, vec3(0.05, 0.05, 0.13), dark), vec3(0.16, 0.12, 0.2), solid);
 const veil = mix(lift ? float(0.6) : float(0.04), 0.82, smoothstep(0, 0.5, tall)).max(dark);
 material.opacityNode = mix(veil, float(1), solid).mul(fade);
 return material;
}

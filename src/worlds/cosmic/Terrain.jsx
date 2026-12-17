import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import { attribute, mix, smoothstep, vec3 } from "three/tsl";
import { lambert } from "../../experience/materials";
import { rig } from "../../experience/state";
import { GRID, RAISED, raisedAt } from "./circuit/track";
import { REACH, noiseAt, onSphere } from "./globe";
import { LIQUID_LEVEL, NEAR, PLAZA, edge, ground, pathDistance } from "./layout";
import { liquid, night } from "./materials";

const COARSE = { coarse: true };
const tones = (list) => list.map((c) => new THREE.Color(c));
const PLAIN = tones(["#8c4a77", "#985684", "#7e416c"]);
const TEAL = new THREE.Color("#16a394"), MAGENTA = new THREE.Color("#c13fa6"), LIME = new THREE.Color("#b7e84e"), INK = new THREE.Color("#4f2a86"), BED = new THREE.Color("#0f8a88");
const smooth = (a, b, x) => {
 const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
 return t * t * (3 - 2 * t);
};

function createLand() {
 const AROUND = 156, FINE = 52, WIDE = 27;
 const hash = (i, j) => {
  const v = Math.sin(i * 12.9898 + j * 78.233) * 43758.5453;
  return v - Math.floor(v);
 };
 const rings = [0.01];
 for (let j = 1; j <= FINE; j++) rings.push(j);
 for (let j = 1; j <= WIDE; j++) rings.push(FINE + (j / WIDE) * (REACH - 1.2 - FINE));
 const nodes = rings.map((d, j) =>
  Array.from({ length: AROUND }, (_, i) => {
   const loose = j > 0 && j < rings.length - 1 ? 0.5 : 0;
   const angle = ((i + (hash(i, j) - 0.5) * loose) / AROUND) * Math.PI * 2, r = d + (hash(i + 31, j + 17) - 0.5) * loose * (rings[Math.min(rings.length - 1, j + 1)] - d);
   const x = Math.cos(angle) * r, z = Math.sin(angle) * r;
   return [x, ground(x, z), z];
  }),
 );
 const near = [], far = [];
 for (let j = 0; j < rings.length - 1; j++) {
  for (let i = 0; i < AROUND; i++) {
   const a = nodes[j][i], b = nodes[j][(i + 1) % AROUND], c = nodes[j + 1][i], d = nodes[j + 1][(i + 1) % AROUND];
   if ([a, b, c, d].every((p) => raisedAt(RAISED.skip, p[0], p[2]))) continue;
   const into = edge((a[0] + d[0]) / 2, (a[2] + d[2]) / 2) > -NEAR ? near : far;
   for (const tri of (i + j) % 2 ? [[a, c, b], [b, c, d]] : [[a, c, d], [a, d, b]]) for (const point of tri) into.push(point[0], point[1], point[2]);
  }
 }
 for (let j = 0; j < GRID.rows - 1; j++) {
  for (let i = 0; i < GRID.cols - 1; i++) {
   if (!RAISED.fill[j * GRID.cols + i]) continue;
   const corner = (di, dj) => {
    const x = GRID.minX + i + di, z = GRID.minZ + j + dj;
    return [x, ground(x, z), z];
   };
   const a = corner(0, 0), b = corner(1, 0), c = corner(0, 1), d = corner(1, 1);
   for (const tri of [[a, c, b], [b, c, d]]) for (const point of tri) near.push(point[0], point[1], point[2]);
  }
 }
 return { near: paint(near), far: paint(far) };
}
// Color y normal van por vértice, sacados del mismo sitio para todos los triángulos que lo comparten: el suelo sale liso, sin triángulos de luz
function slopeAt(x, z) {
 const step = 0.35;
 return new THREE.Vector3(ground(x - step, z) - ground(x + step, z), step * 2, ground(x, z - step) - ground(x, z + step)).normalize();
}
function colourAt(x, y, z, normal, color) {
 const p = [0, 0, 0];
 onSphere(x, z, p);
 const inside = smooth(-4, 1.5, edge(x, z));
 const patch = noiseAt(p, 0.16, 3) * 0.7 + noiseAt(p, 0.45, 9) * 0.3;
 color.copy(PLAIN[0]).lerp(PLAIN[1], smooth(0.5, 0.75, patch)).lerp(PLAIN[2], smooth(0.5, 0.25, patch));
 if (inside < 1) {
  const band = noiseAt(p, 0.035, 40) * 2 - 1;
  const wild = TEAL.clone().lerp(MAGENTA, smooth(-0.1, 0.25, band)).lerp(LIME, smooth(2.2, 4.2, y) * smooth(0.1, -0.3, band));
  wild.lerp(INK, smooth(0.9, 0.75, normal.y) * 0.5);
  color.lerp(wild, 1 - inside);
 }
 if (y < LIQUID_LEVEL + 0.15) color.lerp(BED, smooth(LIQUID_LEVEL + 0.15, LIQUID_LEVEL - 0.3, y));
 return color;
}
function paint(triangles) {
 const geometry = new THREE.BufferGeometry();
 const position = new THREE.Float32BufferAttribute(triangles, 3);
 geometry.setAttribute("position", position);
 const count = position.count;
 const colors = new Float32Array(count * 3), normals = new Float32Array(count * 3), ways = new Float32Array(count), squares = new Float32Array(count);
 const color = new THREE.Color(), a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), face = new THREE.Vector3();
 for (let i = 0; i < count; i += 3) {
  a.fromBufferAttribute(position, i), b.fromBufferAttribute(position, i + 1), c.fromBufferAttribute(position, i + 2);
  if (face.copy(b).sub(a).cross(c.clone().sub(a)).y < 0) {
   position.setXYZ(i + 1, c.x, c.y, c.z);
   position.setXYZ(i + 2, b.x, b.y, b.z);
  }
 }
 // Cada vértice lo comparten hasta seis triángulos: se calcula una vez
 const done = new Map();
 for (let i = 0; i < count; i++) {
  const x = position.getX(i), y = position.getY(i), z = position.getZ(i), key = `${x.toFixed(3)},${z.toFixed(3)}`;
  let vertex = done.get(key);
  if (!vertex) {
   const normal = slopeAt(x, z);
   vertex = { normal, color: colourAt(x, y, z, normal, color).clone(), way: edge(x, z) > -0.5 ? Math.min(4, pathDistance(x, z)) : 4, square: smooth(PLAZA.r + 0.8, PLAZA.r - 0.4, Math.hypot(x - PLAZA.x, z - PLAZA.z)) };
   done.set(key, vertex);
  }
  vertex.normal.toArray(normals, i * 3);
  vertex.color.toArray(colors, i * 3);
  ways[i] = vertex.way;
  squares[i] = vertex.square;
 }
 geometry.setAttribute("color", new THREE.BufferAttribute(colors, 3));
 geometry.setAttribute("normal", new THREE.BufferAttribute(normals, 3));
 geometry.setAttribute("way", new THREE.BufferAttribute(ways, 1));
 geometry.setAttribute("square", new THREE.BufferAttribute(squares, 1));
 geometry.computeBoundingSphere();
 return geometry;
}

// La distancia al camino va por vértice para que el borde salga liso: los caminos son una banda clara y la plaza, piedra violeta con su borde oscuro
function createSoil() {
 const material = lambert({ vertexColors: false, flatShading: false });
 const day = attribute("color", "vec3"), way = attribute("way", "float"), square = attribute("square", "float");
 const stone = smoothstep(1.22, 1.08, way), rim = stone.mul(smoothstep(0.62, 0.98, way));
 const shade = day.dot(vec3(0.3, 0.55, 0.15)).mul(0.5).add(0.55);
 const paving = mix(mix(vec3(0.62, 0.57, 0.7), vec3(0.4, 0.34, 0.5), square), mix(vec3(0.3, 0.24, 0.38), vec3(0.12, 0.08, 0.2), square), rim);
 const dark = mix(vec3(0.075, 0.032, 0.13).mul(shade), mix(vec3(0.19, 0.16, 0.28), vec3(0.07, 0.055, 0.12), rim), stone);
 material.colorNode = mix(mix(day, paving, stone), dark, night);
 material.emissiveNode = vec3(0.04, 0.035, 0.08).mul(stone.sub(rim)).mul(night);
 return material;
}

export function Terrain() {
 const land = useMemo(createLand, []);
 const soil = useMemo(createSoil, []);
 const pool = useMemo(() => new THREE.RingGeometry(0.3, REACH - 0.6, 96, 44).rotateX(-Math.PI / 2), []);
 const juice = useMemo(liquid, []);
 const far = useRef(null);
 useEffect(
  () => () => {
   for (const one of [land.near, land.far, soil, pool, juice]) one.dispose();
  },
  [land, soil, pool, juice],
 );
 useFrame(() => {
  far.current.visible = rig.space > 0.004 || rig.bend > 0;
 });
 return (
  <>
   <mesh name="suelo" geometry={land.near} material={soil} receiveShadow frustumCulled={false} userData={COARSE} />
   <mesh ref={far} name="suelo, el resto del planeta" geometry={land.far} material={soil} frustumCulled={false} userData={COARSE} visible={false} />
   <mesh name="líquido" geometry={pool} material={juice} position-y={LIQUID_LEVEL} frustumCulled={false} userData={COARSE} />
  </>
 );
}

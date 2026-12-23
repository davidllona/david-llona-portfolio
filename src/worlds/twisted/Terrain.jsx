import { useEffect, useMemo } from "react";
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { attribute, cameraPosition, color, float, floor, fract, mix, normalView, positionGeometry, positionLocal, positionWorld, sin, smoothstep, texture, uv, vec2, vec3 } from "three/tsl";
import { MeshLambertNodeMaterial } from "three/webgpu";
import { uClosed } from "../../experience/environment/bend";
import { noiseTexture } from "../../experience/environment/noise";
import { unlit } from "../../experience/materials";
import { uniforms } from "../../experience/theme";
import { createCascades, createFallMaterial } from "./falls";
import { CENTRE, EDGE_RANGE, SPAN, createGround, groundData } from "./ground";
import { SEA_ROCKS } from "./farland";
import { LEVELS, POND, POOL, RIVER_SEEN, SEA_BED, SPRING, SPRING_RUN, STREAM, TAILS, WATER_DROP, WATER_LEVEL, cragEdge, islandEdge, shore } from "./layout";

const COARSE = { coarse: true };
// La espuma y el halo de la orilla, grises y fríos: turquesa saturado, el mar le quitaba protagonismo a la luna
const FOAM = vec3(0.4, 0.5, 0.56);

function createGroundMaterial() {
 const { paths } = groundData();
 const material = new MeshLambertNodeMaterial({ flatShading: true });
 const at = positionLocal.xz;
 const lane = texture(paths, at.sub(vec2(CENTRE[0], CENTRE[1])).div(SPAN).add(0.5)).r.sub(0.5).mul(EDGE_RANGE * 2);
 const edge = lane.add(texture(noiseTexture, at.mul(0.37)).r.sub(0.5).mul(0.3));
 const cellAt = at.mul(2.3);
 const base = floor(cellAt), within = fract(cellAt);
 let first = float(8), second = float(8), tone = float(0);
 for (let dz = -1; dz <= 1; dz++) {
  for (let dx = -1; dx <= 1; dx++) {
   const cell = base.add(vec2(dx, dz));
   const a = fract(sin(cell.x.mul(127.1).add(cell.y.mul(311.7))).mul(43758.5453));
   const b = fract(sin(cell.x.mul(269.5).add(cell.y.mul(183.3))).mul(43758.5453));
   const to = vec2(dx, dz).add(vec2(a, b).mul(0.76).add(0.12)).sub(within);
   const d = to.dot(to);
   const closer = d.lessThan(first);
   second = closer.select(first, second.min(d));
   tone = closer.select(a, tone);
   first = first.min(d);
  }
 }
 const joint = smoothstep(0.05, 0.13, second.sqrt().sub(first.sqrt()));
 const moss = smoothstep(-0.5, -0.08, edge).mul(smoothstep(0.42, 0.62, texture(noiseTexture, at.mul(0.83)).g));
 const slab = mix(mix(color("#4a4760"), color("#7b7792"), tone), color("#2a5446"), moss.mul(0.75));
 const stone = mix(mix(color("#131226"), color("#1f4337"), moss), slab, joint);
 const rim = color("#14132a");
 const inside = smoothstep(0.03, -0.03, edge);
 const border = smoothstep(0.03, -0.03, edge.sub(0.1)).mul(smoothstep(-0.2, -0.06, edge));
 material.colorNode = mix(attribute("color", "vec3"), mix(stone, rim, border), inside.max(border).mul(attribute("flat", "float")));
 const n = normalView.normalize();
 const edgeLight = n.z.abs().oneMinus().pow(2.2).mul(n.y.mul(0.5).add(0.75).clamp(0, 1));
 const rock = attribute("flat", "float").oneMinus();
 material.emissiveNode = attribute("color", "vec3").mul(vec3(0.7, 0.8, 1.0)).mul(0.17).add(vec3(0.4, 0.52, 0.95).mul(edgeLight).mul(0.12)).mul(rock);
 return material;
}

const MOON_PATH = new THREE.Vector2(0.21, -0.977).normalize();
const WATER_REACH = 150;
function createSeaMaterial() {
 const { uTime, uWaterShallow, uWaterDeep } = uniforms;
 const material = unlit();
 const pos = positionWorld.xz;
 const coast = attribute("shore", "float");
 const at = positionGeometry.xz;
 const lift = sin(at.x.mul(0.31).add(uTime.mul(0.8))).add(sin(at.y.mul(0.37).sub(uTime.mul(0.6)).add(at.x.mul(0.11)))).mul(0.07).mul(smoothstep(0.5, 6, coast));
 let rocks = float(1000);
 for (const [x, z, r] of SEA_ROCKS) rocks = rocks.min(pos.sub(vec2(x, z)).length().sub(r * 1.12));
 const shore = coast.min(rocks);
 material.positionNode = positionLocal.add(vec3(0, lift, 0));
 const drift = vec2(uTime.mul(0.012), uTime.mul(-0.008));
 const rippleA = texture(noiseTexture, pos.mul(0.23).add(drift)).r.sub(0.5);
 const rippleB = texture(noiseTexture, pos.mul(0.41).sub(drift.mul(1.7))).g.sub(0.5);
 const wobble = shore.add(rippleA.mul(1.3)).add(rippleB.mul(0.7));
 const firm = smoothstep(0.75, 0.35, wobble);
 const breath = sin(uTime.mul(0.7)).mul(0.35).add(1.9);
 const second = smoothstep(0.24, 0.06, wobble.sub(breath).abs());
 const third = smoothstep(0.2, 0.05, wobble.sub(breath.mul(1.9).add(0.6)).abs()).mul(0.5);
 const foam = firm.max(second).max(third).mul(smoothstep(-0.2, 0.2, shore));
 const facetOf = (scale, seed, skew = 0.5) => {
  const warped = pos.add(vec2(rippleB, rippleA).mul(1.6));
  const cellAt = vec2(warped.x.mul(scale).add(warped.y.mul(scale * skew)), warped.y.mul(scale * (skew < 0 ? 1.17 : 1)).add(warped.x.mul(skew < 0 ? scale * 0.33 : 0)));
  const cell = floor(cellAt), inside = fract(cellAt);
  const half = inside.x.greaterThan(inside.y).select(float(0.5), float(0));
  return fract(sin(cell.x.mul(12.9898).add(cell.y.mul(78.233)).add(half.mul(37.7)).add(seed)).mul(43758.5453));
 };
 const away = pos.sub(cameraPosition.xz);
 const far = away.length();
 const near = facetOf(0.34, 0).mul(0.6).add(facetOf(0.53, 2.7, -0.8).mul(0.4));
 const wide = facetOf(0.2, 5.1).mul(0.6).add(facetOf(0.31, 8.3, -0.8).mul(0.4));
 const facet = mix(near, wide, smoothstep(30, 80, far).max(uClosed));
 const swell = sin(facet.mul(6.28).add(uTime.mul(0.55))).mul(0.5).add(0.5);
 const open = smoothstep(0.6, 3, shore);
 const facets = mix(float(0.9), float(1.13), facet.mul(0.5).add(swell.mul(0.5))).mul(open).add(open.oneMinus());
 const waves = mix(float(1), facets.sub(1).mul(2.4).add(1), uClosed).mul(uClosed.mul(1.9).add(1));
 const body = mix(uWaterShallow, uWaterDeep, smoothstep(0.5, 9, shore)).mul(mix(facets, waves, uClosed));
 const halo = vec3(0.08, 0.26, 0.3).mul(smoothstep(18, 0.5, coast).pow(2.2).mul(0.3)).mul(uClosed.mul(0.5).oneMinus());
 const toward = away.div(far.max(0.01)).dot(vec2(MOON_PATH.x, MOON_PATH.y));
 const band = smoothstep(float(0.9), float(0.985), toward).mul(smoothstep(2, 9, far));
 const lit = smoothstep(0.6, 0.8, swell);
 const glitter = band.mul(lit.mul(0.6).add(0.06)).mul(smoothstep(0.8, 2.5, shore)).mul(uClosed.oneMinus());
  material.colorNode = mix(body.add(vec3(0.4, 0.52, 0.9).mul(glitter.mul(0.24)).add(halo)), FOAM, foam);
 return material;
}
function createSea() {
 const geometry = new THREE.RingGeometry(0.3, WATER_REACH, 144, 64).rotateX(-Math.PI / 2);
 const points = geometry.attributes.position;
 const shore = new Float32Array(points.count);
 for (let i = 0; i < points.count; i++) {
  const x = points.getX(i), z = points.getZ(i), r = Math.hypot(x, z);
  const t = Math.max(0, (r - 0.3) / (WATER_REACH - 0.3)), eased = 0.3 + (WATER_REACH - 0.3) * Math.pow(t, 1.8);
  points.setXYZ(i, (x / r) * eased, 0, (z / r) * eased);
  shore[i] = Math.min(40, -islandEdge((x / r) * eased, (z / r) * eased), cragEdge((x / r) * eased, (z / r) * eased) + 0.5);
 }
 geometry.setAttribute("shore", new THREE.BufferAttribute(shore, 1));
 geometry.deleteAttribute("normal");
 geometry.deleteAttribute("uv");
 return geometry;
}

function ribbon(points, width, y) {
 const positions = [], uvs = [], index = [];
 let along = 0;
 points.forEach(([x, z], i) => {
  const [ax, az] = points[Math.max(0, i - 1)], [bx, bz] = points[Math.min(points.length - 1, i + 1)];
  const length = Math.hypot(bx - ax, bz - az) || 1, nx = -(bz - az) / length, nz = (bx - ax) / length;
  if (i) along += Math.hypot(x - points[i - 1][0], z - points[i - 1][1]);
  positions.push(x + (nx * width) / 2, y, z + (nz * width) / 2, x - (nx * width) / 2, y, z - (nz * width) / 2);
  uvs.push(0, along, 1, along);
  if (i) index.push(i * 2 - 2, i * 2 - 1, i * 2, i * 2 - 1, i * 2 + 1, i * 2);
 });
 const geometry = new THREE.BufferGeometry();
 geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
 geometry.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
 geometry.setIndex(index);
 return geometry;
}
const dense = (points, step = 0.8) => {
 const out = [];
 for (let i = 0; i < points.length - 1; i++) {
  const [ax, az] = points[i], [bx, bz] = points[i + 1], count = Math.max(1, Math.ceil(Math.hypot(bx - ax, bz - az) / step));
  for (let k = 0; k < count; k++) out.push([ax + ((bx - ax) * k) / count, az + ((bz - az) * k) / count]);
 }
 out.push(points[points.length - 1]);
 return out;
};
function disc(pool, y) {
 const geometry = new THREE.CircleGeometry(pool.r - 0.25, 18).rotateX(-Math.PI / 2).translate(pool.x, y, pool.z);
 const points = geometry.attributes.position, uvs = geometry.attributes.uv;
 for (let i = 0; i < points.count; i++) uvs.setXY(i, 0.5 + ((points.getX(i) - pool.x) / pool.r) * 0.2, (points.getZ(i) - pool.z) * 1.6);
 return geometry;
}
const surface = (level) => LEVELS[level] - WATER_DROP;
const WIDE = { river: shore("river") * 2, narrow: shore("narrow") * 2 };
const flat = (list) => mergeGeometries(list.map((one) => (one.index ? one.toNonIndexed() : one)).map((one) => (one.deleteAttribute("normal"), one)));
function createFreshWater() {
 return flat([ribbon(dense(RIVER_SEEN), WIDE.river, surface(0)), ribbon(dense(STREAM), WIDE.narrow, surface(1)), ...TAILS.map((tail) => ribbon(dense(tail.points, 0.4), 1.9, surface(tail.level)))]);
}
function createSpring() {
 return flat([disc({ ...SPRING, r: SPRING.r + 0.2 }, surface(2) - 0.01), ribbon(dense(SPRING_RUN, 0.3), WIDE.narrow, surface(2))]);
}
function createPools() {
 return flat([disc(POND, surface(1)), disc(POOL, surface(0))]);
}
function createRiverMaterial(speed, bright = 0) {
 const { uTime } = uniforms;
 const material = unlit({ transparent: true, depthWrite: false, side: THREE.DoubleSide });
 const at = uv();
 const across = at.x.sub(0.5).abs().mul(2);
 const body = mix(vec3(0.012, 0.07, 0.1), vec3(0.022, 0.125, 0.135), smoothstep(0.15, 0.8, across));
 const threads = texture(noiseTexture, vec2(at.x.mul(2.6), at.y.mul(0.1).add(uTime.mul(speed)))).r;
 const thread = smoothstep(0.66, 0.7, threads).mul(smoothstep(0.76, 0.72, threads));
 const lap = texture(noiseTexture, vec2(at.x.mul(1.1).add(0.3), at.y.mul(0.33).add(uTime.mul(speed * 0.5)))).g;
 const rim = smoothstep(0.5, 0.6, across).mul(smoothstep(0.78, 0.68, across)).mul(smoothstep(0.52, 0.6, lap));
 material.colorNode = body.mul(1 + bright * 3).add(vec3(0.03, 0.2, 0.2).mul(bright)).add(vec3(0.2, 0.72, 0.68).mul(thread.mul(0.34 + bright * 0.5).add(rim.mul(0.5 + bright * 0.4))));
 material.opacityNode = smoothstep(0, 0.16, at.x).mul(smoothstep(1, 0.84, at.x)).mul(0.93);
 return material;
}
export function Terrain() {
 const ground = useMemo(createGround, []);
 const soil = useMemo(createGroundMaterial, []);
 const sea = useMemo(createSea, []);
 const seaMaterial = useMemo(createSeaMaterial, []);
 const fresh = useMemo(createFreshWater, []);
 const pools = useMemo(createPools, []);
 const spring = useMemo(createSpring, []);
 const falls = useMemo(() => createCascades(), []);
 const flow = useMemo(() => ({ river: createRiverMaterial(0.16), pool: createRiverMaterial(0.02), spring: createRiverMaterial(0.2, 1), fall: createFallMaterial() }), []);
 const bed = useMemo(() => new THREE.RingGeometry(0.3, WATER_REACH, 96, 30).rotateX(-Math.PI / 2), []);
 const bedMaterial = useMemo(() => {
  const material = unlit();
  material.colorNode = uniforms.uWaterDeep.mul(0.8);
  return material;
 }, []);
 useEffect(
  () => () => {
   for (const one of [ground, soil, sea, seaMaterial, fresh, pools, spring, falls, flow.river, flow.pool, flow.spring, flow.fall, bed, bedMaterial]) one.dispose();
  },
  [ground, soil, sea, seaMaterial, fresh, pools, spring, falls, flow, bed, bedMaterial],
 );
 return (
  <>
   <mesh name="suelo" geometry={ground} material={soil} receiveShadow castShadow />
   <mesh name="fondo del mar" geometry={bed} material={bedMaterial} position-y={SEA_BED + 0.2} frustumCulled={false} userData={COARSE} />
   <mesh name="mar" geometry={sea} material={seaMaterial} position-y={WATER_LEVEL} frustumCulled={false} userData={COARSE} />
   <mesh name="río" geometry={fresh} material={flow.river} renderOrder={1} />
   <mesh name="pozas" geometry={pools} material={flow.pool} renderOrder={1} />
   <mesh name="manantial" geometry={spring} material={flow.spring} renderOrder={1} />
   <mesh name="cascadas" geometry={falls} material={flow.fall} renderOrder={2} />
  </>
 );
}

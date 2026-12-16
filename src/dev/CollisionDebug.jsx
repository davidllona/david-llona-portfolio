import { useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import { player, woody } from "../experience/state";
import { BODY, WOODY_RADIUS } from "../characters/WoodyBrain";
import { world } from "../worlds";
import { PLAYER_RADIUS } from "../worlds/collision";

const SIDES = 20;
const LIFT = 0.06;
const COLOURS = { collider: "#ff3b30", inactive: "#8e8e93", woody: "#00e5ff", tip: "#00e5ff", post: "#ffd60a", route: "#ff2d95", player: "#7cff4f" };

// Las líneas miden un píxel: cada aro se pinta tres veces para que se vea en las capturas
const WIDTH = [-0.015, 0, 0.015];

function ring(out, x, z, r, y = world.height(x, z) + LIFT) {
 for (const w of WIDTH) {
  for (let i = 0; i < SIDES; i++) {
   const a = (i / SIDES) * Math.PI * 2, b = ((i + 1) / SIDES) * Math.PI * 2;
   out.push(x + Math.cos(a) * (r + w), y, z + Math.sin(a) * (r + w), x + Math.cos(b) * (r + w), y, z + Math.sin(b) * (r + w));
  }
 }
}
function segment(out, ax, az, bx, bz) {
 out.push(ax, world.height(ax, az) + LIFT, az, bx, world.height(bx, bz) + LIFT, bz);
}

function body(out, x, z, facing, y) {
 const ax = -Math.sin(facing), az = -Math.cos(facing), sx = -az * BODY.half, sz = ax * BODY.half;
 const nose = [x + ax * BODY.nose, z + az * BODY.nose], tail = [x - ax * BODY.tail, z - az * BODY.tail];
 ring(out, ...nose, BODY.half, y);
 ring(out, ...tail, BODY.half, y);
 for (const side of [1, -1]) out.push(nose[0] + sx * side, y, nose[1] + sz * side, tail[0] + sx * side, y, tail[1] + sz * side);
}

function outline(collider) {
 const out = [];
 const { x, z, bx, bz, r, poly } = collider;
 if (poly) {
  poly.forEach(([px, pz], i) => segment(out, px, pz, ...poly[(i + 1) % poly.length]));
 } else if (bx !== undefined) {
  const length = Math.hypot(bx - x, bz - z) || 1, nx = (-(bz - z) / length) * r, nz = ((bx - x) / length) * r;
  ring(out, x, z, r);
  ring(out, bx, bz, r);
  segment(out, x + nx, z + nz, bx + nx, bz + nz);
  segment(out, x - nx, z - nz, bx - nx, bz - nz);
 } else ring(out, x, z, r);
 return out;
}

function Lines({ points, colour, lines }) {
 const geometry = useMemo(() => new THREE.BufferGeometry(), []);
 const material = useMemo(() => new THREE.LineBasicMaterial({ color: colour, depthTest: false, transparent: true, toneMapped: false }), [colour]);
 useEffect(() => () => [geometry, material].forEach((one) => one.dispose()), [geometry, material]);
 useEffect(() => {
  if (points) geometry.setAttribute("position", new THREE.Float32BufferAttribute(points, 3));
 }, [geometry, points]);
 return <lineSegments ref={lines} geometry={geometry} material={material} renderOrder={20} frustumCulled={false} />;
}

// Se enseña con ?debug=colisiones
export function CollisionDebug({ brain }) {
 const [shown, setShown] = useState(null);
 const fixed = useMemo(() => ({ on: shown?.colliders.flatMap((c) => (c.active === false ? [] : outline(c))), off: shown?.colliders.flatMap((c) => (c.active === false ? outline(c) : [])) }), [shown]);
 const live = { woody: useRef(null), spots: useRef(null), route: useRef(null), player: useRef(null) };
 useFrame(() => {
  if (shown !== world) setShown(world);
  const p = woody.position, y = p.y + LIFT;
  const around = [];
  ring(around, p.x, p.z, WOODY_RADIUS, y);
  body(around, p.x, p.z, woody.facing, y);
  for (const tip of brain.tips) ring(around, p.x + tip.x, p.z + tip.z, 0.12, y);
  const spots = [];
  for (const spot of [woody.post && brain.postSpot, brain.restSpot]) if (spot) ring(spots, spot.x, spot.z, WOODY_RADIUS);
  if (!brain.moving) ring(spots, p.x, p.z, 0.08, y);
  const astronaut = [];
  ring(astronaut, player.position.x, player.position.z, PLAYER_RADIUS, player.position.y + LIFT);
  const route = [];
  for (const node of [...(brain.route ?? []), ...(brain.detour ?? [])]) ring(route, node.x, node.z, WOODY_RADIUS);
  for (const [lines, points] of [[live.woody, around], [live.spots, spots], [live.route, route], [live.player, astronaut]]) {
   lines.current.geometry.setAttribute("position", new THREE.Float32BufferAttribute(points, 3));
  }
 });
 return (
  <>
   <Lines points={fixed.on} colour={COLOURS.collider} />
   <Lines points={fixed.off} colour={COLOURS.inactive} />
   <Lines lines={live.woody} colour={COLOURS.woody} />
   <Lines lines={live.spots} colour={COLOURS.post} />
   <Lines lines={live.route} colour={COLOURS.route} />
   <Lines lines={live.player} colour={COLOURS.player} />
  </>
 );
}

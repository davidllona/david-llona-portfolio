import { useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import { woody } from "../experience/state";
import { WOODY_RADIUS } from "../characters/WoodyBrain";
import { world } from "../worlds";

const SIDES = 20;
const LIFT = 0.06;
const COLOURS = { collider: "#ff3b30", inactive: "#8e8e93", woody: "#00e5ff", tip: "#00e5ff", post: "#ffd60a", route: "#ff2d95" };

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

// ?debug=colisiones: los colisionadores del mundo, el radio de Woody con sus puntas y los sitios donde se sienta, espera o guía
export function CollisionDebug({ brain }) {
 const [shown, setShown] = useState(null);
 const fixed = useMemo(() => ({ on: shown?.colliders.flatMap((c) => (c.active === false ? [] : outline(c))), off: shown?.colliders.flatMap((c) => (c.active === false ? outline(c) : [])) }), [shown]);
 const live = { woody: useRef(null), spots: useRef(null), route: useRef(null) };
 useFrame(() => {
  if (shown !== world) setShown(world);
  const p = woody.position, y = p.y + LIFT;
  const around = [];
  ring(around, p.x, p.z, WOODY_RADIUS, y);
  for (const tip of brain.tips) ring(around, p.x + tip.x, p.z + tip.z, 0.1, y);
  const spots = [];
  if (woody.post && brain.postSpot) ring(spots, brain.postSpot.x, brain.postSpot.z, WOODY_RADIUS);
  if (!brain.moving) ring(spots, p.x, p.z, 0.08, y);
  const route = [];
  for (const node of [...(brain.route ?? []), ...(brain.detour ?? [])]) ring(route, node.x, node.z, WOODY_RADIUS);
  for (const [lines, points] of [[live.woody, around], [live.spots, spots], [live.route, route]]) {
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
  </>
 );
}

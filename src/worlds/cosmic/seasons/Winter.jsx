import { useEffect, useMemo } from "react";
import * as THREE from "three";
import { mix, normalView, positionGeometry, smoothstep, vec3 } from "three/tsl";
import { Drift } from "../../../experience/effects/Drift";
import { amount } from "../../../experience/effects/billboards";
import { Instances } from "../../../experience/Instances";
import { lambert } from "../../../experience/materials";
import { ui } from "../../../experience/state";
import { merge, piece, randomFrom } from "../../../kit/geometry";
import { uVigor } from "../flora";
import cosmic, { DOME, ground, iceSites, pocket } from "../layout";

const TINTS = ["#ffffff", "#c9f7ff", "#f3d4ff"];
// El cristal mide 1,13 m a escala 1. Uno de cada tres es grande y no se atraviesa; el resto se queda por debajo de la rodilla y se pisa
const ICE = { tall: 1.13, big: [0.75, 1.05], small: [0.24, 0.38], radius: 0.26 };
function iceField(count) {
 return iceSites(count).map((one, i) => {
  const [least, most] = i % 3 === 0 ? ICE.big : ICE.small, k = (one.scale - 0.55) / 0.75;
  return { ...one, size: least + (most - least) * k, solid: i % 3 === 0 };
 });
}

function createIce() {
 const random = randomFrom(0.52), pieces = [];
 for (let i = 0; i < 6; i++) {
  const angle = (i / 6) * Math.PI * 2 + random() * 0.6, tall = i === 0 ? 0.95 : 0.3 + random() * 0.45, r = 0.06 + tall * 0.07, lean = i === 0 ? 0.06 : 0.35 + random() * 0.4;
  const shard = merge([
   piece(new THREE.CylinderGeometry(r, r * 0.72, tall, 6, 1, true).translate(0, tall / 2, 0), {}),
   piece(new THREE.CylinderGeometry(0, r, r * 2.2, 6, 1, true).translate(0, tall + r * 1.1, 0), {}),
  ]);
  pieces.push(piece(shard, { bottom: "#4f9fd8", top: "#e8fdff", vary: 0.06, seed: i, position: [Math.cos(angle) * (i ? 0.15 : 0), -0.05, Math.sin(angle) * (i ? 0.15 : 0)], rotation: [Math.sin(angle) * lean, 0, -Math.cos(angle) * lean] }));
 }
 return merge(pieces);
}

function createIceMaterial() {
 const material = lambert();
 const rim = normalView.z.abs().oneMinus().pow(2);
 material.emissiveNode = mix(vec3(0.1, 0.28, 0.46), vec3(0.5, 0.95, 1.1), smoothstep(0.1, 1.1, positionGeometry.y)).mul(rim.mul(0.9).add(0.28));
 return material;
}

export default function Winter({ quality }) {
 const geometry = useMemo(createIce, []);
 const material = useMemo(createIceMaterial, []);
 const field = useMemo(() => iceField(quality === "low" ? 34 : ui.touch ? 48 : 74), [quality]);
 const items = useMemo(() => field.map((one, i) => ({ position: [one.x, ground(one.x, one.z), one.z], rotation: [0, one.turn, 0], scale: one.size, color: TINTS[i % TINTS.length] })), [field]);
 useEffect(() => {
  const walls = field.filter((one) => one.solid).map((one) => ({ x: one.x, z: one.z, r: ICE.radius * one.size }));
  cosmic.colliders.push(...walls);
  return () => {
   for (const wall of walls) cosmic.colliders.splice(cosmic.colliders.indexOf(wall), 1);
  };
 }, [field]);
 useEffect(() => {
  uVigor.value = 0.8;
  return () => {
   uVigor.value = 1;
   geometry.dispose();
   material.dispose();
  };
 }, [geometry, material]);
 return (
  <>
   <Instances name="cristal de hielo" rests={0} geometry={geometry} material={material} items={items} colored castShadow />
   <Drift name="nieve hacia arriba" count={amount(900, quality)} rise={[0.25, 0.65]} spiral={0.35} size={[0.06, 0.17]} colors={[[0.8, 0.98, 1], [0.95, 0.85, 1]]} opacity={0.85} away={DOME} still={() => pocket.on} />
  </>
 );
}

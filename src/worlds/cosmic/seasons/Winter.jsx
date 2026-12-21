import { useEffect, useMemo } from "react";
import * as THREE from "three";
import { mix, normalView, positionGeometry, smoothstep, vec3 } from "three/tsl";
import { Drift } from "../../../experience/effects/Drift";
import { amount } from "../../../experience/effects/billboards";
import { Instances } from "../../../experience/Instances";
import { lambert } from "../../../experience/materials";
import { ui } from "../../../experience/state";
import { merge, piece, randomFrom } from "../../living/kit/geometry";
import { uVigor } from "../flora";
import { DOME, ground, iceSites, pocket } from "../layout";

const TINTS = ["#ffffff", "#c9f7ff", "#f3d4ff"];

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
 const items = useMemo(() => iceSites(quality === "low" ? 34 : ui.touch ? 48 : 74).map((one, i) => ({ position: [one.x, ground(one.x, one.z), one.z], rotation: [0, one.turn, 0], scale: one.scale * 0.8, color: TINTS[i % TINTS.length] })), [quality]);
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

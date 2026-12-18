import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import { unlit } from "../../../experience/materials";
import { view } from "../../../experience/state";
import { lapTime } from "../../../game/scores";
import { FONT, paintedTexture } from "../canvas";
import { CAR_SCALE } from "./car";
import { poseAt } from "./runs";
import { race } from "./state";

const COLORS = ["#ffd84a", "#ff4fb0", "#7ff6ff"];
const TAG = { width: 1.9, height: 0.5, lift: 2.1 };
// Pegado al coche propio, el rival se desvanece para no tapar la carretera
const FADE = { near: 2.5, far: 7, most: 0.42 };

function tagTexture(rival, color) {
 return paintedTexture(512, 136, (ctx, width, height) => {
  ctx.clearRect(0, 0, width, height);
  ctx.fillStyle = "rgba(18, 12, 36, 0.78)";
  ctx.beginPath();
  ctx.roundRect(6, 6, width - 12, height - 12, 30);
  ctx.fill();
  ctx.strokeStyle = color;
  ctx.lineWidth = 6;
  ctx.stroke();
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = "#fff8ff";
  ctx.font = `800 52px ${FONT}`;
  ctx.fillText(rival.name, width / 2, 52, width - 40);
  ctx.fillStyle = color;
  ctx.font = `700 36px ${FONT}`;
  ctx.fillText(lapTime(rival.score), width / 2, 100);
 });
}

function makeRival(rival, i, body) {
 const color = COLORS[i % COLORS.length];
 const look = unlit({ transparent: true, depthWrite: false, color: new THREE.Color(color) });
 const tag = tagTexture(rival, color);
 const label = new THREE.MeshBasicMaterial({ map: tag.texture, transparent: true, depthWrite: false, toneMapped: false, fog: false });
 const group = new THREE.Group();
 group.name = `rival ${rival.name}`;
 group.visible = false;
 const car = new THREE.Mesh(body, look);
 car.scale.setScalar(CAR_SCALE);
 const plate = new THREE.Mesh(new THREE.PlaneGeometry(TAG.width, TAG.height), label);
 plate.renderOrder = 5;
 group.add(car, plate);
 return { rival, group, car, plate, look, label, tag };
}

const at = new THREE.Vector3(), turn = new THREE.Quaternion(), next = new THREE.Quaternion();

// Los rivales son carreras grabadas: recorren la vuelta a la vez que el coche, sin chocar con él
export function RivalCars({ body, list }) {
 const root = useRef(null);
 const rivals = useMemo(() => list.map((one, i) => makeRival(one, i, body)), [list, body]);
 useEffect(() => {
  const group = root.current;
  rivals.forEach((one) => group.add(one.group));
  if (import.meta.env.DEV) window.__world.rivals = rivals.map((one) => one.group);
  return () => {
   rivals.forEach((one) => {
    group.remove(one.group);
    one.plate.geometry.dispose();
    [one.look, one.label, one.tag.texture].forEach((thing) => thing.dispose());
   });
  };
 }, [rivals]);
 useFrame(() => {
  const racing = race.driving && ["lights", "racing"].includes(race.hud.stage), mine = race.car?.position;
  for (const one of rivals) {
   const shown = racing && poseAt(one.rival.frames, race.clock, at, turn, next);
   one.group.visible = Boolean(shown);
   if (!shown) continue;
   one.group.position.copy(at);
   one.car.quaternion.copy(turn);
   one.plate.position.set(0, TAG.lift, 0);
   if (view.camera) one.plate.quaternion.copy(view.camera.quaternion);
   const gap = mine ? mine.distanceTo(at) : FADE.far;
   one.look.opacity = FADE.most * THREE.MathUtils.smoothstep(gap, FADE.near, FADE.far);
   one.label.opacity = Math.min(1, one.look.opacity * 3);
  }
 });
 return <group ref={root} name="rivales" />;
}

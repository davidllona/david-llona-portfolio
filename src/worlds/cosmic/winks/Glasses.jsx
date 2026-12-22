import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import { positionGeometry, sin, uniform, vec3 } from "three/tsl";
import { emit, events, rig } from "../../../experience/state";
import { unlit } from "../../../experience/materials";
import { uniforms } from "../../../experience/theme";
import { cinema } from "../cinema";
import { CARS, ahead, ground } from "../layout";
import { glassy } from "../materials";
import { shot } from "./shared";

// En la esquina del salpicadero, por el lado del copiloto: viendo la película queda fuera del plano
const CUP = { side: 0.52, front: 0.38, y: 0.8, r: 0.085, tall: 0.2, water: 0.13 };
const QUAKE = { reach: 10, decay: 0.55, seen: 2.4 };

function createWater(quake) {
 const material = unlit({ transparent: true, depthWrite: false });
 const rings = sin(positionGeometry.xz.length().mul(160).sub(uniforms.uTime.mul(22))).mul(0.5).add(0.5);
 material.colorNode = vec3(0.45, 0.85, 1.0).add(vec3(0.6, 0.6, 0.5).mul(rings.mul(quake)));
 material.opacityNode = rings.mul(quake).mul(0.35).add(0.45);
 return material;
}

// Desde el asiento el salpicadero queda fuera de plano: cuando tiembla, la cámara baja un momento al vaso
function closeUp(car) {
 const cup = ahead(car, car.turn, CUP.front, CUP.side), eye = ahead(car, car.turn, -0.15, CUP.side - 0.1), y = ground(car.x, car.z);
 return shot({ ...eye, y: y + CUP.y + 0.45 }, { ...cup, y: y + CUP.y + 0.1 });
}

export function Glasses() {
 const quake = useMemo(() => uniform(0), []);
 const parts = useMemo(
  () => ({
   cup: new THREE.CylinderGeometry(CUP.r, CUP.r * 0.82, CUP.tall, 12, 1, true).translate(0, CUP.tall / 2, 0),
   water: new THREE.CircleGeometry(CUP.r * 0.94, 16).rotateX(-Math.PI / 2).translate(0, CUP.water, 0),
   glass: glassy("#e8fbff", { body: 0.12, rim: 0.5 }),
   surface: createWater(quake),
  }),
  [quake],
 );
 const cups = useRef(null);
 const waters = useRef(null);
 const state = useRef({ shakes: CARS.map(() => 0), watching: 0 });
 const spots = useMemo(() => CARS.map((car) => ({ ...ahead(car, car.turn, CUP.front, CUP.side), y: ground(car.x, car.z) + CUP.y, turn: car.turn })), []);
 const helper = useMemo(() => new THREE.Object3D(), []);

 useEffect(() => {
  const onGeyser = ({ detail }) => {
   const s = state.current;
   CARS.forEach((car, i) => {
    const near = Math.hypot(car.x - detail.x, car.z - detail.z);
    if (near < QUAKE.reach) s.shakes[i] = Math.max(s.shakes[i], 1 - near / (QUAKE.reach * 1.4));
   });
   if (cinema.car === null || s.shakes[cinema.car] <= 0 || s.watching > 0) return;
   s.watching = QUAKE.seen;
   s.restore = closeUp(CARS[cinema.car]);
  };
  events.addEventListener("geiser", onGeyser);
  return () => {
   events.removeEventListener("geiser", onGeyser);
   Object.values(parts).forEach((one) => one.dispose());
  };
 }, [parts]);

 useFrame(({ clock }, rawDelta) => {
  const dt = Math.min(rawDelta, 0.05), s = state.current, time = clock.elapsedTime;
  if (s.watching > 0 && (s.watching -= dt) <= 0) {
   if (cinema.car !== null) emit("secret", { id: "algo-se-acerca" });
   s.restore();
   if (cinema.car === null) Object.assign(rig, { focus: null, distance: 1, tilt: 0, yaw: 0, lift: 1 });
  }
  let strongest = 0;
  spots.forEach((spot, i) => {
   const shake = (s.shakes[i] = Math.max(0, s.shakes[i] - dt * QUAKE.decay));
   strongest = Math.max(strongest, shake);
   const jolt = shake * 0.012;
   helper.position.set(spot.x + Math.sin(time * 61 + i) * jolt, spot.y + Math.abs(Math.sin(time * 47)) * jolt, spot.z + Math.cos(time * 53 + i) * jolt);
   helper.rotation.set(Math.sin(time * 37) * shake * 0.04, spot.turn, Math.cos(time * 41) * shake * 0.04);
   helper.updateMatrix();
   cups.current.setMatrixAt(i, helper.matrix);
   waters.current.setMatrixAt(i, helper.matrix);
  });
  cups.current.instanceMatrix.needsUpdate = waters.current.instanceMatrix.needsUpdate = true;
  quake.value = strongest;
 });

 return (
  <group name="vasos de agua">
   <instancedMesh ref={waters} args={[parts.water, parts.surface, CARS.length]} frustumCulled={false} renderOrder={3} />
   <instancedMesh ref={cups} args={[parts.cup, parts.glass, CARS.length]} frustumCulled={false} renderOrder={4} />
  </group>
 );
}

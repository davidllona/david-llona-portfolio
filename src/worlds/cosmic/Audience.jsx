import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import { CINEMA } from "../../content/cosmic";
import { emit, player } from "../../experience/state";
import { useAlienGeometry } from "./alien";
import { cinema } from "./cinema";
import { CARS, ahead, ground } from "./layout";
import { solid } from "./materials";

// Quién ocupa cada coche: el del centro de la primera fila se queda libre, y si te subes a otro, los suyos te dejan el sitio
const SEATS = { 0: [-1, 1], 2: [-1, 1], 3: [-1], 4: [-1, 1] };
const SEAT = { side: 0.32, front: -0.2, height: 0.47 };
const TALL = 0.8;
// Los más bajos, los del asiento de al lado
const SIZES = [1, 0.86, 0.94, 0.8, 1, 0.9, 0.82];
const LAUGH = { every: [5, 14], time: 1.1, hop: 0.045 };
const NOISY = { near: 2.6, speed: 3.2, again: 14, stare: 2.4 };

const between = ([low, high]) => low + Math.random() * (high - low);
const wrap = (angle) => Math.atan2(Math.sin(angle), Math.cos(angle));

function crowd() {
 return Object.entries(SEATS).flatMap(([car, sides]) =>
  sides.map((side) => {
   const { turn, ...at } = CARS[car], spot = ahead(at, turn, SEAT.front, side * SEAT.side);
   return { car: Number(car), side, turn, x: spot.x, y: ground(at.x, at.z) + SEAT.height, z: spot.z, look: turn, gone: 0, laugh: 0, next: between(LAUGH.every) };
  }),
 );
}

export function Audience() {
 const geometry = useAlienGeometry();
 const material = useMemo(() => solid({ flatShading: false }), []);
 const seats = useMemo(crowd, []);
 const mesh = useRef(null);
 const helper = useMemo(() => new THREE.Object3D(), []);
 const noise = useRef({ car: null, left: 0, last: -NOISY.again, line: 0 });
 useEffect(() => () => material.dispose(), [material]);

 useFrame(({ clock }, rawDelta) => {
  const dt = Math.min(rawDelta, 0.05), time = clock.elapsedTime, { position, velocity } = player, fuss = noise.current;
  fuss.left = Math.max(0, fuss.left - dt);
  // Quien pasa corriendo por su lado se lleva un «¡chsss!»
  if (time - fuss.last > NOISY.again && !player.hidden && !player.seated && Math.hypot(velocity.x, velocity.z) > NOISY.speed) {
   const near = seats.find((one) => Math.hypot(one.x - position.x, one.z - position.z) < NOISY.near);
   if (near) {
    Object.assign(fuss, { car: near.car, left: NOISY.stare, last: time, line: (fuss.line + 1) % CINEMA.shush.length });
    emit("alien-habla", { x: near.x, z: near.z, count: 1 });
    emit("toast", { text: CINEMA.shush[fuss.line], at: { x: near.x, y: near.y + 1.5, z: near.z } });
   }
  }
  seats.forEach((one, i) => {
   one.gone = THREE.MathUtils.clamp(one.gone + (cinema.car === one.car ? 4 : -2) * dt, 0, 1);
   one.next -= dt;
   if (one.next < 0) Object.assign(one, { laugh: LAUGH.time, next: between(LAUGH.every) });
   one.laugh = Math.max(0, one.laugh - dt);
   const staring = fuss.left > 0 && fuss.car === one.car;
   const target = staring ? Math.atan2(position.x - one.x, position.z - one.z) : one.turn + Math.sin(time * 0.23 + i * 2.1) * 0.08;
   one.look += wrap(target - one.look) * Math.min(1, dt * 6);
   const laughing = Math.min(1, one.laugh * 4);
   helper.position.set(one.x, one.y + Math.abs(Math.sin(time * 13 + i)) * LAUGH.hop * laughing, one.z);
   helper.rotation.set(Math.sin(time * 0.9 + i) * 0.02, one.look, Math.sin(time * 1.1 + i * 1.7) * 0.035 + Math.sin(time * 13 + i) * 0.03 * laughing);
   helper.scale.setScalar(TALL * SIZES[i] * (1 - one.gone));
   helper.updateMatrix();
   mesh.current.setMatrixAt(i, helper.matrix);
  });
  mesh.current.instanceMatrix.needsUpdate = true;
 });

 return <instancedMesh ref={mesh} name="aliens del autocine" args={[geometry, material, seats.length]} castShadow frustumCulled={false} />;
}

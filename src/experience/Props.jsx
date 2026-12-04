import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { player } from "./state";
import { world } from "../worlds";
import { PLAYER_RADIUS, pushOut } from "../worlds/collision";

const FRICTION = 2.4;

function createBodies() {
 return world.props.map((item, id) => ({
  ...item,
  id,
  r: 0.58,
  vx: 0,
  vz: 0,
  spin: 0,
  turn: (id * 1.7) % Math.PI,
 }));
}

// En cuesta, la caja se apoya en su esquina más baja; con el centro, la de abajo quedaría en el aire
const FOOTPRINT = Array.from({ length: 8 }, (_, i) => [Math.cos((i * Math.PI) / 4), Math.sin((i * Math.PI) / 4)]);
const lowestUnder = (body) => FOOTPRINT.reduce((low, [dx, dz]) => Math.min(low, world.height(body.x + dx * body.r, body.z + dz * body.r)), world.height(body.x, body.z));

function Crate({ body, register }) {
 return (
  <group name="caja" ref={(node) => register(body.id, node)}>
   <mesh position-y={0.5} castShadow receiveShadow>
    <boxGeometry args={[0.96, 0.96, 0.96]} />
    <meshLambertMaterial color="#f2b25c" flatShading />
   </mesh>
   {[
    [0, 0.92, 0, 1.04, 0.14, 1.04],
    [0, 0.08, 0, 1.04, 0.14, 1.04],
   ].map(([x, y, z, w, h, d]) => (
    <mesh key={y} position={[x, y, z]} castShadow>
     <boxGeometry args={[w, h, d]} />
     <meshLambertMaterial color="#8a4a3a" flatShading />
    </mesh>
   ))}
  </group>
 );
}

export function Props() {
 const bodies = useMemo(createBodies, []);
 const nodes = useRef(new Map());
 const register = (id, node) => nodes.current.set(id, node);
 useEffect(() => {
  if (import.meta.env.DEV) window.__world.bodies = bodies;
 }, [bodies]);

 useFrame((_, rawDelta) => {
  const dt = Math.min(rawDelta, 0.05);

  const feet = player.position;
  for (const body of bodies) {
   if (!player.hidden && feet.y - world.height(feet.x, feet.z) < 0.9) {
    const dx = body.x - feet.x;
    const dz = body.z - feet.z;
    const d = Math.hypot(dx, dz);
    const reach = body.r + PLAYER_RADIUS;
    if (d < reach && d > 1e-4) {
     const nx = dx / d;
     const nz = dz / d;
     body.x = feet.x + nx * reach;
     body.z = feet.z + nz * reach;
     const push = Math.max(0, player.velocity.x * nx + player.velocity.z * nz) * 1.05 + 0.4;
     const along = body.vx * nx + body.vz * nz;
     if (along < push) {
      body.vx += (push - along) * nx;
      body.vz += (push - along) * nz;
      body.spin += (nx * player.velocity.z - nz * player.velocity.x) * 0.4;
     }
    }
   }

   const fromX = body.x;
   const fromZ = body.z;
   body.x += body.vx * dt;
   body.z += body.vz * dt;
   const drag = Math.exp(-FRICTION * dt);
   body.vx *= drag;
   body.vz *= drag;
   body.spin *= drag;
   body.turn += body.spin * dt;
   if (pushOut(world, body, body.r)) {
    body.vx *= 0.55;
    body.vz *= 0.55;
   }
   if (world.blocked(body.x, body.z, 0, { prop: true })) {
    body.x = fromX;
    body.z = fromZ;
    body.vx *= -0.4;
    body.vz *= -0.4;
   }
  }

  for (let i = 0; i < bodies.length; i++) {
   for (let j = i + 1; j < bodies.length; j++) {
    const a = bodies[i];
    const b = bodies[j];
    const dx = b.x - a.x;
    const dz = b.z - a.z;
    const d = Math.hypot(dx, dz);
    const reach = a.r + b.r;
    if (d >= reach || d < 1e-4) continue;
    const nx = dx / d;
    const nz = dz / d;
    const overlap = (reach - d) / 2;
    a.x -= nx * overlap;
    a.z -= nz * overlap;
    b.x += nx * overlap;
    b.z += nz * overlap;
    const relative = (b.vx - a.vx) * nx + (b.vz - a.vz) * nz;
    if (relative < 0) {
     a.vx += relative * nx * 0.9;
     a.vz += relative * nz * 0.9;
     b.vx -= relative * nx * 0.9;
     b.vz -= relative * nz * 0.9;
    }
   }
  }

  for (const body of bodies) {
   const node = nodes.current.get(body.id);
   if (!node) continue;
   const ground = lowestUnder(body);
   node.position.set(body.x, Math.max(ground, world.waterLevel - 0.3), body.z);
   node.rotation.y = body.turn;
  }
 });

 return (
  <>
   {bodies.map((body) => (
    <Crate key={body.id} body={body} register={register} />
   ))}
  </>
 );
}

import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { useFrame, useThree } from "@react-three/fiber";
import { Astronaut } from "../characters/Astronaut";
import { world } from "../worlds";
import { moveAgent } from "../worlds/collision";
import { dust, splash } from "./effects/pools";
import { updateSeeThrough } from "./environment/seeThrough";
import { WELCOME, emit, input, player, rig, ui, view, welcomePose } from "./state";

const WALK_SPEED = 3.6;
const RUN_SPEED = 6.2;
const WATER_DRAG = 0.55;
const STICK_RUN_THRESHOLD = 0.82;
const GROUND_RESPONSE = 12;
const AIR_RESPONSE = 2.5;
const GRAVITY = 15;
const JUMP_SPEED = 6;
const MAX_STEP = 0.05;
const TURN_RESPONSE = 13;

const CAMERA_DISTANCE = 13.4;
const CAMERA_PITCH = (39 * Math.PI) / 180;
const LOOKOUT = { drop: 0.8, rise: 2.4 };
const CAMERA = { height: CAMERA_DISTANCE * Math.sin(CAMERA_PITCH), back: CAMERA_DISTANCE * Math.cos(CAMERA_PITCH), lookAhead: 0.5, lookUp: 1.0, response: 4.5, fov: 40 };

export function Player({ active }) {
 const camera = useThree((state) => state.camera);
 const look = useMemo(() => new THREE.Vector3(), []);
 const introPoint = useMemo(() => new THREE.Vector3(), []);
 const aspect = useThree((state) => state.size.width / state.size.height);
 const group = useRef(null);
 const shadow = useRef(null);
 const body = useRef({
  focus: new THREE.Vector3(player.position.x, 0, player.position.z),
  distance: 1,
  tilt: 0,
  yaw: 0,
  lift: 1,
  out: 0,
  started: false,
 });
 const reducedMotion = useMemo(() => window.matchMedia("(prefers-reduced-motion: reduce)").matches, []);

 const portrait = Math.max(1, 1.15 / aspect);

 useEffect(() => {
  camera.fov = CAMERA.fov;
  camera.updateProjectionMatrix();
  view.camera = camera;
  if (import.meta.env.DEV) window.__world.camera = camera;
 }, [camera]);

 useFrame(({ size }, rawDelta) => {
  const dt = Math.min(rawDelta, MAX_STEP);
  const state = body.current;
  const { position, velocity } = player;
  const { keys, stick } = input;
  const controllable = active && !player.frozen && !player.gesture && !ui.open && rig.intro < 0.12;
  const waterLevel = world.waterLevel;

  const steering = controllable && player.shot === null && !player.pinned;
  let side = steering ? Number(keys.right) - Number(keys.left) + stick.x : 0;
  let ahead = steering ? Number(keys.forward) - Number(keys.back) - stick.y : 0;
  let running = keys.run || Math.hypot(stick.x, stick.y) > STICK_RUN_THRESHOLD;
  if (player.auto && controllable) {
   const ax = player.auto.x - position.x, az = player.auto.z - position.z;
   const far = Math.hypot(ax, az);
   if (far < 0.12) player.auto = null;
   else {
    const pace = Math.min(1, far / 0.9 + 0.12);
    side = (ax / far) * pace;
    ahead = (-az / far) * pace;
    running = true;
   }
  }
  const length = Math.hypot(side, ahead);
  const inWater = position.y < waterLevel - 0.08;
  const speed = Math.min(length, 1) * (running ? RUN_SPEED : WALK_SPEED) * (inWater ? WATER_DRAG : 1) * (world.pace ?? 1);
  const wishX = length > 0 ? (side / length) * speed : 0;
  const wishZ = length > 0 ? (-ahead / length) * speed : 0;

  const blend = 1 - Math.exp(-(player.grounded ? GROUND_RESPONSE : AIR_RESPONSE) * dt);
  velocity.x += (wishX - velocity.x) * blend;
  velocity.z += (wishZ - velocity.z) * blend;

  if (input.jumpQueued) {
   input.jumpQueued = false;
   if (controllable && player.grounded) {
    velocity.y = JUMP_SPEED;
    emit("sound", { id: "jump" });
    player.grounded = false;
   }
  }

  if (!player.frozen) {
   const moved = moveAgent(world, position, velocity.x * dt, velocity.z * dt);
   if (!(moved & 1)) velocity.x = 0;
   if (!(moved & 2)) velocity.z = 0;

   const ground = world.height(position.x, position.z);
   velocity.y -= GRAVITY * (world.gravity ?? 1) * dt;
   position.y += velocity.y * dt;
   if (position.y <= ground || (player.grounded && velocity.y <= 0 && position.y - ground < 0.35)) {
    if (!player.grounded && velocity.y < -4) {
     if (ground < waterLevel - 0.08) splash(position.x, waterLevel, position.z, { count: 14, speed: 2.6 });
     else dust(position.x, ground, position.z, { count: 8, speed: 1.5, size: 0.24, duration: 0.7 });
    }
    position.y = ground;
    velocity.y = 0;
    player.grounded = true;
   } else {
    player.grounded = false;
   }
  }

  const groundSpeed = Math.hypot(velocity.x, velocity.z);
  if (groundSpeed > 0.5) player.facing = Math.atan2(-velocity.x, -velocity.z);
  let turn = player.facing - group.current.rotation.y;
  turn = Math.atan2(Math.sin(turn), Math.cos(turn));
  group.current.rotation.y += turn * Math.min(1, dt * TURN_RESPONSE);
  group.current.position.copy(position);

  const ground = world.height(position.x, position.z);
  shadow.current.visible = !player.hidden && !player.seated && position.y - ground > 0.05;
  shadow.current.position.set(position.x, Math.max(ground, waterLevel) + 0.03, position.z);

  const target = rig.focus ?? position;
  const jumped = !rig.focus && Math.hypot(target.x - state.focus.x, target.z - state.focus.z) > 10;
  const follow = state.started && !jumped && !rig.cut ? 1 - Math.exp(-CAMERA.response * dt) : 1;
  state.started = true;
  const ease = rig.cut ? 1 : follow * 0.6;
  rig.cut = false;
  state.focus.x += (target.x - state.focus.x) * follow;
  state.focus.y += (target.y - state.focus.y) * follow * (rig.focus ? 1 : 0.5);
  state.focus.z += (target.z - (rig.focus ? 0 : CAMERA.lookAhead) - state.focus.z) * follow;
  // Un plano compuesto (sentado en el autocine, al volante, en un guiño) no se acerca ni se aleja con la rueda: sus cuentas suponen esta distancia
  state.distance += (rig.distance * (rig.focus ? 1 : rig.zoom) * portrait - state.distance) * ease;
  state.tilt += ((rig.focus ? rig.tilt ?? 0 : 0) - state.tilt) * ease;
  let swing = (rig.focus ? rig.yaw ?? 0 : 0) - state.yaw;
  swing = Math.atan2(Math.sin(swing), Math.cos(swing));
  state.yaw += swing * ease;
  rig.viewYaw = state.yaw;
  state.lift += ((rig.focus ? rig.lift ?? 1 : 1) - state.lift) * ease;

  rig.shake = Math.max(0, rig.shake - dt * 1.6);
  const shake = reducedMotion ? 0 : rig.shake * rig.shake;
  const lookUp = rig.focus ? 0 : CAMERA.lookUp;
  const flying = rig.focus && player.hidden ? Math.min(1, Math.max(0, (0.85 - rig.space) / 0.2)) : 0;
  const at = rig.focus && player.hidden ? rig.focus : position;
  const out = (!rig.focus || flying > 0) && rig.intro === 0 && world.lookout ? world.lookout(at.x, at.z) * (rig.focus ? flying : 1) : 0;
  state.out += (out - state.out) * (state.started ? 1 - Math.exp(-(flying > 0 ? 4 : 1.6) * dt) : 1);
  const offsetY = lookUp + CAMERA.height * state.distance * state.lift * (1 - LOOKOUT.drop * state.out);
  const offsetZ = CAMERA.back * state.distance * (1 - state.tilt * 0.82);
  camera.position.set(
   state.focus.x + Math.sin(state.yaw) * offsetZ + (Math.random() - 0.5) * shake,
   state.focus.y + offsetY + (Math.random() - 0.5) * shake,
   state.focus.z + Math.cos(state.yaw) * offsetZ,
  );
  look.set(state.focus.x, state.focus.y + lookUp + LOOKOUT.rise * state.out, state.focus.z);
  if (rig.intro > 0) {
   const pose = welcomePose(aspect);
   const k = rig.intro * rig.intro * (3 - 2 * rig.intro);
   const [ox, oy, oz] = WELCOME.origin;
   camera.position.lerp(introPoint.set(ox + pose.camera[0], oy + pose.camera[1], oz + pose.camera[2]), k);
   look.lerp(introPoint.set(ox + pose.look[0], oy + pose.look[1], oz + pose.look[2]), k);
  }
  camera.lookAt(look);
  camera.updateMatrixWorld();
  updateSeeThrough(camera, size, dt);
 });

 return (
  <>
   <group ref={group} name="astronauta">
    <Astronaut />
   </group>
   <mesh ref={shadow} rotation-x={-Math.PI / 2} visible={false}>
    <circleGeometry args={[0.4, 20]} />
    <meshBasicMaterial color="#000000" transparent opacity={0.28} depthWrite={false} />
   </mesh>
  </>
 );
}

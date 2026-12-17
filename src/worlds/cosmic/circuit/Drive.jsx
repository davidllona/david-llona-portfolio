import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import { loadExtra, playSample, setExtraRate, setExtraVolume, startExtraLoop, stopExtraLoop } from "../../../audio/engine";
import { unlit } from "../../../experience/materials";
import { emit, input, player, rig, view, woody } from "../../../experience/state";
import soundData from "../soundData.json";
import { GARAGE_DOOR, ground } from "../layout";
import { createParticles, createSkids } from "./effects";
import { createLaps } from "./laps";
import { CAR, STEP, createPhysics } from "./physics";
import { CAR_SCALE, useSportsCar } from "./car";
import { race } from "./state";
import { FINISH_SEAT, GRID_SPOT } from "./track";

const SOUNDS = ["motor", "chirrido", "frenazo-1", "frenazo-2", "choque"];
// Tres luces rojas, una por segundo, y verde
const LIGHTS = { each: 1, go: 3.6 };
const FLIP = { up: 0.3, wait: 2 };
const DRIFT = { slip: 0.22, speed: 6, rest: 0.5, combo: 1.2, most: 5, rate: 10, award: 5 };
const CRASH = { sound: 25000, loud: 400000, spark: 140000, every: 0.25 };
const CHASE = { back: 5.6, high: 2.1, open: 0.06, rise: 0.025, ahead: 3, lead: 0.12, spring: 9, turn: 3.2, fov: 40, wide: 0.28 };
// En el semáforo la cámara empieza delante del coche y le da la vuelta por el lado de la pista (el garaje queda a la izquierda) hasta quedarse detrás
const INTRO = { turn: 2.35, time: 3, close: 0.15, low: 0.2 };
const GHOST = { key: "circuito-fantasma", every: 3 };
const SEAT = { x: FINISH_SEAT.x, y: ground(FINISH_SEAT.x, FINISH_SEAT.z), z: FINISH_SEAT.z, facing: FINISH_SEAT.facing, clip: "Woody_SitIdle" };
const GEARS = [0, 8, 15, 22, 29, 40];

const scratch = new THREE.Matrix4(), spot = new THREE.Vector3(), spin = new THREE.Quaternion(), size = new THREE.Vector3();
// Las pilas y los conos que se mueven copian su sitio de Rapier; los que duermen se quedan como estaban
function syncLoose(loose, all) {
 const meshes = race.loose;
 if (!meshes) return;
 for (const [list, mesh, scale] of [[loose.stacks, meshes.stacks, 1], [loose.cones, meshes.cones, meshes.coneScale]]) {
  let moved = false;
  list.forEach((one, i) => {
   if (!all && one.body.isSleeping()) return;
   const at = one.body.translation(), turn = one.body.rotation();
   // El modelo tiene la base en su origen y el cuerpo de Rapier, el centro: se baja media altura en el eje del propio objeto
   spin.set(turn.x, turn.y, turn.z, turn.w);
   spot.set(0, -one.shape.height / 2, 0).applyQuaternion(spin).add({ x: at.x, y: at.y, z: at.z });
   mesh.setMatrixAt(i, scratch.compose(spot, spin, size.setScalar(scale)));
   moved = true;
  });
  if (moved) mesh.instanceMatrix.needsUpdate = true;
 }
}

const read = () => {
 try {
  return JSON.parse(localStorage.getItem(GHOST.key));
 } catch {
  return null;
 }
};
const write = (value) => {
 try {
  localStorage.setItem(GHOST.key, JSON.stringify(value));
 } catch {}
};

// Revoluciones de 0 a 1 con una caja de cambios de mentira: suben dentro de cada marcha y caen al cambiar
function revs(speed, throttle) {
 const v = Math.abs(speed);
 const gear = Math.max(0, GEARS.findIndex((top) => v < top) - 1);
 const low = GEARS[gear], high = GEARS[gear + 1] ?? GEARS.at(-1);
 return Math.min(1, 0.18 + 0.72 * ((v - low) / (high - low)) + throttle * 0.1);
}

function useKeys() {
 const held = useRef({ handbrake: false });
 useEffect(() => {
  const onKey = (event) => {
   if (!race.driving) return;
   const down = event.type === "keydown";
   if (event.code === "Space") {
    held.current.handbrake = down;
    event.preventDefault();
   }
   if (!down || event.repeat) return;
   if (event.code === "Escape") {
    event.stopImmediatePropagation();
    race.exit?.();
   } else if (event.code === "KeyR") race.respawn?.();
  };
  window.addEventListener("keydown", onKey, true);
  window.addEventListener("keyup", onKey, true);
  return () => {
   window.removeEventListener("keydown", onKey, true);
   window.removeEventListener("keyup", onKey, true);
  };
 }, []);
 return held;
}

function controls(held, stage) {
 const { keys } = input, touch = race.touch;
 const right = touch.steer || (keys.right ? 1 : 0) - (keys.left ? 1 : 0);
 if (stage === "lights") return { throttle: 0, brake: 0, right, handbrake: false, rev: keys.forward || touch.throttle ? 1 : 0 };
 return { throttle: keys.forward || touch.throttle ? 1 : 0, brake: keys.back || touch.brake ? 1 : 0, right, handbrake: held.handbrake || touch.handbrake };
}

function ghostMaterial() {
 const material = unlit({ transparent: true, depthWrite: false });
 material.color = new THREE.Color("#7ff6ff");
 material.opacity = 0.32;
 return material;
}

export default function Drive() {
 const car = useSportsCar();
 const held = useKeys();
 const sim = useRef(null);
 const effects = useMemo(() => ({ particles: createParticles(), skids: createSkids() }), []);
 const ghost = useRef(null);
 const ghostLook = useMemo(ghostMaterial, []);
 const run = useMemo(
  () => ({
   stage: "off",
   clock: 0,
   left: 0,
   time: 0,
   steps: 0,
   laps: createLaps(),
   pose: { from: new THREE.Vector3(), to: new THREE.Vector3(), turnFrom: new THREE.Quaternion(), turnTo: new THREE.Quaternion() },
   chain: { time: 0, points: 0, combo: 1, calm: 0, awarded: false },
   flip: 0,
   crash: 0,
   dent: new THREE.Euler(),
   lean: { roll: 0, pitch: 0, last: 0, push: 0 },
   eye: null,
   heading: 0,
   arm: 1,
   saved: null,
   record: [],
   best: read(),
   wag: 0,
   braking: false,
  }),
  [],
 );

 useEffect(() => {
  let live = true;
  createPhysics().then((made) => {
   if (!live) return made.free();
   sim.current = made;
   race.enter = enter;
   if (import.meta.env.DEV) window.__world.circuit = { sim: made, run };
  });
  return () => {
   live = false;
   if (race.driving) exit();
   race.enter = race.exit = race.respawn = null;
   sim.current?.free();
   sim.current = null;
   effects.particles.dispose();
   effects.skids.dispose();
   ghostLook.dispose();
  };
  // eslint-disable-next-line react-hooks/exhaustive-deps
 }, []);

 const home = () => {
  sim.current.resetLoose();
  syncLoose(sim.current.loose, true);
  run.dent.set(0, 0, 0);
 };

 function place(spot) {
  sim.current.place({ x: spot.x, z: spot.z, heading: spot.heading });
  const { body } = sim.current.car, at = body.translation(), turn = body.rotation();
  run.pose.from.set(at.x, at.y, at.z);
  run.pose.to.copy(run.pose.from);
  run.pose.turnFrom.set(turn.x, turn.y, turn.z, turn.w);
  run.pose.turnTo.copy(run.pose.turnFrom);
  run.flip = 0;
  run.eye = null;
 }

 function startLights() {
  place(GRID_SPOT);
  home();
  effects.skids.clear();
  Object.assign(run, { stage: "lights", clock: 0, record: [] });
  Object.assign(run.chain, { time: 0, points: 0, combo: 1, calm: 0 });
  Object.assign(race.hud, { stage: "lights", lap: 1, time: 0, lapTime: 0, lights: 0, drift: 0, combo: 1, chain: 0, best: run.best?.time ?? null });
  emit("circuit", { type: "lights" });
 }

 function enter() {
  if (race.driving || !sim.current) return;
  race.driving = true;
  run.saved = { focus: rig.focus, distance: rig.distance, tilt: rig.tilt, yaw: rig.yaw, lift: rig.lift };
  Object.assign(player, { frozen: true, hidden: true });
  player.velocity.set(0, 0, 0);
  woody.pin = { ...SEAT };
  race.exit = exit;
  race.respawn = respawn;
  race.restart = startLights;
  loadExtra(Object.fromEntries(SOUNDS.map((name) => [name, soundData[name]]))).then(() => race.driving && startExtraLoop("motor", 0.25, 0.6));
  startLights();
  emit("circuit", { type: "enter" });
 }

 function exit() {
  if (!race.driving) return;
  race.driving = false;
  run.stage = "off";
  race.hud.stage = "off";
  stopExtraLoop("motor", 0.4);
  stopExtraLoop("chirrido", 0.2);
  home();
  effects.skids.clear();
  woody.pin = null;
  player.position.set(GARAGE_DOOR.x, ground(GARAGE_DOOR.x, GARAGE_DOOR.z), GARAGE_DOOR.z);
  player.facing = 0;
  Object.assign(player, { frozen: false, hidden: false });
  input.jumpQueued = false;
  if (run.saved) Object.assign(rig, run.saved, { cut: true });
  if (view.camera) {
   view.camera.fov = CHASE.fov;
   view.camera.updateProjectionMatrix();
  }
  if (ghost.current) ghost.current.visible = false;
  emit("circuit", { type: "exit" });
 }

 function respawn() {
  if (run.stage === "lights" || run.stage === "off") return;
  place(run.laps.respawn());
  run.chain.points = 0;
  emit("circuit", { type: "respawn" });
 }

 function crash(hits) {
  for (const hit of hits) {
   if (hit.force < CRASH.sound || run.time - run.crash < CRASH.every) continue;
   run.crash = run.time;
   const strength = Math.min(1, hit.force / CRASH.loud), { body } = sim.current.car, at = body.translation();
   playSample("choque", { gain: (hit.loose ? 0.25 : 0.4) + strength * 0.6, rate: 0.9 + Math.random() * 0.2, x: at.x, z: at.z });
   rig.shake = Math.max(rig.shake, strength * (hit.loose ? 0.4 : 1));
   if (hit.loose) continue;
   if (run.chain.time > 0) Object.assign(run.chain, { time: 0, points: 0, combo: 1 });
   if (hit.force > CRASH.spark) {
    const d = hit.direction;
    effects.particles.sparks([at.x - d.x * 1.2, at.y + 0.5, at.z - d.z * 1.2], { x: d.x, z: d.z }, 10 + Math.round(strength * 14));
    // Un golpe fuerte deja la carrocería algo torcida hasta la vuelta siguiente
    run.dent.z = THREE.MathUtils.clamp(run.dent.z + (Math.random() - 0.5) * strength * 0.05, -0.05, 0.05);
    run.dent.x = THREE.MathUtils.clamp(run.dent.x + (Math.random() - 0.5) * strength * 0.04, -0.04, 0.04);
   }
  }
 }

 function drifting(state) {
  const chain = run.chain;
  if (Math.abs(state.slip) > DRIFT.slip && Math.abs(state.speed) > DRIFT.speed && state.grounded >= 3) {
   chain.time += STEP;
   chain.calm = 0;
   chain.combo = Math.min(DRIFT.most, 1 + Math.floor(chain.time / DRIFT.combo));
   chain.points += Math.abs(state.speed) * STEP * DRIFT.rate * chain.combo;
   if (chain.time >= DRIFT.award && !chain.awarded) {
    chain.awarded = true;
    emit("circuit", { type: "drift", seconds: chain.time });
   }
   return;
  }
  if (!chain.time) return;
  chain.calm += STEP;
  if (chain.calm < DRIFT.rest) return;
  race.hud.drift += Math.round(chain.points);
  Object.assign(chain, { time: 0, points: 0, combo: 1, calm: 0, awarded: false });
 }

 function lapDone(result) {
  home();
  run.wag = 2;
  woody.pin = { ...SEAT, clip: "Woody_TailWag_Happy", loop: false };
  const best = !run.best || result.lap < run.best.time;
  if (best) {
   run.best = { time: result.lap, frames: run.record };
   write(run.best);
  }
  run.record = [];
  race.hud.best = run.best.time;
  emit("circuit", { type: "lap", time: result.lap, best, finish: result.finish ?? null });
  if (result.finish === undefined) return;
  run.stage = "done";
  race.hud.stage = "done";
 }

 function step() {
  const machine = sim.current;
  const hits = machine.step(controls(held.current, run.stage));
  run.time += STEP;
  run.steps += 1;
  const { body } = machine.car, at = body.translation(), turn = body.rotation();
  run.pose.from.copy(run.pose.to);
  run.pose.turnFrom.copy(run.pose.turnTo);
  run.pose.to.set(at.x, at.y, at.z);
  run.pose.turnTo.set(turn.x, turn.y, turn.z, turn.w);
  // La aceleración se mide en el paso fijo: por fotograma, con pantallas de 120 Hz, saldría a saltos
  run.lean.push = (machine.state.speed - run.lean.last) / STEP;
  run.lean.last = machine.state.speed;
  if (run.stage === "lights") {
   run.clock += STEP;
   race.hud.lights = Math.min(4, Math.floor(run.clock / LIGHTS.each) + (run.clock >= LIGHTS.go ? 1 : 0));
   if (run.clock >= LIGHTS.go) {
    run.stage = "racing";
    race.hud.stage = "racing";
    run.laps.begin(run.time);
    emit("circuit", { type: "go" });
   }
   return;
  }
  crash(hits);
  drifting(machine.state);
  const up = 1 - 2 * (turn.x * turn.x + turn.z * turn.z);
  run.flip = up < FLIP.up ? run.flip + STEP : 0;
  if (run.flip > FLIP.wait || at.y < -4) respawn();
  if (run.stage !== "racing") return;
  if (run.steps % GHOST.every === 0) run.record.push([at.x, at.y, at.z, turn.x, turn.y, turn.z, turn.w].map((one) => Math.round(one * 1000) / 1000));
  const result = run.laps.update(at.x, at.z, run.time);
  if (result) lapDone(result);
  race.hud.lap = run.laps.run.lap;
  race.hud.lapTime = run.time - run.laps.run.lapStart;
  race.hud.time = run.time - run.laps.run.start;
 }

 const local = useMemo(() => ({ eye: new THREE.Vector3(), look: new THREE.Vector3(), wanted: new THREE.Vector3(), forward: new THREE.Vector3(), velocity: new THREE.Vector3(), turn: new THREE.Quaternion(), at: new THREE.Vector3(), origin: new THREE.Vector3(), level: new THREE.Vector3() }), []);

 // La cámara va detrás, mirando por delante del coche; se aleja con la velocidad y nunca queda al otro lado de un muro
 function chase(at, delta, speed) {
  const { eye, look, forward, velocity, wanted } = local;
  const v = sim.current.car.body.linvel();
  velocity.set(v.x, 0, v.z);
  forward.set(0, 0, 1).applyQuaternion(local.turn).setY(0).normalize();
  if (velocity.length() > 4 && speed > 0) forward.lerp(velocity.normalize(), 0.5).normalize();
  // La cámara gira detrás del coche con algo de retraso: el coche se ve girar en el plano en vez de arrastrar el horizonte con cada toque
  const heading = Math.atan2(forward.x, forward.z), turn = Math.atan2(Math.sin(heading - run.heading), Math.cos(heading - run.heading));
  run.heading = run.eye ? run.heading + turn * (1 - Math.exp(-CHASE.turn * delta)) : heading;
  forward.set(Math.sin(run.heading), 0, Math.cos(run.heading));
  const intro = run.stage === "lights" ? 1 - THREE.MathUtils.smootherstep(run.clock + run.left, 0, INTRO.time) : 0, around = run.heading + INTRO.turn * intro;
  const back = (CHASE.back + Math.abs(speed) * CHASE.open) * (1 - INTRO.close * intro), high = (CHASE.high + Math.abs(speed) * CHASE.rise) * (1 - INTRO.low * intro);
  look.copy(at).addScaledVector(forward, (CHASE.ahead + Math.abs(speed) * CHASE.lead) * (1 - intro)).setY(at.y + 0.9);
  wanted.set(at.x - Math.sin(around) * back, at.y + high, at.z - Math.cos(around) * back);
  if (!run.eye) run.eye = wanted.clone();
  run.eye.lerp(wanted, 1 - Math.exp(-CHASE.spring * delta));
  // El rayo va a ras del techo, que por arriba pasaría sobre el muro bajo. Pegada a un muro se queda a este lado y sube para mirar por encima;
  // al despegarse vuelve atrás sin saltos
  const origin = local.origin.copy(at).setY(at.y + 1.2), level = local.level.copy(run.eye).setY(origin.y), length = origin.distanceTo(level) || 1;
  run.arm = Math.min(Math.max(0, sim.current.reach(origin, level) * length - 0.4) / length, run.arm + delta * 1.5);
  eye.copy(origin).lerp(run.eye, run.arm);
  eye.y += (1 - run.arm) * 2;
  const tall = Math.max(1, 1.15 / (view.camera?.aspect ?? 1.6)), across = Math.hypot(eye.x - look.x, eye.z - look.z);
  const distance = across / (10.41 * tall);
  Object.assign(rig, { focus: { x: look.x, y: look.y, z: look.z }, distance, tilt: 0, yaw: Math.atan2(eye.x - look.x, eye.z - look.z), lift: (eye.y - look.y) / (8.43 * distance * tall), cut: true });
  if (view.camera) {
   view.camera.fov = CHASE.fov + Math.min(14, Math.abs(speed) * CHASE.wide);
   view.camera.updateProjectionMatrix();
  }
 }

 function sound(speed, pad, state) {
  const rpm = revs(speed, pad.throttle || pad.rev || 0);
  setExtraRate("motor", 0.55 + rpm * 1.25);
  setExtraVolume("motor", 0.18 + rpm * 0.12 + (pad.throttle ? 0.08 : 0), 0.1);
  const screech = Math.min(1, Math.max(0, (Math.abs(state.slip) - 0.12) * 3) * Math.min(1, Math.abs(speed) / 8));
  if (screech > 0.05) startExtraLoop("chirrido", 0.01, 0.1);
  setExtraVolume("chirrido", screech * 0.35, 0.08);
  const braking = pad.brake && speed > 12;
  if (braking && !run.braking) playSample(Math.random() < 0.5 ? "frenazo-1" : "frenazo-2", { gain: 0.35 });
  run.braking = braking;
 }

 // Las ruedas traseras marcan el asfalto al derrapar o frenar fuerte, y humean si además van rápido
 function marks(state, pad) {
  const { vehicle, body } = sim.current.car, v = body.linvel();
  const sliding = Math.abs(state.slip) > 0.16 || (pad.brake && Math.abs(state.speed) > 10) || (pad.handbrake && Math.abs(state.speed) > 4);
  for (const i of [2, 3]) {
   const contact = vehicle.wheelIsInContact(i) && vehicle.wheelContactPoint(i);
   effects.skids.mark(i, contact?.x, contact?.y, contact?.z, Boolean(contact) && sliding);
   if (contact && Math.abs(state.slip) > DRIFT.slip && Math.random() < 0.35) {
    const flat = Math.hypot(v.x, v.z) || 1;
    effects.particles.smoke([contact.x, contact.y + 0.2, contact.z], { x: -v.x / flat, z: -v.z / flat });
   }
  }
 }

 function draw(alpha, delta) {
  const { pose } = run, group = race.car;
  const at = local.at.copy(pose.from).lerp(pose.to, alpha);
  local.turn.copy(pose.turnFrom).slerp(pose.turnTo, alpha);
  group.position.copy(at);
  group.quaternion.copy(local.turn);
  const { vehicle } = sim.current.car, state = sim.current.state;
  const [body, ...wheels] = group.children;
  wheels.forEach((wheel, i) => {
   wheel.position.y = CAR.connect - (vehicle.wheelSuspensionLength(i) ?? CAR.rest);
   wheel.rotation.y = vehicle.wheelSteering(i) ?? 0;
   wheel.children[0].rotation.x = vehicle.wheelRotation(i) ?? 0;
  });
  // La carrocería se inclina hacia fuera en las curvas y cabecea al frenar y acelerar
  const lean = run.lean, w = sim.current.car.body.angvel();
  const side = THREE.MathUtils.clamp(-w.y * state.speed * 0.006, -0.07, 0.07), pitch = THREE.MathUtils.clamp(lean.push * 0.004, -0.05, 0.05);
  lean.roll += (side - lean.roll) * Math.min(1, delta * 6);
  lean.pitch += (pitch - lean.pitch) * Math.min(1, delta * 4);
  body.rotation.set(lean.pitch + run.dent.x, 0, lean.roll + run.dent.z);
  player.position.set(at.x, at.y, at.z);
  return at;
 }

 function showGhost() {
  const mesh = ghost.current, frames = run.best?.frames;
  if (!mesh) return;
  const frame = frames && run.stage === "racing" ? frames[Math.min(frames.length - 1, Math.floor(race.hud.lapTime / (STEP * GHOST.every)))] : null;
  mesh.visible = Boolean(frame);
  if (!frame) return;
  mesh.position.set(frame[0], frame[1], frame[2]);
  mesh.quaternion.set(frame[3], frame[4], frame[5], frame[6]);
 }

 useFrame((_, rawDelta) => {
  const machine = sim.current;
  if (!machine || !race.driving || !race.car) return;
  const delta = Math.min(rawDelta, 0.1);
  run.left += delta;
  let pad = controls(held.current, run.stage);
  while (run.left >= STEP) {
   step();
   run.left -= STEP;
   if (!race.driving) return;
   pad = controls(held.current, run.stage);
   marks(machine.state, pad);
  }
  const at = draw(run.left / STEP, delta);
  syncLoose(machine.loose, false);
  const speed = machine.state.speed;
  chase(at, delta, speed);
  sound(speed, pad, machine.state);
  showGhost();
  Object.assign(race.hud, { speed: Math.abs(speed) * 3.6, chain: Math.round(run.chain.points), combo: run.chain.combo });
  if (run.wag > 0 && (run.wag -= delta) <= 0) woody.pin = { ...SEAT };
 });

 return (
  <>
   <mesh ref={ghost} name="fantasma de la mejor vuelta" geometry={car.body} material={ghostLook} scale={CAR_SCALE} visible={false} />
   {[...effects.particles.meshes, effects.skids.mesh].map((mesh) => (
    <primitive key={mesh.name} object={mesh} />
   ))}
  </>
 );
}

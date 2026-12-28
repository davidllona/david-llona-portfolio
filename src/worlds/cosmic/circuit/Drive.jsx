import { useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import { loadExtra, playSample, setExtraRate, setExtraVolume, startExtraLoop, stopExtraLoop } from "../../../audio/engine";
import { emit, events, input, player, rig, view, woody } from "../../../experience/state";
import soundData from "../soundData.json";
import { CIRCUIT } from "../../../content/circuito";
import { circuitBoard, circuitRuns } from "../../../game/scores";
import { PIT_GATE, ground } from "../layout";
import { createParticles, createSkids } from "./effects";
import { createLaps } from "./laps";
import { CAR, STEP, createPhysics } from "./physics";
import { chase } from "./chase";
import { useSportsCar } from "./car";
import { GHOST, encodeRun, keepLocal, loadRivals, nameLocal } from "./runs";
import { RivalCars } from "./RivalCars";
import { radio } from "./radio";
import { race } from "./state";
import { HOOP } from "./leap";
import { FINISH_SEAT, GRID_SPOT, LEAP, RAIL, nearest } from "./track";

const SOUNDS = ["motor", "chirrido", "frenazo-1", "frenazo-2", "choque", "rayo"];
// Tres luces rojas, una por segundo, y verde
// Tres, dos, uno: un segundo por número con el coche quieto; el crono no corre hasta el «¡Ya!»
const LIGHTS = { each: 1, count: 3 };
const FLIP = { up: 0.3, wait: 2 };
// Más allá de la barrera no hay nada que hacer: si aun así acaba fuera, vuelve solo
const LOST = { reach: RAIL + 0.6, wait: 1 };
const DRIFT = { slip: 0.22, speed: 6, rest: 0.5, combo: 1.2, most: 5, rate: 10, award: 5 };
const CRASH = { sound: 25000, loud: 400000, spark: 140000, every: 0.25 };
// Roce contra un muro: chispas sueltas mientras dura, sin el golpe ni el sonido de un choque
const SCRAPE = { force: 4000, speed: 4, every: 0.06 };
// La carrocería apenas cabecea al frenar y acelerar y se inclina un poco en las curvas. El amortiguador es el justo para que llegue sin pasarse
const BODY = { pitch: 0.0014, roll: 0.0022, most: 0.035, spring: 64, damp: 16 };
const JOLT = { kerb: 0.07, rumble: 0.03, land: 0.04, most: 0.3 };
const INTRO_TIME = 3;
const BOOST_FADE = 0.4;
// El salto grande: cuenta desde que las ruedas dejan la rampa; con menos metros que «least» es caerse del escalón.
// El aro sigue avivado «blaze» segundos después de cruzarlo
const FLIGHT = { near: 5, least: 8, wide: 0.15, blaze: 1.2, key: "circuito-salto" };
// El polvo de la tierra empieza a verse a partir de esta velocidad (m/s)
const DUST = 7;
const bestRace = () => {
 const best = circuitBoard.myBest();
 return best ? best.score / 1000 : null;
};
// El mejor salto en este navegador: los metros y si se cayó limpio, que a igual distancia vale más
const longest = {
 get() {
  try {
   const kept = JSON.parse(localStorage.getItem(FLIGHT.key));
   return typeof kept === "number" ? { metres: kept, clean: false } : { metres: Number(kept?.metres) || 0, clean: Boolean(kept?.clean) };
  } catch {
   return { metres: 0, clean: false };
  }
 },
 set(best) {
  try {
   localStorage.setItem(FLIGHT.key, JSON.stringify(best));
  } catch {}
 },
};
const SEAT = { x: FINISH_SEAT.x, y: ground(FINISH_SEAT.x, FINISH_SEAT.z), z: FINISH_SEAT.z, facing: FINISH_SEAT.facing, clip: "Woody_SitIdle" };

const scratch = new THREE.Matrix4(), spot = new THREE.Vector3(), spin = new THREE.Quaternion(), size = new THREE.Vector3(1, 1, 1);
// Las pilas que se mueven copian su sitio de Rapier; las que duermen se quedan como estaban
function syncLoose({ stacks }, all) {
 const mesh = race.loose?.stacks;
 if (!mesh) return;
 let moved = false;
 stacks.forEach((one, i) => {
  if (!all && one.body.isSleeping()) return;
  const at = one.body.translation(), turn = one.body.rotation();
  // El modelo tiene la base en su origen y el cuerpo de Rapier, el centro: se baja media altura en el eje del propio objeto
  spin.set(turn.x, turn.y, turn.z, turn.w);
  spot.set(0, -one.shape.height / 2, 0).applyQuaternion(spin).add({ x: at.x, y: at.y, z: at.z });
  mesh.setMatrixAt(i, scratch.compose(spot, spin, size));
  moved = true;
 });
 if (moved) mesh.instanceMatrix.needsUpdate = true;
}

// Revoluciones de 0 a 1 con la marcha de la física: suben dentro de cada una y caen al cambiar
function revs(speed, throttle, gear) {
 const { at } = CAR.gears, low = at[gear - 1] ?? 0, high = at[gear] ?? at.at(-1) * 1.25;
 return Math.min(1, 0.18 + 0.72 * Math.max(0, (Math.abs(speed) - low) / (high - low)) + throttle * 0.1);
}

function spring(axis, target, delta) {
 axis.speed += (BODY.spring * (target - axis.value) - BODY.damp * axis.speed) * delta;
 axis.value = THREE.MathUtils.clamp(axis.value + axis.speed * delta, -BODY.most, BODY.most);
}

function useKeys() {
 const held = useRef({ handbrake: false });
 useEffect(() => {
  const onKey = (event) => {
   if (!race.driving) return;
   const down = event.type === "keydown";
   // En la pausa y en la meta el teclado es del menú, y al escribir el nombre, del nombre
   const menu = race.paused || race.hud.stage === "done";
   if (event.code === "Space") {
    held.current.handbrake = down && !menu;
    if (!menu) event.preventDefault();
   }
   if (event.code === "Escape") {
    // Mantener Esc repite la tecla: sin esto, las repeticiones llegarían a la pausa del porfolio
    event.stopImmediatePropagation();
    event.preventDefault();
    if (!down || event.repeat) return;
    if (race.hud.stage === "done") race.exit?.();
    else if (race.paused) race.resume?.();
    else race.pause?.();
    return;
   }
   if (!down || event.repeat || menu) return;
   if (event.code === "KeyR") race.respawn?.();
   else if (event.code === "KeyQ") radio.next();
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

export default function Drive() {
 const car = useSportsCar();
 const held = useKeys();
 const sim = useRef(null);
 const effects = useMemo(() => ({ particles: createParticles(), skids: createSkids() }), []);
 const [rivals, setRivals] = useState([]);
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
   lost: 0,
   crash: 0,
   dent: new THREE.Euler(),
   lean: { roll: { value: 0, speed: 0 }, pitch: { value: 0, speed: 0 }, last: 0, push: 0 },
   eye: null,
   heading: 0,
   arm: 1,
   fov: 40,
   boost: 0,
   air: 0,
   leap: null,
   hoop: 0,
   kerb: 0,
   scrape: 0,
   saved: null,
   trace: [],
   last: null,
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
  const onSaved = (event) => {
   const last = run.last, name = circuitBoard.lastName();
   if (event.detail?.type !== "saved" || !last || !name) return;
   nameLocal(last.id, name);
   circuitRuns.save(name, last.score, last.run).catch((error) => console.warn("[circuito] la carrera no se ha podido subir:", error?.code ?? error?.message ?? error));
   run.last = null;
  };
  events.addEventListener(circuitBoard.channel, onSaved);
  return () => {
   live = false;
   events.removeEventListener(circuitBoard.channel, onSaved);
   if (race.driving) exit();
   race.enter = race.exit = race.respawn = race.pause = race.resume = race.nextStation = null;
   sim.current?.free();
   sim.current = null;
   effects.particles.dispose();
   effects.skids.dispose();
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
  run.flip = run.lost = 0;
  run.leap = null;
  race.leaping = race.hoop = false;
  run.eye = null;
 }

 function startLights() {
  place(GRID_SPOT);
  home();
  effects.skids.clear();
  Object.assign(run, { stage: "lights", clock: 0, trace: [] });
  race.paused = false;
  race.clock = 0;
  loadRivals().then((list) => race.driving && setRivals(list));
  Object.assign(run.chain, { time: 0, points: 0, combo: 1, calm: 0 });
  Object.assign(race.hud, { stage: "lights", lap: 1, time: 0, lapTime: 0, lights: 0, drift: 0, combo: 1, chain: 0, best: bestRace() });
  emit("circuit", { type: "lights" });
  race.hud.lights = 1;
  emit("circuit", { type: "count", left: LIGHTS.count });
 }

 function enter() {
  if (race.driving || !sim.current) return;
  race.driving = true;
  run.saved = { focus: rig.focus, distance: rig.distance, tilt: rig.tilt, yaw: rig.yaw, lift: rig.lift };
  run.fov = view.camera?.fov ?? run.fov;
  Object.assign(player, { frozen: true, hidden: true });
  player.velocity.set(0, 0, 0);
  woody.pin = { ...SEAT };
  race.exit = exit;
  race.respawn = respawn;
  race.restart = startLights;
  race.pause = pause;
  race.resume = resume;
  race.nextStation = radio.next;
  radio.on();
  loadExtra(Object.fromEntries(SOUNDS.map((name) => [name, soundData[name]]))).then(() => race.driving && startExtraLoop("motor", 0.25, 0.6));
  startLights();
  emit("circuit", { type: "enter", handheld: race.handheld });
 }

 function exit() {
  if (!race.driving) return;
  race.driving = false;
  race.paused = false;
  run.stage = "off";
  race.hud.stage = "off";
  stopExtraLoop("motor", 0.4);
  stopExtraLoop("chirrido", 0.2);
  home();
  effects.skids.clear();
  woody.pin = null;
  player.position.set(PIT_GATE.x, ground(PIT_GATE.x, PIT_GATE.z), PIT_GATE.z);
  player.facing = Math.PI;
  Object.assign(player, { frozen: false, hidden: false });
  input.jumpQueued = false;
  if (run.saved) Object.assign(rig, run.saved, { cut: true });
  if (view.camera) {
   view.camera.fov = run.fov;
   view.camera.updateProjectionMatrix();
  }
  setRivals([]);
  radio.off();
  emit("circuit", { type: "exit" });
 }

 function respawn() {
  if (run.stage === "lights" || run.stage === "off") return;
  place(run.laps.respawn());
  run.chain.points = 0;
  emit("circuit", { type: "respawn" });
 }

 // En pausa la simulación no avanza, así que el cronómetro tampoco; motor y chirrido se callan
 function pause() {
  if (!race.driving || race.paused || run.stage === "done") return;
  race.paused = true;
  setExtraVolume("motor", 0.0001, 0.2);
  setExtraVolume("chirrido", 0.0001, 0.1);
  emit("circuit", { type: "pause" });
 }

 function resume() {
  if (!race.paused) return;
  race.paused = false;
  Object.assign(race.touch, { steer: 0, throttle: false, brake: false, handbrake: false });
  held.current.handbrake = false;
  emit("circuit", { type: "resume" });
 }

 function scrape(hit, at) {
  if (hit.loose || hit.force < SCRAPE.force || Math.abs(sim.current.state.speed) < SCRAPE.speed || run.time - run.scrape < SCRAPE.every) return;
  run.scrape = run.time;
  const d = hit.direction;
  effects.particles.sparks([at.x - d.x * 1.0, at.y + 0.35, at.z - d.z * 1.0], { x: -d.z * 0.3, z: d.x * 0.3 }, 3);
 }

 function crash(hits) {
  for (const hit of hits) {
   scrape(hit, sim.current.car.body.translation());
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

 // Pianos, aterrizajes y turbo se notan en la cámara: un golpe seco al entrar y un temblor mientras se va encima
 function jolts(state) {
  if (state.kerb && Math.abs(state.speed) > 5) rig.shake = Math.max(rig.shake, run.kerb ? JOLT.rumble : JOLT.kerb);
  run.kerb = state.kerb;
  if (state.landed > 2) {
   rig.shake = Math.max(rig.shake, Math.min(JOLT.most, state.landed * JOLT.land));
   emit("circuit", { type: "land", fall: state.landed });
  }
  if (state.boosted) {
   playSample("rayo", { gain: 0.45, rate: 1.4 });
   rig.shake = Math.max(rig.shake, JOLT.kerb);
   emit("circuit", { type: "turbo" });
  }
  leap(state);
  // El ángulo se abre de golpe con el turbo o en pleno salto y se cierra al apagarse
  const boost = Math.max(Math.min(1, state.turbo / BOOST_FADE), race.leaping ? FLIGHT.wide : 0);
  run.boost += (boost - run.boost) * (boost > run.boost ? 0.5 : 0.05);
  run.air += ((race.leaping ? 1 : 0) - run.air) * (race.leaping ? 0.12 : 0.06);
 }

 function leap(state) {
  const at = sim.current.car.body.translation();
  if (!state.grounded) {
   if (!run.leap && state.speed > 0 && Math.abs(state.hint - LEAP.lip) < FLIGHT.near) run.leap = { x: at.x, z: at.z };
   race.leaping = Boolean(run.leap);
   if (run.leap && state.hint >= HOOP.s && state.hint < HOOP.s + FLIGHT.near) run.hoop = FLIGHT.blaze;
   race.hoop = run.hoop > 0;
   return;
  }
  run.hoop = Math.max(0, run.hoop - STEP);
  race.hoop = run.hoop > 0;
  if (!run.leap) return;
  const metres = Math.round(Math.hypot(at.x - run.leap.x, at.z - run.leap.z)), clean = state.touch > 0;
  run.leap = null;
  race.leaping = false;
  if (metres < FLIGHT.least) return;
  const best = longest.get(), record = metres > best.metres || (metres === best.metres && clean && !best.clean);
  if (record) longest.set({ metres, clean });
  for (const wheel of [2, 3]) {
   const contact = sim.current.car.vehicle.wheelContactPoint(wheel);
   if (contact) effects.particles.sparks([contact.x, contact.y + 0.1, contact.z], { x: 0, z: 0 }, 9);
  }
  emit("circuit", { type: "leap", metres, record, clean });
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
  const finish = result.finish ?? null, mine = bestRace();
  // El récord es el de la carrera entera: una vuelta rápida suelta no cuenta
  const record = finish !== null && (mine === null || finish < mine);
  if (record) circuitBoard.noteResult(finish * 1000);
  race.hud.best = bestRace();
  emit("circuit", { type: "lap", time: result.lap, record, finish });
  if (finish === null) return;
  run.stage = "done";
  race.hud.stage = "done";
  keepRun(finish);
 }

 // La carrera recién acabada se queda en este navegador entre las tres mejores; al guardar el tiempo con nombre, sube al tablón con él
 function keepRun(finish) {
  run.last = { id: String(Date.now()), name: CIRCUIT.board.you, score: Math.round(finish * 1000), run: encodeRun(run.trace) };
  keepLocal(run.last);
  run.trace = [];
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
   const beat = Math.floor(run.clock / LIGHTS.each);
   if (beat < LIGHTS.count && beat + 1 !== race.hud.lights) {
    race.hud.lights = beat + 1;
    emit("circuit", { type: "count", left: LIGHTS.count - beat });
   }
   if (beat >= LIGHTS.count) {
    run.stage = "racing";
    race.hud.stage = "racing";
    run.laps.begin(run.time);
    run.trace = [];
    emit("circuit", { type: "go" });
   }
   return;
  }
  crash(hits);
  jolts(machine.state);
  drifting(machine.state);
  const up = 1 - 2 * (turn.x * turn.x + turn.z * turn.z);
  run.flip = up < FLIP.up ? run.flip + STEP : 0;
  run.lost = nearest(at.x, at.z).distance > LOST.reach ? run.lost + STEP : 0;
  if (run.flip > FLIP.wait || run.lost > LOST.wait || at.y < -4) respawn();
  if (run.stage !== "racing") return;
  if (run.trace.length * GHOST.every <= Math.round((run.time - run.laps.run.start) / STEP)) run.trace.push([at.x, at.y, at.z, turn.x, turn.y, turn.z, turn.w]);
  const result = run.laps.update(at.x, at.z, run.time);
  if (result) lapDone(result);
  if (run.laps.reverse(at.x, at.z, machine.state.speed)) emit("circuit", { type: "reverse" });
  race.hud.lap = run.laps.run.lap;
  race.hud.lapTime = run.time - run.laps.run.lapStart;
  race.hud.time = run.time - run.laps.run.start;
 }

 const local = useMemo(() => ({ turn: new THREE.Quaternion(), at: new THREE.Vector3() }), []);

 function sound(speed, pad, state) {
  const rpm = revs(speed, pad.throttle || pad.rev || 0, state.gear);
  setExtraRate("motor", 0.55 + rpm * 1.25);
  setExtraVolume("motor", 0.18 + rpm * 0.12 + (pad.throttle ? 0.08 : 0), 0.1);
  const screech = Math.min(1, Math.max(0, (Math.abs(state.slip) - 0.12) * 3) * Math.min(1, Math.abs(speed) / 8));
  if (screech > 0.05) startExtraLoop("chirrido", 0.01, 0.1);
  setExtraVolume("chirrido", screech * 0.35, 0.08);
  const braking = pad.brake && speed > 12;
  if (braking && !run.braking) playSample(Math.random() < 0.5 ? "frenazo-1" : "frenazo-2", { gain: 0.35 });
  run.braking = braking;
 }

 // Las ruedas traseras marcan el asfalto al derrapar o frenar fuerte, y humean cuanto más patinan; al salir desde parado, no, que tapaba el coche
 function marks(state, pad) {
  const { vehicle, body } = sim.current.car, v = body.linvel(), speed = Math.abs(state.speed), slip = Math.abs(state.slip);
  const sliding = slip > 0.16 || (pad.brake && state.speed > 10) || (pad.handbrake && speed > 4);
  const force = state.sand ? 0 : Math.max(Math.min(1, Math.max(0, slip - DRIFT.slip * 0.7) * 2.6 * Math.min(1, speed / 9)), pad.handbrake && speed > 6 ? 0.6 : 0, pad.brake && state.speed > 16 ? 0.35 : 0);
  for (const i of [2, 3]) {
   const contact = vehicle.wheelIsInContact(i) && vehicle.wheelContactPoint(i);
   effects.skids.mark(i, contact?.x, contact?.y, contact?.z, Boolean(contact) && sliding);
   if (contact && force > 0.05 && Math.random() < force * 0.9) effects.particles.smoke([contact.x, contact.y, contact.z], v, force);
  }
  // Fuera del asfalto las ruedas levantan polvo
  if (!state.sand || Math.random() > Math.min(0.6, (speed - DUST) * 0.04)) return;
  const wheel = Math.floor(Math.random() * 4), contact = vehicle.wheelIsInContact(wheel) && vehicle.wheelContactPoint(wheel);
  if (contact) effects.particles.dust([contact.x, contact.y, contact.z], v);
 }

 function draw(alpha, delta) {
  const { pose } = run, group = race.car;
  const at = local.at.copy(pose.from).lerp(pose.to, alpha);
  local.turn.copy(pose.turnFrom).slerp(pose.turnTo, alpha);
  group.position.copy(at);
  group.quaternion.copy(local.turn);
  const { vehicle } = sim.current.car, state = sim.current.state;
  const [body, ...wheels] = group.children.slice(0, 5);
  wheels.forEach((wheel, i) => {
   wheel.position.y = CAR.connect - (vehicle.wheelSuspensionLength(i) ?? CAR.rest);
   wheel.rotation.y = vehicle.wheelSteering(i) ?? 0;
   wheel.children[0].rotation.x = vehicle.wheelRotation(i) ?? 0;
  });
  // Al frenar se hunde de morro (giro positivo en x) y al acelerar de culo; en las curvas se inclina hacia fuera
  const lean = run.lean, w = sim.current.car.body.angvel();
  spring(lean.pitch, -lean.push * BODY.pitch, delta);
  spring(lean.roll, -w.y * state.speed * BODY.roll, delta);
  body.rotation.set(lean.pitch.value + run.dent.x, 0, lean.roll.value + run.dent.z);
  player.position.set(at.x, at.y, at.z);
  return at;
 }

 useFrame((_, rawDelta) => {
  const machine = sim.current;
  if (!machine || !race.driving || !race.car || race.paused) return;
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
  chase(run, { at, turn: local.turn, linvel: machine.car.body.linvel(), speed, delta, intro: run.stage === "lights" ? 1 - THREE.MathUtils.smootherstep(run.clock + run.left, 0, INTRO_TIME) : 0, reach: machine.reach, boost: run.boost, air: run.air, sand: machine.state.sand, time: run.time + run.left });
  sound(speed, pad, machine.state);
  race.clock = run.stage === "racing" ? run.time + run.left - run.laps.run.start : run.stage === "lights" ? 0 : race.clock;
  Object.assign(race.hud, { speed: Math.abs(speed) * 3.6, grounded: machine.state.grounded, chain: Math.round(run.chain.points), combo: run.chain.combo });
  if (run.wag > 0 && (run.wag -= delta) <= 0) woody.pin = { ...SEAT };
 });

 return (
  <>
   <RivalCars body={car.body} list={rivals} />
   {[...effects.particles.meshes, effects.skids.mesh].map((mesh) => (
    <primitive key={mesh.name} object={mesh} />
   ))}
  </>
 );
}

import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import { attribute, mix, sin, uniform, vec3 } from "three/tsl";
import { APP_CARDS, appCard } from "../../content/cards";
import { signalCard } from "../../content/contact";
import { LAB, MACHINES as TEXT, MACHINE_ORDER, WOODY_LAB } from "../../content/cosmic";
import { TOOLBOX, TOOLBOX_TITLE } from "../../content/tools";
import { Instances } from "../../experience/Instances";
import { useInteractable } from "../../experience/interact";
import { Label } from "../../experience/Label";
import { lambert } from "../../experience/materials";
import { isSpeaking, say } from "../../experience/speech";
import { emit, events, player, rig, ui, voyage, woody } from "../../experience/state";
import { darkness, uniforms } from "../../experience/theme";
import { lab } from "../../game/labQuest";
import { ANTENNA, CORE, MACHINES, MACHINE_KINDS, MACHINE_LAMP, MACHINE_TIP, SLABS, SPAWN, TUBES, footing, ground } from "./layout";
import { beam, flowing, powered, solid } from "./materials";
import { ENERGY, createCore, createCoreLamp, createMachineBase, createPipe, createSlab, createStatusPost } from "./models";
import { Signal } from "./Signal";
import { preloadLabModel, useLabModel } from "./useLabModel";

const SEQUENCE = { lights: 0.9, beam: 1.5, panel: 2.7 };
const FINALE = { wave: [0.4, 2.8], light: [0.8, 3.4], antenna: 2.9, done: 3.8, release: 5.6 };
const WAVE_REACH = 30;
const MACHINE_FOOT = 2.3;
// Cada máquina aclara un poco el planeta; la luz completa queda para el final
const litFor = (count) => (lab.flag("lit") ? 1 : count * 0.12);
const STATUS_TINT = { published: new THREE.Color(0.86, 1.3, 0.22), building: new THREE.Color(1.42, 0.78, 0.1) };
const smooth = (a, b, x) => {
 const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
 return t * t * (3 - 2 * t);
};
const coreLevel = (count) => (count ? 0.22 + (0.78 * (count - 1)) / (MACHINE_ORDER.length - 1) : 0);
const UP = new THREE.Vector3(0, 1, 0);
const placed = (machine, [px, py, pz], base) => [machine.x + px * Math.cos(machine.turn) + pz * Math.sin(machine.turn), base + py, machine.z - px * Math.sin(machine.turn) + pz * Math.cos(machine.turn)];

function Device({ id, material }) {
 const kind = MACHINE_KINDS[id];
 const geometry = useLabModel(kind.model);
 return <mesh name={`aparato de ${id}`} geometry={geometry} material={material} position-y={0.2} scale={kind.size} castShadow receiveShadow />;
}

function createPowers() {
 return Object.fromEntries(MACHINE_ORDER.map((id) => [id, { machine: uniform(lab.isOn(id) ? 1 : 0), beam: uniform(lab.isOn(id) ? 1 : 0), lamp: uniform(lab.isOn(id) ? 1 : 0), grow: lab.isOn(id) ? 1 : 0 }]));
}

export function LabScene() {
 const base = useMemo(() => ({ core: ground(CORE.x, CORE.z), ...Object.fromEntries(MACHINE_ORDER.map((id) => [id, footing(MACHINES[id].x, MACHINES[id].z, MACHINE_FOOT)])) }), []);
 const power = useMemo(() => ({ ...createPowers(), core: uniform(coreLevel(lab.count())), antenna: uniform(MACHINE_ORDER.every((id) => lab.isOn(id)) ? 1 : 0) }), []);
 const models = useMemo(
  () => ({
   base: createMachineBase(MACHINE_TIP),
   post: createStatusPost(),
   bulb: new THREE.IcosahedronGeometry(0.2, 1),
   core: createCore(CORE),
   lamp: createCoreLamp(),
   pipes: Object.fromEntries(MACHINE_ORDER.map((id) => [id, createPipe(TUBES[id], ground)])),
   slab: createSlab(),
   ray: new THREE.CylinderGeometry(1, 1, 1, 6, 1, true).translate(0, 0.5, 0),
  }),
  [],
 );
 const antenna = useLabModel("antena");
 const material = useMemo(() => {
  const ball = lambert({ vertexColors: false });
  const facet = attribute("color", "vec3"), pulse = sin(uniforms.uTime.mul(2.2)).mul(0.5).add(0.5);
  ball.colorNode = facet.mul(mix(vec3(0.2, 0.13, 0.42), vec3(0.72, 0.9, 0.3), power.core.pow(1.5)));
  ball.emissiveNode = vec3(0.62, 1.0, 0.16).mul(facet).mul(power.core).mul(pulse.mul(0.6).add(1.2));
  return {
   machines: Object.fromEntries(MACHINE_ORDER.map((id) => [id, powered(power[id].machine)])),
   pipes: Object.fromEntries(MACHINE_ORDER.map((id) => [id, flowing(power[id].machine)])),
   lamps: Object.fromEntries(MACHINE_ORDER.map((id) => [id, powered(power[id].lamp)])),
   rays: Object.fromEntries(MACHINE_ORDER.map((id) => [id, [beam(power[id].beam, 1), beam(power[id].beam, 0.22)]])),
   status: Object.fromEntries(Object.entries(STATUS_TINT).map(([status, tint]) => [status, new THREE.MeshBasicMaterial({ color: tint, toneMapped: false })])),
   solid: solid(),
   frame: powered(power.core, { gain: 2.2 }),
   ball,
   antenna: powered(power.antenna, { gain: 2.4 }),
  };
 }, [power]);
 useEffect(
  () => () => {
   const { core, pipes, ...rest } = models;
   [core.frame, core.ball, core.ring, ...Object.values(pipes), ...Object.values(rest)].forEach((one) => one.dispose());
   const { machines, pipes: flows, lamps, rays, status, ...others } = material;
   [...Object.values(machines), ...Object.values(flows), ...Object.values(lamps), ...Object.values(rays).flat(), ...Object.values(status), ...Object.values(others)].forEach((one) => one.dispose());
  },
  [models, material],
 );

 const rays = useMemo(
  () =>
   Object.fromEntries(
    MACHINE_ORDER.map((id) => {
     const from = new THREE.Vector3(...placed(MACHINES[id], MACHINE_TIP, base[id])), to = new THREE.Vector3(CORE.x, base.core + CORE.ball, CORE.z);
     const along = to.clone().sub(from);
     return [id, { from, length: along.length() - 1.15, turn: new THREE.Quaternion().setFromUnitVectors(UP, along.clone().normalize()) }];
    }),
   ),
  [base],
 );
 const lamps = useMemo(
  () =>
   MACHINE_ORDER.map((id) => {
    const dx = MACHINES[id].x - CORE.x, dz = MACHINES[id].z - CORE.z, d = Math.hypot(dx, dz);
    return [CORE.x + (dx / d) * (CORE.r - 0.45), base.core + 0.3, CORE.z + (dz / d) * (CORE.r - 0.45)];
   }),
  [base],
 );
 const slabs = useMemo(() => SLABS.map((one) => ({ position: [one.x, ground(one.x, one.z) - 0.02, one.z], rotation: [0, one.x * 3, 0], scale: [one.r, 1, one.r] })), []);

 const lit = useRef(litFor(lab.count()));
 useMemo(() => (darkness.level = 1 - lit.current), []);
 const wave = useRef(null);
 const finale = useRef(null);
 const beams = useRef({});
 const rings = useRef([]);
 const holograms = useRef({});
 const sequence = useRef(null);
 const afterPanel = useRef(null);

 const panel = (id) => emit("open", { ...appCard(id, TEXT[id], [lab.count(), lab.total]), at: { x: MACHINES[id].x, y: base[id] + 2.3, z: MACHINES[id].z, distance: 0.9 } });
 const release = () => {
  sequence.current = null;
  ui.open -= 1;
  rig.focus = null;
  rig.distance = 1;
 };
 const operate = (id) => {
  if (lab.isOn(id)) return panel(id);
  const machine = MACHINES[id];
  sequence.current = { id, t: 0, done: false };
  ui.open += 1;
  rig.focus = { x: machine.x * 0.62 + CORE.x * 0.38, y: base[id] + 2.4, z: machine.z * 0.62 + CORE.z * 0.38 };
  rig.distance = 1.25;
  emit("lab", { type: "starting", id });
  return undefined;
 };
 const endFinale = () => {
  finale.current = null;
  ui.open -= 1;
  rig.focus = null;
  rig.distance = 1;
 };
 useEffect(
  () => () => {
   if (sequence.current) release();
   if (finale.current) endFinale();
  },
  [],
 );

 useInteractable({
  position: { x: CORE.x, z: CORE.z + CORE.r + 0.8 },
  radius: 2.3,
  height: 2.9,
  hint: () => (lab.count() ? LAB.coreSome(lab.count(), lab.total) : LAB.coreOff),
  enabled: () => !ui.open && sequence.current === null,
  action: () => emit("open", { kind: "core", title: LAB.corePanel.title, paragraphs: [...LAB.corePanel.paragraphs, LAB.corePanel.tools], toolbox: TOOLBOX, toolboxTitle: TOOLBOX_TITLE, energy: `Energía en el núcleo · ${lab.count()}/${lab.total}`, at: { x: CORE.x, y: base.core + 2.8, z: CORE.z, distance: 1.15 } }),
 });
 const antennaY = ground(ANTENNA.x, ANTENNA.z);
 useInteractable({
  position: { x: ANTENNA.x, z: ANTENNA.z + 2.2 },
  radius: 2.4,
  height: 3,
  hint: LAB.antennaHint,
  enabled: () => !ui.open && sequence.current === null,
  action: () => {
   emit("lab", { type: "antenna" });
   emit("open", { ...signalCard(), at: { x: ANTENNA.x, y: antennaY + 3, z: ANTENNA.z, distance: 1.1 } });
  },
 });

 useEffect(() => {
  let told = false;
  const startFinale = () => {
   finale.current = { t: 0, from: lit.current, told: false };
   ui.open += 1;
   rig.focus = { x: CORE.x, y: base.core + 1.5, z: CORE.z * 0.6 + ANTENNA.z * 0.4 };
   rig.distance = 2.5;
   emit("lab", { type: "finale" });
  };
  const nextOff = () => {
   let best = null;
   for (const id of MACHINE_ORDER) {
    if (lab.isOn(id)) continue;
    const d = Math.hypot(MACHINES[id].use.x - player.position.x, MACHINES[id].use.z - player.position.z);
    if (!best || d < best.d) best = { id, d };
   }
   return best?.id ?? null;
  };
  const timer = window.setInterval(() => {
   const idle = !player.hidden && rig.intro === 0 && voyage.phase === "idle" && !ui.open && sequence.current === null;
   if (lab.complete() && !lab.flag("lit") && !finale.current && idle) startFinale();
   if (lab.flag("guided") || lab.count() || !woody.tips) return;
   if (player.hidden || rig.intro !== 0 || voyage.phase !== "idle" || ui.open) return;
   if (Math.hypot(player.position.x - SPAWN.x, player.position.z - SPAWN.z) < 1.2) return;
   if (!told) {
    told = true;
    say(WOODY_LAB.arrival, { once: "zona:lab-nave", tip: true });
    return;
   }
   if (isSpeaking()) return;
   lab.setFlag("guided");
   emit("guide", { to: "lab-dosia" });
  }, 300);
  const onClose = () => {
   const id = afterPanel.current;
   afterPanel.current = null;
   if (!id || !woody.tips) return;
   const next = nextOff();
   if (!next) return;
   say(lab.count() === 1 ? WOODY_LAB.afterFirst : WOODY_LAB.next);
   emit("guide", { to: `lab-${next}` });
  };
  events.addEventListener("close", onClose);
  return () => {
   window.clearInterval(timer);
   events.removeEventListener("close", onClose);
  };
 }, [base.core]);

 useFrame(({ clock }, rawDelta) => {
  const delta = Math.min(rawDelta, 0.05), ease = Math.min(1, delta * 4);
  const run = sequence.current;
  if (run) {
   run.t += delta;
   if (!run.done && run.t >= SEQUENCE.beam) {
    run.done = true;
    lab.switchOn(run.id);
    emit("toast", { text: LAB.on(TEXT[run.id].name, lab.count(), lab.total), at: { x: CORE.x, y: base.core + 5.4, z: CORE.z } });
   }
   if (run.t >= SEQUENCE.panel) {
    const id = run.id;
    release();
    afterPanel.current = id;
    panel(id);
   }
  }
  for (const id of MACHINE_ORDER) {
   const one = power[id], on = lab.isOn(id) ? 1 : 0;
   if (run?.id === id) {
    const lit = smooth(0, SEQUENCE.lights, run.t);
    one.machine.value = run.t < SEQUENCE.lights ? lit * (0.72 + 0.28 * Math.sin(run.t * 42)) : 1;
    one.grow = smooth(SEQUENCE.lights, SEQUENCE.beam, run.t);
   } else {
    one.machine.value += (on - one.machine.value) * ease;
    one.grow = on;
   }
   one.beam.value = one.grow > 0.001 ? 1 : 0;
   one.lamp.value += (on - one.lamp.value) * ease;
   beams.current[id]?.forEach((mesh, i) => mesh && mesh.scale.set(i ? 0.24 : 0.07, Math.max(0.001, rays[id].length * one.grow), i ? 0.24 : 0.07));
   const hologram = holograms.current[id];
   if (hologram) {
    hologram.visible = one.machine.value > 0.05;
    hologram.scale.setScalar(0.4 + 0.6 * one.machine.value);
    hologram.position.y = base[id] + 4.9 + Math.sin(clock.elapsedTime * 1.4 + hologram.position.x) * 0.07;
   }
  }
  power.core.value += (coreLevel(lab.count()) - power.core.value) * ease;
  const show = finale.current;
  if (show) {
   show.t += delta;
   const spread = smooth(...FINALE.wave, show.t);
   wave.current.visible = spread > 0 && spread < 1;
   wave.current.scale.setScalar(1 + spread * WAVE_REACH);
   wave.current.material.opacity = 0.5 * (1 - spread);
   lit.current = show.from + (1 - show.from) * smooth(...FINALE.light, show.t);
   if (!show.told && show.t >= FINALE.done) {
    show.told = true;
    lab.setFlag("lit");
    emit("lab", { type: "lit" });
    emit("toast", { text: LAB.lit, at: { x: CORE.x, y: base.core + 5.4, z: CORE.z } });
    say(WOODY_LAB.allOn);
   }
   if (show.t >= FINALE.release) endFinale();
  } else lit.current += (litFor(lab.count()) - lit.current) * ease;
  darkness.level = 1 - lit.current;
  const antennaOn = lab.flag("lit") || (show && show.t >= FINALE.antenna);
  power.antenna.value += ((antennaOn ? 1 : 0) - power.antenna.value) * Math.min(1, delta * 1.2);
  const spin = clock.elapsedTime * (0.08 + power.core.value * 1.6);
  if (rings.current[0]) rings.current[0].rotation.set(0.5, spin, 0.2);
  if (rings.current[1]) rings.current[1].rotation.set(-0.7, -spin * 0.7, 1.1);
  if (import.meta.env.DEV) {
   const first = power.dosia;
   window.__world.lab = { quest: lab, machine: first.machine.value, beam: first.grow, core: power.core.value, lamps: MACHINE_ORDER.map((id) => power[id].lamp.value), all: Object.fromEntries(MACHINE_ORDER.map((id) => [id, { machine: power[id].machine.value, beam: power[id].grow }])), sequence: Boolean(run), ready: MACHINE_ORDER, lit: lit.current, finale: finale.current?.t ?? null };
  }
 });

 return (
  <>
   <group name="núcleo" position={[CORE.x, base.core, CORE.z]}>
    <mesh geometry={models.core.frame} material={material.frame} castShadow receiveShadow />
    <mesh name="esfera del núcleo" geometry={models.core.ball} material={material.ball} castShadow />
    {[0, 1].map((i) => (
     <mesh key={i} ref={(node) => (rings.current[i] = node)} geometry={models.core.ring} material={material.solid} position-y={CORE.ball} scale={i ? 1.12 : 1} />
    ))}
   </group>
   {lamps.map((at, i) => (
    <mesh key={MACHINE_ORDER[i]} name={`testigo de ${MACHINE_ORDER[i]}`} geometry={models.lamp} material={material.lamps[MACHINE_ORDER[i]]} position={at} />
   ))}
   {MACHINE_ORDER.map((id) => {
    const machine = MACHINES[id], status = APP_CARDS[id]?.status;
    return (
     <group key={id} name={`máquina de ${TEXT[id].name}`} position={[machine.x, base[id], machine.z]} rotation-y={machine.turn}>
      <mesh geometry={models.base} material={material.machines[id]} castShadow receiveShadow />
      <Device id={id} material={material.machines[id]} />
      <mesh geometry={models.post} material={material.solid} position={[MACHINE_LAMP[0], 0.15, MACHINE_LAMP[2]]} />
      <mesh name={`luz de estado de ${id}: ${status}`} geometry={models.bulb} material={material.status[status]} position={MACHINE_LAMP} />
     </group>
    );
   })}
   {MACHINE_ORDER.map((id) => (
    <MachineUse key={id} id={id} busy={() => Boolean(ui.open) || sequence.current !== null} onUse={operate} />
   ))}
   {MACHINE_ORDER.map((id) => (
    <group key={id} ref={(node) => (holograms.current[id] = node)} position={[MACHINES[id].x, base[id] + 4.9, MACHINES[id].z]} visible={false}>
     <Label text={TEXT[id].name} color={ENERGY} width={3.2} billboard />
    </group>
   ))}
   {MACHINE_ORDER.map((id) => (
    <mesh key={id} name={`tubo de ${id}`} geometry={models.pipes[id]} material={material.pipes[id]} castShadow />
   ))}
   {MACHINE_ORDER.map((id) => (
    <group key={id} position={rays[id].from} quaternion={rays[id].turn}>
     {[0, 1].map((i) => (
      <mesh key={i} ref={(node) => ((beams.current[id] ??= [])[i] = node)} name={i ? undefined : `rayo de energía de ${id}`} geometry={models.ray} material={material.rays[id][i]} renderOrder={5} frustumCulled={false} />
     ))}
    </group>
   ))}
   <mesh name="antena" geometry={antenna} material={material.antenna} position={[ANTENNA.x, antennaY - 0.05, ANTENNA.z]} rotation-y={-0.35} scale={3.6} castShadow />
   <Signal level={() => power.antenna.value} top={[ANTENNA.x, antennaY + 4.2, ANTENNA.z]} />
   <mesh ref={wave} name="onda de energía" position={[CORE.x, base.core + 0.3, CORE.z]} rotation-x={-Math.PI / 2} visible={false} renderOrder={6} frustumCulled={false}>
    <ringGeometry args={[0.8, 1, 96]} />
    <meshBasicMaterial color={[0.85, 1.25, 0.42]} transparent opacity={0} blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false} fog={false} side={THREE.DoubleSide} />
   </mesh>
   <Instances name="losa" rests={0} geometry={models.slab} material={material.solid} items={slabs} receiveShadow />
  </>
 );
}

function MachineUse({ id, busy, onUse }) {
 useInteractable({
  position: MACHINES[id].use,
  radius: 2.7,
  height: 2.7,
  priority: 1,
  hint: () => (lab.isOn(id) ? LAB.hintOn(TEXT[id].name) : LAB.hintOff(TEXT[id].name)),
  enabled: () => !busy(),
  action: () => onUse(id),
 });
 return null;
}

["escaner", "consola", "consola-doble", "capsula", "antena"].forEach(preloadLabModel);

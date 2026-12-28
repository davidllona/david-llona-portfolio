import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import { attribute, mix, sin, uniform, vec3 } from "three/tsl";
import { APP_CARDS, appCard } from "../../content/cards";
import { signalCard } from "../../content/contact";
import { LAB, MACHINES as TEXT, MACHINE_ORDER, WOODY_LAB, coreText } from "../../content/cosmic";
import { TOOLBOX } from "../../content/tools";
import { useInteractable } from "../../experience/interact";
import { addWarmSource } from "../../experience/lightSources";
import { lambert } from "../../experience/materials";
import { isSpeaking, say } from "../../experience/speech";
import { emit, events, player, rig, ui, voyage, woody } from "../../experience/state";
import { darkness, uniforms } from "../../experience/theme";
import { lab } from "../../game/labQuest";
import { ANTENNA, CORE, MACHINES, MACHINE_KINDS, MACHINE_LAMP, SPAWN, TUBES, ahead, footing, ground } from "./layout";
import { filling, flowing, glassy, night, powered, solid } from "./materials";
import { createBarbell, createCore, createCoreLamp, createDispenser, createMachinePlinth, createMachineSign, createPipe, createRadar, createShowcase, createStatusPost } from "./models";
import { nameplate } from "./canvas";
import { Signal } from "./Signal";
import { preloadLabModel, useLabModel } from "./useLabModel";
import { smoothstep as smooth } from "../../kit/math.js";

const SEQUENCE = { lights: 0.9, fill: 1.9, panel: 3.0 };
// El amanecer dura varios segundos: la onda sale del núcleo y detrás va la luz
const FINALE = { wave: [0.4, 3.2], light: [1.0, 7.5], antenna: 3.0, done: 7.6, release: 9.0 };
const WAVE_REACH = 30;
const litFor = () => (lab.flag("lit") ? 1 : 0);
const STATUS_TINT = { published: new THREE.Color(0.86, 1.3, 0.22), building: new THREE.Color(1.42, 0.62, 0.08) };
const coreLevel = (count) => (count ? 0.22 + (0.78 * (count - 1)) / (MACHINE_ORDER.length - 1) : 0);
const pipeLength = (points) => new THREE.CatmullRomCurve3(points.map(([x, z]) => new THREE.Vector3(x, 0, z))).getLength();

function Dosia({ power }) {
 const model = useMemo(createDispenser, []);
 const material = useMemo(() => ({ body: powered(power.machine), glass: glassy("#bff8ff", { body: 0.03, rim: 0.22 }), liquid: filling(power.machine), corks: solid() }), [power]);
 useEffect(() => () => [...Object.values(model), ...Object.values(material)].forEach((one) => one.dispose()), [model, material]);
 return (
  <group name="dispensador de Dosia" position-y={0.2} scale={1.05}>
   <mesh geometry={model.body} material={material.body} castShadow receiveShadow />
   <mesh name="frascos de Dosia" geometry={model.liquid} material={material.liquid} />
   <mesh geometry={model.corks} material={material.corks} />
   <mesh geometry={model.glass} material={material.glass} renderOrder={4} />
  </group>
 );
}

function Epidos({ power, material }) {
 const anvil = useLabModel("yunque");
 const barbell = useMemo(createBarbell, []);
 const lift = useRef(null);
 useEffect(() => () => barbell.dispose(), [barbell]);
 useFrame(({ clock }) => {
  const t = clock.elapsedTime, on = power.machine.value;
  lift.current.position.y = 3.3 + on * 0.25 + Math.sin(t * 1.6) * 0.12 * on;
  lift.current.rotation.y = 0.4 + t * 0.35 * on;
 });
 return (
  <group name="yunque de Epidos" position-y={0.2}>
   <mesh geometry={anvil} material={material} scale={MACHINE_KINDS.epidos.size} castShadow receiveShadow />
   <mesh ref={lift} name="barra de pesas de Epidos" geometry={barbell} material={material} castShadow />
  </group>
 );
}

function pawMap() {
 const canvas = Object.assign(document.createElement("canvas"), { width: 256, height: 256 });
 const ctx = canvas.getContext("2d");
 ctx.strokeStyle = "rgba(120,255,240,0.45)";
 ctx.lineWidth = 2;
 for (let i = 16; i < 256; i += 30) {
  ctx.beginPath();
  ctx.moveTo(i, 0);
  ctx.lineTo(i, 256);
  ctx.moveTo(0, i);
  ctx.lineTo(256, i);
  ctx.stroke();
 }
 ctx.strokeStyle = "rgba(200,255,120,0.9)";
 ctx.lineWidth = 5;
 ctx.beginPath();
 ctx.moveTo(30, 220);
 ctx.bezierCurveTo(90, 160, 60, 90, 140, 80);
 ctx.bezierCurveTo(200, 70, 190, 30, 230, 30);
 ctx.stroke();
 ctx.fillStyle = "rgba(255,255,255,0.95)";
 const paw = (x, y, size) => {
  ctx.beginPath();
  ctx.ellipse(x, y, size, size * 0.85, 0, 0, Math.PI * 2);
  ctx.fill();
  [[-0.9, -1.1], [-0.3, -1.5], [0.3, -1.5], [0.9, -1.1]].forEach(([dx, dy]) => {
   ctx.beginPath();
   ctx.arc(x + dx * size, y + dy * size, size * 0.38, 0, Math.PI * 2);
   ctx.fill();
  });
 };
 [[60, 170, 9], [120, 110, 8], [200, 60, 9]].forEach(([x, y, size]) => paw(x, y, size));
 const texture = new THREE.CanvasTexture(canvas);
 texture.colorSpace = THREE.SRGBColorSpace;
 return texture;
}

function Chuchometro({ power, material }) {
 const house = useLabModel("caseta");
 const radar = useMemo(createRadar, []);
 const map = useMemo(pawMap, []);
 const dish = useRef(null);
 const holo = useRef(null);
 const glow = useMemo(() => new THREE.MeshBasicMaterial({ map, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, toneMapped: false }), [map]);
 useEffect(
  () => () => {
   [radar, map, glow].forEach((one) => one.dispose());
  },
  [radar, map, glow],
 );
 useFrame(({ clock }, delta) => {
  const on = power.machine.value;
  dish.current.rotation.y += Math.min(delta, 0.05) * (0.2 + on * 1.6);
  holo.current.visible = on > 0.03;
  glow.opacity = on * 0.85;
  holo.current.rotation.z = clock.elapsedTime * 0.15;
  holo.current.position.y = 3.9 + Math.sin(clock.elapsedTime * 1.2) * 0.06;
 });
 const size = MACHINE_KINDS.chuchometro.size;
 return (
  <group name="caseta de Chuchómetro" position-y={0.2}>
   <mesh geometry={house} material={material} scale={size} rotation-y={Math.PI} castShadow receiveShadow />
   <mesh ref={dish} name="radar de Chuchómetro" geometry={radar} material={material} position={[0, size * 0.86 - 0.1, -0.2]} castShadow />
   <mesh ref={holo} name="mapa de huellas" material={glow} position={[0, 3.9, 0.4]} rotation-x={-Math.PI / 2.6} visible={false}>
    <circleGeometry args={[1.15, 32]} />
   </mesh>
  </group>
 );
}

function Nokei({ power }) {
 const model = useMemo(createShowcase, []);
 const material = useMemo(() => ({ frame: powered(power.machine, { gain: 2.2 }), glass: glassy("#d8f8ff", { body: 0.03, rim: 0.2 }) }), [power]);
 useEffect(() => () => [model.frame, model.glass, material.frame, material.glass].forEach((one) => one.dispose()), [model, material]);
 return (
  <group name="vitrina de Nokei" position-y={0.2} scale={1.1}>
   <mesh geometry={model.frame} material={material.frame} castShadow receiveShadow />
   <mesh geometry={model.glass} material={material.glass} renderOrder={4} />
  </group>
 );
}

const DEVICES = { dosia: Dosia, epidos: Epidos, chuchometro: Chuchometro, viajes: Nokei };

function createPowers() {
 return Object.fromEntries(MACHINE_ORDER.map((id) => [id, { machine: uniform(lab.isOn(id) ? 1 : 0), fill: uniform(lab.isOn(id) ? 1 : 0), lamp: uniform(lab.isOn(id) ? 1 : 0) }]));
}

export function LabScene() {
 const base = useMemo(() => ({ core: ground(CORE.x, CORE.z), ...Object.fromEntries(MACHINE_ORDER.map((id) => [id, footing(MACHINES[id].x, MACHINES[id].z, MACHINE_KINDS[id].foot)])) }), []);
 const power = useMemo(() => ({ ...createPowers(), core: uniform(coreLevel(lab.count())), antenna: uniform(lab.flag("lit") ? 1 : 0) }), []);
 const models = useMemo(
  () => ({
   plinth: createMachinePlinth(),
   sign: createMachineSign(),
   post: createStatusPost(),
   bulb: new THREE.IcosahedronGeometry(0.2, 1),
   core: createCore(CORE),
   lamp: createCoreLamp(),
   pipes: Object.fromEntries(MACHINE_ORDER.map((id) => [id, createPipe(TUBES[id], ground)])),
  }),
  [],
 );
 const antenna = useLabModel("antena");
 const material = useMemo(() => {
  const ball = lambert({ vertexColors: false });
  const facet = attribute("color", "vec3"), pulse = sin(uniforms.uTime.mul(2.2)).mul(0.5).add(0.5);
  ball.colorNode = facet.mul(mix(vec3(0.2, 0.13, 0.42), vec3(0.42, 0.66, 0.1), power.core.pow(1.5)));
  // De día brilla menos, para que bajo el sol se vea la bola lima y no un borrón blanco
  ball.emissiveNode = vec3(0.62, 1.0, 0.16).mul(facet).mul(power.core).mul(pulse.mul(0.35).add(0.55)).mul(night.mul(0.6).add(0.4));
  return {
   machines: Object.fromEntries(MACHINE_ORDER.map((id) => [id, powered(power[id].machine)])),
   pipes: Object.fromEntries(MACHINE_ORDER.map((id) => [id, flowing(power[id].machine, power[id].fill, pipeLength(TUBES[id]))])),
   lamps: Object.fromEntries(MACHINE_ORDER.map((id) => [id, powered(power[id].lamp)])),
   status: Object.fromEntries(Object.entries(STATUS_TINT).map(([status, tint]) => [status, new THREE.MeshBasicMaterial({ color: tint, toneMapped: false })])),
   solid: solid(),
   frame: powered(power.core, { gain: 1.3 }),
   ball,
   antenna: powered(power.antenna, { gain: 2.4 }),
  };
 }, [power]);
 useEffect(
  () => () => {
   const { core, pipes, ...rest } = models;
   [core.frame, core.ball, core.ring, ...Object.values(pipes), ...Object.values(rest)].forEach((one) => one.dispose());
   const { machines, pipes: flows, lamps, status, ...others } = material;
   [...Object.values(machines), ...Object.values(flows), ...Object.values(lamps), ...Object.values(status), ...Object.values(others)].forEach((one) => one.dispose());
  },
  [models, material],
 );

 const lamps = useMemo(
  () =>
   MACHINE_ORDER.map((id) => {
    const dx = MACHINES[id].x - CORE.x, dz = MACHINES[id].z - CORE.z, d = Math.hypot(dx, dz);
    return [CORE.x + (dx / d) * (CORE.r - 0.45), base.core + 0.3, CORE.z + (dz / d) * (CORE.r - 0.45)];
   }),
  [base],
 );

 const lit = useRef(litFor());
 useMemo(() => {
  darkness.level = 1 - lit.current;
  night.value = Math.max(darkness.level, uniforms.uNight.value);
 }, []);
 const glow = useRef(null);
 const wave = useRef(null);
 const finale = useRef(null);
 const rings = useRef([]);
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
 useEffect(() => {
  glow.current = addWarmSource({ x: CORE.x, y: base.core + 3.2, z: CORE.z, color: "#c8ff4a", power: 0.35, reach: 13, flicker: 0.02 });
  return () => {
   glow.current();
   if (sequence.current) release();
   if (finale.current) endFinale();
  };
 }, [base.core]);

 useInteractable({
  position: { x: CORE.x, z: CORE.z + CORE.r + 0.8 },
  radius: 2.3,
  height: 2.9,
  hint: () => (lab.complete() ? LAB.lit : lab.count() ? LAB.coreSome(lab.count(), lab.total) : LAB.coreOff),
  enabled: () => !ui.open && sequence.current === null,
  action: () => emit("open", { kind: "core", title: LAB.corePanel.title, paragraphs: [...coreText(lab.count(), lab.total), LAB.corePanel.tools], tags: TOOLBOX.map(({ group }) => group), tagsLabel: LAB.corePanel.tools, energy: `Energía en el núcleo · ${lab.count()}/${lab.total}`, level: lab.count() / lab.total, at: { x: CORE.x, y: base.core + 2.8, z: CORE.z, distance: 1.15 } }),
 });
 const antennaY = ground(ANTENNA.x, ANTENNA.z);
 useInteractable({
  position: { x: ANTENNA.x, z: ANTENNA.z + 2.4 },
  radius: 2.4,
  height: 3,
  hint: LAB.antennaHint,
  enabled: () => !ui.open && sequence.current === null,
  action: () => {
   emit("lab", { type: "antenna" });
   emit("open", { ...signalCard(), at: { x: ANTENNA.x, y: antennaY + 3.6, z: ANTENNA.z, distance: 1.1 } });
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
   if (!run.done && run.t >= SEQUENCE.fill) {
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
    const rising = smooth(0, SEQUENCE.lights, run.t);
    one.machine.value = run.t < SEQUENCE.lights ? rising * (0.72 + 0.28 * Math.sin(run.t * 42)) : 1;
    one.fill.value = smooth(SEQUENCE.lights, SEQUENCE.fill, run.t);
   } else {
    one.machine.value += (on - one.machine.value) * ease;
    one.fill.value = on;
   }
   one.lamp.value += (on - one.lamp.value) * ease;
  }
  power.core.value += (coreLevel(lab.count()) - power.core.value) * ease;
  if (glow.current) glow.current.source.power = 0.35 + power.core.value * 0.9;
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
  } else lit.current += (litFor() - lit.current) * ease;
  darkness.level = 1 - lit.current;
  night.value = Math.max(darkness.level, uniforms.uNight.value);
  const antennaOn = lab.flag("lit") || (show && show.t >= FINALE.antenna);
  power.antenna.value += ((antennaOn ? 1 : 0) - power.antenna.value) * Math.min(1, delta * 1.2);
  const spin = clock.elapsedTime * (0.08 + power.core.value * 1.6);
  if (rings.current[0]) rings.current[0].rotation.set(0.5, spin, 0.2);
  if (rings.current[1]) rings.current[1].rotation.set(-0.7, -spin * 0.7, 1.1);
  if (import.meta.env.DEV) {
   const first = power.dosia;
   window.__world.lab = { quest: lab, machine: first.machine.value, fill: first.fill.value, core: power.core.value, lamps: MACHINE_ORDER.map((id) => power[id].lamp.value), all: Object.fromEntries(MACHINE_ORDER.map((id) => [id, { machine: power[id].machine.value, fill: power[id].fill.value }])), sequence: Boolean(run), ready: MACHINE_ORDER, lit: lit.current, night: night.value, finale: finale.current?.t ?? null };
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
    const machine = MACHINES[id], status = APP_CARDS[id]?.status, Device = DEVICES[id];
    return (
     <group key={id} name={`máquina de ${TEXT[id].name}`} position={[machine.x, base[id], machine.z]} rotation-y={machine.turn}>
      <mesh geometry={models.plinth} material={material.machines[id]} castShadow receiveShadow />
      <Device power={power[id]} material={material.machines[id]} />
      <group rotation-y={machine.sign - machine.turn}>
       <NamePlate name={TEXT[id].name} geometry={models.sign} material={material.machines[id]} />
      </group>
      <mesh geometry={models.post} material={material.solid} position={[MACHINE_LAMP[0], 0.15, MACHINE_LAMP[2]]} />
      <mesh name={`luz de estado de ${id}: ${status}`} geometry={models.bulb} material={material.status[status]} position={MACHINE_LAMP} />
     </group>
    );
   })}
   {MACHINE_ORDER.map((id) => (
    <MachineUse key={id} id={id} busy={() => Boolean(ui.open) || sequence.current !== null} onUse={operate} />
   ))}
   {MACHINE_ORDER.map((id) => (
    <mesh key={id} name={`tubo de ${id}`} geometry={models.pipes[id]} material={material.pipes[id]} castShadow />
   ))}
   <mesh name="antena" geometry={antenna} material={material.antenna} position={[ANTENNA.x, antennaY - 0.05, ANTENNA.z]} rotation-y={-0.35} scale={5.4} castShadow />
   <Signal level={() => power.antenna.value} top={[ANTENNA.x, antennaY + 6.2, ANTENNA.z]} />
   <mesh ref={wave} name="onda de energía" position={[CORE.x, base.core + 0.3, CORE.z]} rotation-x={-Math.PI / 2} visible={false} renderOrder={6} frustumCulled={false}>
    <ringGeometry args={[0.8, 1, 96]} />
    <meshBasicMaterial color={[0.85, 1.25, 0.42]} transparent opacity={0} blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false} fog={false} side={THREE.DoubleSide} />
   </mesh>
  </>
 );
}

// La placa mira a la plaza y se levanta un poco hacia la cámara; el texto va pintado en una cara opaca justo delante
const PLATE = { y: 0.62, z: 2.2, tilt: -0.16, width: 2.3, ratio: 3.6 };
function NamePlate({ name, geometry, material }) {
 const plate = useMemo(() => nameplate(name, { ratio: PLATE.ratio }), [name]);
 const face = useMemo(() => new THREE.MeshBasicMaterial({ map: plate.texture, toneMapped: false }), [plate]);
 useEffect(() => () => [plate.texture, face].forEach((one) => one.dispose()), [plate, face]);
 return (
  <group name={`rótulo de ${name}`} position={[0, PLATE.y, PLATE.z]} rotation-x={PLATE.tilt}>
   <mesh geometry={geometry} material={material} position-z={-0.08} castShadow />
   <mesh name={`nombre de ${name}`} material={face} position-z={0.005}>
    <planeGeometry args={[PLATE.width, PLATE.width / PLATE.ratio]} />
   </mesh>
  </group>
 );
}

// La máquina responde en todo su anillo: el punto de uso es el del borde que queda más cerca de quien llega.
// El aviso se cuelga delante del rótulo o del lado del núcleo, lo que pille más a mano
const RING = { edge: 2.6, reach: 1.6 };
function MachineUse({ id, busy, onUse }) {
 const machine = MACHINES[id];
 const spots = useMemo(() => [machine.use, ahead(machine, machine.sign, 3.1)], [machine]);
 const edge = useMemo(() => ({ x: 0, z: 0 }), []);
 const nearest = () => {
  const dx = player.position.x - machine.x, dz = player.position.z - machine.z, d = Math.hypot(dx, dz) || 1;
  edge.x = machine.x + (dx / d) * Math.min(d, RING.edge);
  edge.z = machine.z + (dz / d) * Math.min(d, RING.edge);
  return edge;
 };
 const hung = () => (Math.hypot(player.position.x - spots[0].x, player.position.z - spots[0].z) <= Math.hypot(player.position.x - spots[1].x, player.position.z - spots[1].z) ? spots[0] : spots[1]);
 useInteractable({
  position: nearest,
  sign: hung,
  radius: RING.reach,
  height: 2.7,
  priority: 1,
  hint: () => (lab.isOn(id) ? LAB.hintOn(TEXT[id].name) : LAB.hintOff(TEXT[id].name)),
  enabled: () => !busy(),
  action: () => onUse(id),
 });
 return null;
}

["yunque", "caseta", "antena"].forEach(preloadLabModel);

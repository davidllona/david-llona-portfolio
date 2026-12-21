import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { VISITOR as TEXT } from "../../content/cosmic";
import { useInteractable } from "../../experience/interact";
import { hush, isSpeaking, say, skipSpeech } from "../../experience/speech";
import { emit, events, player, rig, ui, ui3d, voyage } from "../../experience/state";
import { VISITOR, ground, visitorCollider } from "./layout";
import { isHalloween } from "../../game/season";
import { useAlien, wardrobe } from "./alien";

const SIZE = 0.72;
const WELCOME = isHalloween ? [TEXT.halloween, ...TEXT.welcome.slice(1)] : TEXT.welcome;
const HOVER = 0.3;
// Con el casco de Halloween, el bocadillo tiene que salir más arriba
const HEAD = isHalloween ? 3 : 2.2;
const SEEN_KEY = "alien-bienvenida";
const WALK = { speed: 2.8, stop: 2.4, settle: 1.6 };
const WAVE = { time: 1.6, near: 5, again: 25 };
// Si te alejas mientras habla, lo deja y vuelve a su sitio
const LEAVE = 9;
const LOOK_RANGE = 9;

function seen() {
 try {
  return window.localStorage.getItem(SEEN_KEY) === "1";
 } catch {
  return false;
 }
}

function remember() {
 try {
  window.localStorage.setItem(SEEN_KEY, "1");
 } catch {
 }
}

const free = () => !player.hidden && !player.frozen && rig.intro < 0.05 && voyage.phase === "idle" && !ui.open;
const chunksOf = (text) => Math.max(2, Math.round(text.length / 16));

export function Visitor() {
 const { Wears } = wardrobe;
 const parts = useAlien(SIZE);
 const root = useRef(null);
 const spot = useMemo(() => ({ x: VISITOR.x, z: VISITOR.z }), []);
 const head = useMemo(() => ({ x: VISITOR.x, y: ground(VISITOR.x, VISITOR.z) + HEAD, z: VISITOR.z }), []);
 const at = useMemo(() => () => head, [head]);
 const act = useRef({ phase: seen() ? "home" : "waiting", t: 0, wave: 0, waved: -WAVE.again });

 const talk = () => {
  remember();
  Object.assign(act.current, { phase: "talking", t: 0, wave: WAVE.time });
  say(WELCOME, { at, hold: true, now: true });
 };
 const talking = () => act.current.phase === "talking";
 const use = useInteractable({
  position: spot,
  radius: 3.2,
  height: HEAD + 0.4,
  priority: 2,
  hint: () => (talking() ? TEXT.next : TEXT.hint),
  enabled: () => !player.hidden && ["home", "talking"].includes(act.current.phase),
  action: () => (talking() ? skipSpeech() : talk()),
 });

 useEffect(() => {
  const state = act.current;
  // Cada frase suya suena en su idioma; cuando el bocadillo deja de ser suyo, se vuelve a la plaza
  const onSpeech = () => {
   if (state.phase !== "talking") return;
   const line = ui3d.speech;
   if (line?.at === at) emit("alien-habla", { x: spot.x, z: spot.z, count: chunksOf(line.text) });
   else Object.assign(state, { phase: "going", t: 0 });
  };
  events.addEventListener("speech", onSpeech);
  if (import.meta.env.DEV) window.__world.visitor = state;
  return () => {
   events.removeEventListener("speech", onSpeech);
   Object.assign(visitorCollider, { x: VISITOR.x, z: VISITOR.z });
  };
 }, [at, spot]);

 useFrame(({ clock }, rawDelta) => {
  const dt = Math.min(rawDelta, 0.05);
  const time = clock.elapsedTime;
  const state = act.current;
  state.t += dt;
  const { position } = player;
  const toPlayer = Math.hypot(position.x - spot.x, position.z - spot.z);

  if (state.phase === "waiting" && free() && !isSpeaking()) {
   if (state.t > WALK.settle) Object.assign(state, { phase: "coming", t: 0 });
  } else if (state.phase === "waiting") state.t = 0;
  else if (state.phase === "coming" && step(spot, position, dt, WALK.stop)) {
   Object.assign(state, { phase: "greeting", t: 0, wave: WAVE.time });
   emit("alien-habla", { x: spot.x, z: spot.z, count: 2 });
  } else if (state.phase === "greeting" && state.t > WAVE.time * 0.8) talk();
  else if (state.phase === "talking" && toPlayer > LEAVE) {
   Object.assign(state, { phase: "going", t: 0 });
   if (ui3d.speech?.at === at) hush();
  } else if (state.phase === "going" && step(spot, VISITOR, dt, 0.05)) Object.assign(state, { phase: "home", t: 0 });
  else if (state.phase === "home" && toPlayer < WAVE.near && time - state.waved > WAVE.again && free()) {
   state.waved = time;
   state.wave = WAVE.time;
   emit("alien-habla", { x: spot.x, z: spot.z, count: 2 });
  }

  const group = root.current;
  const base = ground(spot.x, spot.z) + HOVER;
  group.position.set(spot.x, base + Math.sin(time * 1.7) * 0.08, spot.z);
  Object.assign(head, { x: spot.x, y: base + HEAD, z: spot.z });
  Object.assign(visitorCollider, spot);
  const near = toPlayer < LOOK_RANGE || state.phase !== "home";
  const target = state.phase === "going" ? Math.atan2(VISITOR.x - spot.x, VISITOR.z - spot.z) : Math.atan2(position.x - spot.x, position.z - spot.z);
  const facing = near ? target : Math.sin(time * 0.3) * 0.6;
  const turn = Math.atan2(Math.sin(facing - group.rotation.y), Math.cos(facing - group.rotation.y));
  group.rotation.y += turn * Math.min(1, dt * 4);

  state.wave = Math.max(0, state.wave - dt);
  const raised = Math.min(1, state.wave * 3, (WAVE.time - state.wave) * 4);
  parts.arm.rotation.z = raised * (1.1 + Math.sin(time * 9) * 0.35);
  parts.body.rotation.z = Math.sin(time * 1.3) * (state.phase === "talking" ? 0.08 : 0.05);
  parts.decor.rotation.y += dt * (state.phase === "home" ? 0.5 : 1.6);
  parts.decor.children.forEach((one, i) => one.rotateY(dt * (1 + i * 0.3)));
 });

 return (
  <group name="alien">
   <group ref={root} position={[VISITOR.x, ground(VISITOR.x, VISITOR.z) + HOVER, VISITOR.z]} {...use}>
    <group scale={SIZE} position-y={-parts.feet * SIZE}>
     <primitive object={parts.body}>
      {Wears && <Wears />}
     </primitive>
     <primitive object={parts.decor} />
    </group>
   </group>
  </group>
 );
}

// Avanza hacia «to» hasta quedarse a «stop» metros; devuelve true al llegar
function step(spot, to, dt, stop) {
 const dx = to.x - spot.x, dz = to.z - spot.z, distance = Math.hypot(dx, dz);
 if (distance <= stop + 0.01) return true;
 const move = Math.min(distance - stop, WALK.speed * dt);
 spot.x += (dx / distance) * move;
 spot.z += (dz / distance) * move;
 return false;
}

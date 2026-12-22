import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import { float, mix, positionGeometry, smoothstep, uniform, vec2, vec3 } from "three/tsl";
import { unlit } from "../../../experience/materials";
import { player } from "../../../experience/state";
import { boo } from "../../halloween/scare";
import { createGhost, createGhostMaterial } from "../../halloween/ghost";
import { haunt } from "../../halloween/sounds";

const REACH = 11, WIDE = 1.85, AJAR = 0.12;
const TIME = { open: 1.9, peek: 0.7, stay: 3.6, slam: 0.3, wait: [6, 15] };
// El crujido grabado es corto: más lento dura lo que tarda la hoja en abrirse y suena más grave
const CREAK = 0.55;
const PEEK = { size: 1.02, back: -1.1, front: 0.42, scare: 2.6 };

const smooth = (k) => k * k * (3 - 2 * k);
const between = ([least, most]) => least + Math.random() * (most - least);

function createHole({ w, h, peak }) {
 const shape = new THREE.Shape();
 shape.moveTo(-w / 2, 0);
 shape.lineTo(w / 2, 0);
 shape.lineTo(w / 2, h);
 if (peak) shape.quadraticCurveTo(w / 2 - 0.04, h + peak * 0.7, 0.07, h + peak).quadraticCurveTo(-w / 2 + 0.06, h + peak * 0.6, -w / 2, h);
 else shape.lineTo(-w / 2, h);
 return new THREE.ShapeGeometry(shape, 4);
}

// Dentro no hay nada más que oscuridad y una luz verdosa al fondo
function createHoleMaterial({ h }) {
 const material = unlit({ toneMapped: false }), at = positionGeometry;
 const glow = smoothstep(1, 0, vec2(at.x.mul(1.5), at.y.sub(h * 0.42)).length().div(h * 0.62));
 material.colorNode = mix(vec3(0.012, 0.01, 0.03), vec3(0.16, 0.62, 0.36), glow.mul(glow).mul(float(0.75)));
 return material;
}

// La puerta se abre con un crujido al pasar cerca, se asoma un fantasma y se cierra de golpe
export function HauntedDoor({ name, leaf, door, size }) {
 const root = useRef(null), ghost = useRef(null), hole = useRef(null);
 const model = useMemo(() => {
  const fade = uniform(0);
  return { fade, ghost: createGhost(), sheet: createGhostMaterial({ fade }), hole: createHole(door.hole), dark: createHoleMaterial(door.hole) };
 }, [door]);
 useEffect(() => () => [model.ghost, model.sheet, model.hole, model.dark].forEach((one) => one.dispose()), [model]);
 const state = useRef({ phase: "shut", t: 0, wait: between([1, 4]) });
 const at = useMemo(() => new THREE.Vector3(), []);
 const go = (phase) => Object.assign(state.current, { phase, t: 0 });

 useFrame(({ clock }, rawDelta) => {
  const one = state.current, dt = Math.min(rawDelta, 0.05);
  root.current.getWorldPosition(at);
  const near = player.hidden ? Infinity : Math.hypot(player.position.x - at.x, player.position.z - at.z);
  one.t += dt;
  let open = 0, out = 0;
  if (one.phase === "shut") {
   if (one.t > one.wait && near < REACH) {
    go("open");
    haunt("puerta", at, { gain: 0.5, rate: CREAK });
   }
  } else if (one.phase === "open") {
   const k = Math.min(1, one.t / TIME.open);
   // A tirones, como una bisagra oxidada
   open = smooth(k) + Math.sin(k * Math.PI * 5) * 0.035 * (1 - k);
   if (k === 1) go("peek");
  } else if (one.phase === "peek") {
   open = 1;
   out = smooth(Math.min(1, one.t / TIME.peek)) * smooth(Math.min(1, Math.max(0, TIME.stay - one.t) / TIME.peek));
   if (near < PEEK.scare && out > 0.5) boo(clock.elapsedTime, { x: at.x, y: at.y + 1.7, z: at.z });
   if (one.t > TIME.stay) go("slam");
  } else {
   const k = Math.min(1, one.t / TIME.slam);
   open = 1 - k * k;
   if (k === 1) {
    go("shut");
    one.wait = between(TIME.wait);
    haunt("portazo", at, { gain: 0.45 });
   }
  }
  const rest = one.phase === "shut" ? AJAR * 0.5 * Math.max(0, Math.sin(clock.elapsedTime * 0.9)) ** 6 : 0;
  leaf.current.rotation.y = -(open * WIDE + rest);
  ghost.current.visible = out > 0.01;
  ghost.current.position.set(Math.sin(clock.elapsedTime * 1.7) * 0.05, 0.12 / size, door.hinge[2] + PEEK.back + (PEEK.front - PEEK.back) * out);
  ghost.current.rotation.set(0.1, Math.sin(clock.elapsedTime * 1.3) * 0.25, Math.sin(clock.elapsedTime * 2.1) * 0.07);
  model.fade.value = Math.min(1, out * 1.6);
  if (hole.current) hole.current.visible = open + rest > 0.01;
  if (import.meta.env.DEV) (window.__world.doors ??= {})[name] = one;
 });
 return (
  <group ref={root}>
   {!door.glazed && <mesh ref={hole} name="hueco de la puerta" geometry={model.hole} material={model.dark} position-z={door.hinge[2] + 0.006} visible={false} />}
   <mesh ref={ghost} name="fantasma de la puerta" geometry={model.ghost} material={model.sheet} scale={PEEK.size / size} visible={false} renderOrder={5} />
  </group>
 );
}

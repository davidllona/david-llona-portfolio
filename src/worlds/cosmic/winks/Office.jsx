import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import { hash, mix, positionLocal, step, vec3 } from "three/tsl";
import { OFFICE_TEXT } from "../../../content/guinos";
import { isUnlocked } from "../../../achievements/store";
import { withSeeThrough } from "../../../experience/environment/seeThrough";
import { useInteractable } from "../../../experience/interact";
import { addWarmSource } from "../../../experience/lightSources";
import { lambert } from "../../../experience/materials";
import { emit, events, player } from "../../../experience/state";
import { useAlien } from "../alien";
import { GRAVITY, OFFICE, OFFICE_PROPS, ahead, ground } from "../layout";
import { growing } from "../materials";
import { OFFICE_ROOM, createOfficeFurniture, createOfficeTrim, createOfficeWalls, createOrange } from "./models";

const base = ground(OFFICE.x, OFFICE.z);
const local = (front, side, y = 0) => ({ ...ahead(OFFICE, OFFICE.turn, front, side), y: base + y });
const ORANGES = 5;
const ROLL = { radius: 0.065, push: 1.5, hop: 1.1, bounce: 0.35, friction: 0.55, reset: 7 };
const deal = { pending: false };

// Las naranjas viven en el plano del despacho: x a lo ancho, z de fondo; la mesa es un escalón
function settle(orange, dt) {
 const { at, speed } = orange, top = OFFICE_ROOM.desk + ROLL.radius;
 const onDesk = Math.abs(at.x) < 0.9 && Math.abs(at.z - OFFICE_ROOM.at) < 0.42;
 const floor = onDesk && at.y > top - 0.1 ? top : ROLL.radius;
 speed.y -= 9.8 * GRAVITY * dt;
 at.addScaledVector(speed, dt);
 let hit = 0;
 if (at.y < floor) {
  hit = -speed.y;
  at.y = floor;
  speed.y = Math.abs(speed.y) > 0.6 ? -speed.y * ROLL.bounce : 0;
  speed.x *= 1 - ROLL.friction * dt * 4;
  speed.z *= 1 - ROLL.friction * dt * 4;
 }
 for (const [axis, limit] of [["x", OFFICE.width / 2 - 0.2], ["z", OFFICE.depth / 2 - 0.2]]) {
  if (Math.abs(at[axis]) < limit) continue;
  at[axis] = Math.sign(at[axis]) * limit;
  hit = Math.max(hit, Math.abs(speed[axis]));
  speed[axis] *= -ROLL.bounce;
 }
 orange.spin += Math.hypot(speed.x, speed.z) * dt / ROLL.radius;
 return hit;
}

// Ladrillo oscuro: hiladas de 21 cm, cada una corrida media pieza, y cada ladrillo con su tono
function createBricks() {
 const material = withSeeThrough(lambert(), { whole: true });
 const p = positionLocal, course = p.y.div(0.21);
 const along = p.x.add(p.z).div(0.46).add(course.floor().mod(2).mul(0.5));
 const tone = hash(along.floor().add(course.floor().mul(57)));
 const mortar = step(0.88, course.fract()).max(step(0.93, along.fract()));
 material.colorNode = mix(mix(vec3(0.3, 0.09, 0.07), vec3(0.48, 0.16, 0.11), tone), vec3(0.1, 0.075, 0.08), mortar);
 return material;
}

function Oranges({ group }) {
 const geometry = useMemo(createOrange, []);
 const material = useMemo(() => withSeeThrough(lambert()), []);
 const mesh = useRef(null);
 const helper = useMemo(() => new THREE.Object3D(), []);
 const rest = useMemo(() => Array.from({ length: ORANGES }, (_, i) => new THREE.Vector3(OFFICE_ROOM.bowl + Math.cos(i * 1.3) * 0.09, OFFICE_ROOM.desk + 0.1 + (i > 2 ? 0.07 : 0), OFFICE_ROOM.at + Math.sin(i * 1.3) * 0.09)), []);
 const state = useRef({ rolling: false, still: 0, oranges: rest.map((at) => ({ at: at.clone(), speed: new THREE.Vector3(), spin: 0 })) });
 useEffect(() => () => [geometry, material].forEach((one) => one.dispose()), [geometry, material]);
 useInteractable({
  position: local(OFFICE_ROOM.at + 0.75, OFFICE_ROOM.bowl + 0.35),
  radius: 1.1,
  height: 1.5,
  hint: OFFICE_TEXT.bowl,
  enabled: () => !state.current.rolling,
  action: () => {
   const s = state.current;
   s.rolling = true;
   s.oranges.forEach((one, i) => {
    const angle = Math.PI * 0.75 + i * 0.5 + Math.random() * 0.4;
    one.speed.set(Math.cos(angle) * ROLL.push * (0.6 + Math.random() * 0.6), ROLL.hop * (0.6 + Math.random() * 0.5), Math.sin(angle) * ROLL.push * 0.5 + 0.6);
   });
  },
 });
 useFrame((_, rawDelta) => {
  const dt = Math.min(rawDelta, 0.05), s = state.current;
  if (s.rolling) {
   let loud = 0;
   for (const one of s.oranges) loud = Math.max(loud, settle(one, dt));
   if (loud > 0.9) {
    const at = group.current.localToWorld(helper.position.copy(s.oranges[0].at));
    emit("sound", { id: "naranja", x: at.x, z: at.z, strength: Math.min(1, loud / 3) });
   }
   const away = Math.hypot(player.position.x - OFFICE.x, player.position.z - OFFICE.z) > ROLL.reset;
   if (away) {
    s.oranges.forEach((one, i) => one.at.copy(rest[i]));
    s.rolling = false;
   }
  }
  s.oranges.forEach((one, i) => {
   helper.position.copy(one.at);
   helper.rotation.set(one.spin, i, 0);
   helper.updateMatrix();
   mesh.current.setMatrixAt(i, helper.matrix);
  });
  mesh.current.instanceMatrix.needsUpdate = true;
 });
 return <instancedMesh ref={mesh} name="naranjas" args={[geometry, material, ORANGES]} castShadow frustumCulled={false} />;
}

function offer() {
 const done = isUnlocked("un-trato-justo");
 emit("open", {
  kind: "trato",
  eyebrow: OFFICE_TEXT.eyebrow,
  title: OFFICE_TEXT.title,
  paragraphs: done ? OFFICE_TEXT.done : OFFICE_TEXT.offer,
  deal: done
   ? null
   : {
      label: OFFICE_TEXT.deal,
      run: () => {
       deal.pending = true;
       emit("arcade", { type: "open", id: "huesos" });
      },
     },
  at: { ...OFFICE_PROPS.boss, y: base + 1.4, distance: 0.7 },
 });
}

function Boss() {
 const alien = useAlien(0.72);
 useInteractable({ position: { ...OFFICE_PROPS.guest, y: base }, radius: 1.3, height: 2, hint: OFFICE_TEXT.talk, action: offer });
 return (
  <group position={[0, 0, -1.3]}>
   <group scale={alien.size} position-y={0.12 - alien.feet * alien.size}>
    <primitive object={alien.body} />
    <primitive object={alien.decor} />
   </group>
  </group>
 );
}

// El despacho detrás de los recreativos: ladrillo oscuro por fuera; dentro, en penumbra, una lámpara sobre la mesa, un gato dormido y fruta
export function Office() {
 const group = useRef(null);
 const walls = useMemo(() => createOfficeWalls(OFFICE), []);
 const trim = useMemo(() => createOfficeTrim(OFFICE), []);
 const furniture = useMemo(() => createOfficeFurniture(OFFICE), []);
 const material = useMemo(() => ({ walls: createBricks(), trim: withSeeThrough(growing({ gain: 1.6 }), { whole: true }), furniture: growing({ gain: 2.2, cut: true }) }), []);
 useEffect(() => {
  const lamp = addWarmSource({ ...local(OFFICE_ROOM.at, 0, 1.7), color: "#ffb15a", power: 1.3, reach: 4.2, flicker: 0.03 });
  // La luz de la lámpara sale por las dos ventanas y se ve desde fuera
  const spill = [-1, 1].map((side) => addWarmSource({ ...local(OFFICE_ROOM.window.at, side * (OFFICE.width / 2 + 0.9), 1.1), color: "#ffb15a", power: 0.5, reach: 3.6, flicker: 0.03 }));
  const onBones = (event) => {
   if (event.detail?.type !== "end" || event.detail.id !== "huesos" || !deal.pending) return;
   deal.pending = false;
   emit("secret", { id: "un-trato-justo" });
   emit("toast", { text: OFFICE_TEXT.paid, at: { ...OFFICE_PROPS.guest, y: base + 2.2 } });
  };
  events.addEventListener("arcade", onBones);
  return () => {
   lamp();
   spill.forEach((stop) => stop());
   events.removeEventListener("arcade", onBones);
   [walls, trim, furniture, ...Object.values(material)].forEach((one) => one.dispose());
  };
 }, [walls, trim, furniture, material]);
 return (
  <group ref={group} name="despacho" position={[OFFICE.x, base, OFFICE.z]} rotation-y={OFFICE.turn}>
   <mesh name="paredes del despacho" geometry={walls} material={material.walls} castShadow receiveShadow />
   <mesh name="tejado, puerta y ventanas del despacho" geometry={trim} material={material.trim} castShadow receiveShadow />
   <mesh geometry={furniture} material={material.furniture} castShadow receiveShadow />
   <Boss />
   <Oranges group={group} />
  </group>
 );
}

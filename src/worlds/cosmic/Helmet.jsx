import { useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import { uniform } from "three/tsl";
import { keepFlat } from "../../experience/environment/bend";
import { isUnlocked } from "../../achievements/store";
import { events, player, woody } from "../../experience/state";
import { season } from "../../game/season";
import { glassy, powered } from "./materials";
import { createBowTie, createHelmet } from "./models";
import { createBone } from "./winks/models";

const at = new THREE.Vector3();
export function Helmet({ head }) {
 const group = useRef(null);
 const models = useMemo(() => ({ ...createHelmet(), bow: season?.id === "estreno" ? createBowTie() : null, bone: createBone() }), []);
 const [bone, setBone] = useState(() => isUnlocked("un-trato-justo"));
 useEffect(() => {
  const onAchievement = (event) => event.detail?.id === "un-trato-justo" && setBone(true);
  events.addEventListener("achievement", onAchievement);
  return () => events.removeEventListener("achievement", onAchievement);
 }, []);
 const material = useMemo(() => ({ collar: powered(uniform(1)), bubble: glassy("#c8fbff", { body: 0.13, rim: 0.75 }) }), []);
 useEffect(() => {
  keepFlat(group.current);
  return () => {
   models.collar.dispose();
   models.bubble.dispose();
   models.bow?.dispose();
   models.bone.dispose();
   material.collar.dispose();
   material.bubble.dispose();
  };
 }, [models, material]);
 useFrame(() => {
  if (!head) return;
  head.getWorldPosition(at);
  group.current.position.set(at.x - Math.sin(woody.facing) * 0.1, at.y + 0.06, at.z - Math.cos(woody.facing) * 0.1);
  group.current.rotation.y = woody.facing;
  group.current.visible = !player.hidden;
  if (import.meta.env.DEV) window.__world.helmet = group.current;
 });
 return (
  <group ref={group} name="escafandra de Woody">
   <mesh geometry={models.collar} material={material.collar} position-y={-0.27} />
   <mesh geometry={models.bubble} material={material.bubble} renderOrder={4} />
   {bone && <mesh name="hueso del trato" geometry={models.bone} material={material.collar} position={[0, -0.12, 0.2]} />}
   {models.bow && <mesh name="pajarita de Woody" geometry={models.bow} material={material.collar} position={[0, -0.34, -0.26]} />}
  </group>
 );
}

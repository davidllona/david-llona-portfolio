import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import { DONUT_TEXT } from "../../../content/guinos";
import { isUnlocked } from "../../../achievements/store";
import { celestial } from "../../../experience/intro/skyModels";
import { say } from "../../../experience/speech";
import { emit, player, rig } from "../../../experience/state";
import { createDonut } from "./models";

// Alta y pequeña, a la derecha y por encima del planeta de los anillos: se ve desde el sofá y desde el mirador de la antena
const TOWARDS = new THREE.Vector3(0.14, 0.33, -0.92).normalize();
// Con la pantalla en vertical ese sitio se sale por arriba: más baja y centrada, entre los botones y la antena
const TOWARDS_TALL = new THREE.Vector3(0.05, 0.145, -0.92).normalize();
const FAR = 2400;
const SIZE = 72;
// Cuánto tiene que quedarse en pantalla, y cerca del centro, para que cuente como mirarlo
const STARE = { seconds: 3, x: 0.7, y: 0.9 };
const seen = new THREE.Vector3();

export function Donut() {
 const geometry = useMemo(createDonut, []);
 const material = useMemo(() => {
  const made = celestial([0.5, 0.6, 0.45], { ambient: 0.62, strength: 0.6 });
  made.userData.flat = true;
  made.depthWrite = false;
  return made;
 }, []);
 const mesh = useRef(null);
 const stare = useRef({ time: 0, done: isUnlocked("mmm-donut") });
 useEffect(() => () => [geometry, material].forEach((one) => one.dispose()), [geometry, material]);
 useFrame(({ camera, clock }, rawDelta) => {
  const visible = Math.min(1, Math.max(0, (0.85 - rig.space) / 0.3));
  mesh.current.visible = visible > 0.01;
  material.opacity = visible;
  mesh.current.position.copy(camera.position).addScaledVector(camera.aspect < 1 ? TOWARDS_TALL : TOWARDS, FAR);
  mesh.current.rotation.set(0.95, clock.elapsedTime * 0.05, 0.2);
  const s = stare.current;
  if (s.done || player.hidden || !mesh.current.visible) return;
  seen.copy(mesh.current.position).project(camera);
  const inView = seen.z < 1 && Math.abs(seen.x) < STARE.x && Math.abs(seen.y) < STARE.y;
  s.time = inView ? s.time + Math.min(rawDelta, 0.05) : Math.max(0, s.time - rawDelta);
  if (s.time < STARE.seconds) return;
  s.done = true;
  emit("woody-react", { clip: "Woody_HeadTiltLeft" });
  say(DONUT_TEXT.yum, { now: true });
  emit("secret", { id: "mmm-donut" });
 });
 return <mesh ref={mesh} name="luna donut" geometry={geometry} material={material} scale={SIZE} renderOrder={-8} frustumCulled={false} />;
}

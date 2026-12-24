import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { useFrame, useThree } from "@react-three/fiber";
import { uniform, vec3 } from "three/tsl";
import { clickable } from "../../experience/interact";
import { celestial, createMoon } from "../../experience/intro/skyModels";
import { isUnlocked } from "../../achievements/store";
import { fitText } from "../../experience/fitText";
import { createGlowTexture } from "../../experience/textures";
import { readSaved, writeSaved } from "../../game/saved";
import { season } from "../../game/season";
import { unlit } from "../../experience/materials";
import { ORBIT_VIEW, rig, voyage } from "../../experience/state";
import { fontReady } from "../../ui/fonts";
import { WORLD_NAMES } from "../index";
import { randomFrom } from "../../kit/geometry";
import { SPOTS } from "./worldModels";
import { travelTo } from "../travel";
import { smoothstep as smooth } from "../../kit/math.js";

const FLAT = { flat: true };
// Fotos de cada mundo desde su órbita (tools/assets/planetas.mjs); el disco recoge también el halo, un 6 % más ancho que el planeta
const PHOTO = { size: 2.12, url: (id) => `/images/planetas/${id === "living" && season?.worlds.includes("living") ? "living-nieve" : id}.webp` };

const VIEW = (() => {
 const camera = new THREE.Vector3(...ORBIT_VIEW.camera);
 const forward = new THREE.Vector3(...ORBIT_VIEW.focus).sub(camera).normalize();
 const side = new THREE.Vector3().crossVectors(forward, new THREE.Vector3(0, 1, 0)).normalize();
 return { camera, forward, side, above: new THREE.Vector3().crossVectors(side, forward) };
})();
function placeInView({ right, up, far }) {
 const { camera, forward, side, above } = VIEW;
 return camera.clone().addScaledVector(forward.clone().addScaledVector(side, Math.tan((right * Math.PI) / 180)).addScaledVector(above, Math.tan((up * Math.PI) / 180)).normalize(), far);
}
// La zona que responde al clic o al dedo es bastante más ancha que la foto y baja hasta cubrir el nombre.
// «waits»: un clic dado mientras la nave aún se coloca en órbita no se pierde, sale en cuanto se puede
const TOUCH = { width: 1.9, height: 2.1, drop: -0.3, waits: 4 };
const LOW_SCREEN = 520;
const LIGHT = [-0.42, 0.78, 0.46];
const SHINE = { key: "brillo-planetas", lasts: 2.6, size: 3.4 };
const corner = new THREE.Vector3();
function fitsOnScreen(mesh, camera) {
 const { width, height } = mesh.geometry.parameters;
 for (const [x, y] of [[-0.5, -0.5], [0.5, -0.5], [-0.5, 0.5], [0.5, 0.5]]) {
  corner.set(x * width, y * height, 0);
  mesh.localToWorld(corner).project(camera);
  if (corner.z > 1 || Math.abs(corner.x) > 0.98 || Math.abs(corner.y) > 0.97) return false;
 }
 return true;
}

function createWorldLabel(name) {
 const canvas = document.createElement("canvas");
 canvas.width = 1024;
 canvas.height = 160;
 const texture = new THREE.CanvasTexture(canvas);
 texture.colorSpace = THREE.SRGBColorSpace;
 const draw = () => {
  const ctx = canvas.getContext("2d");
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  if ("letterSpacing" in ctx) ctx.letterSpacing = "6px";
  fitText(ctx, name, { width: 930, height: 150, max: 112, min: 60, lines: 1, font: (px) => `800 ${px}px "Bricolage Grotesque", system-ui, sans-serif`, where: "nombre en la órbita" });
  ctx.fillStyle = "#ffffff";
  ctx.fillText(name, 512, 84);
  texture.needsUpdate = true;
 };
 draw();
 fontReady('800 112px "Bricolage Grotesque"').then(draw);
 return texture;
}

function OrbitStars({ shown, count = 900 }) {
 const mesh = useRef(null);
 const material = useMemo(() => {
  const one = unlit({ transparent: true, depthWrite: false, fog: false });
  one.userData.flat = true;
  one.colorNode = vec3(0.86, 0.9, 1.0);
  one.opacityNode = shown;
  return one;
 }, [shown]);
 useEffect(() => {
  const random = randomFrom(0.4242);
  const helper = new THREE.Object3D();
  for (let i = 0; i < count; i++) {
   const y = random() * 2 - 1, angle = random() * Math.PI * 2, flat = Math.sqrt(1 - y * y);
   helper.position.set(Math.cos(angle) * flat, y, Math.sin(angle) * flat).multiplyScalar(3000);
   helper.lookAt(0, 0, 0);
   helper.scale.setScalar((0.7 + random() ** 3 * 2.6) * 5);
   helper.updateMatrix();
   mesh.current.setMatrixAt(i, helper.matrix);
  }
  mesh.current.instanceMatrix.needsUpdate = true;
  return () => material.dispose();
 }, [count, material]);
 return (
  <instancedMesh ref={mesh} name="estrellas de la órbita" args={[undefined, material, count]} frustumCulled={false} renderOrder={-5}>
   <planeGeometry args={[1, 1]} />
  </instancedMesh>
 );
}

function Destination({ id, spot: wide, open, labels, hotkey = "V", shine, glow }) {
 const body = useRef(null);
 const label = useRef(null);
 const name = WORLD_NAMES[id].name.toUpperCase();
 const tall = useThree((state) => state.size.height > state.size.width);
 const low = useThree((state) => state.size.height < LOW_SCREEN && !tall);
 const spot = tall ? wide.tall : low ? (wide.low ?? wide) : wide;
 const position = useMemo(() => placeInView(spot), [spot]);
 const material = useMemo(() => {
  const photo = new THREE.TextureLoader().load(PHOTO.url(id));
  photo.colorSpace = THREE.SRGBColorSpace;
  return new THREE.MeshBasicMaterial({ map: photo, transparent: true, depthWrite: false, fog: false, toneMapped: false, userData: FLAT });
 }, [id]);
 const texture = useMemo(() => createWorldLabel(name), [name]);
 useEffect(
  () => () => {
   texture.dispose();
   material.map.dispose();
   material.dispose();
  },
  [texture, material],
 );
 const at = useMemo(() => new THREE.Vector3(), []);
 const asked = useRef(-Infinity);
 const go = useMemo(
  () => () => {
   if (!open) return;
   if (!voyage.canLeave) {
    if (rig.space > 0.5) asked.current = performance.now();
    return;
   }
   asked.current = -Infinity;
   travelTo(id, body.current.getWorldPosition(at));
  },
  [id, open, at],
 );
 useFrame(() => {
  if (asked.current === -Infinity) return;
  if (performance.now() - asked.current > TOUCH.waits * 1000 || voyage.phase !== "idle") asked.current = -Infinity;
  else if (voyage.canLeave) go();
 });
 useEffect(() => {
  const entry = { mesh: label.current, material, open, id, go, body: body.current, code: `Key${hotkey}`, fit: 0 };
  labels.push(entry);
  return () => void labels.splice(labels.indexOf(entry), 1);
 }, [labels, material, open, id, go, hotkey]);
 const click = open ? clickable(go) : {};
 return (
  <group position={position}>
   <mesh ref={body} name={`foto de ${WORLD_NAMES[id].name}`} material={material} scale={spot.radius * PHOTO.size} {...click}>
    <planeGeometry />
    {open && (
     <mesh name={`zona de toque de ${WORLD_NAMES[id].name}`} position={[0, TOUCH.drop, -0.001]}>
      <planeGeometry args={[TOUCH.width, TOUCH.height]} />
      <meshBasicMaterial transparent opacity={0} depthWrite={false} fog={false} userData={FLAT} />
     </mesh>
    )}
   </mesh>
   <mesh ref={(node) => (shine.current[id] = node)} scale={spot.radius * SHINE.size} renderOrder={-1}>
    <planeGeometry />
    <meshBasicMaterial map={glow} color="#fff2c4" transparent opacity={0} depthWrite={false} fog={false} toneMapped={false} blending={THREE.AdditiveBlending} userData={FLAT} />
   </mesh>
   <mesh ref={label} position={VIEW.above.clone().multiplyScalar(-spot.radius * 1.5)} {...click}>
    <planeGeometry args={[spot.radius * 3.5, (spot.radius * 3.5 * 160) / 1024]} />
    <meshBasicMaterial map={texture} transparent opacity={0} depthWrite={false} fog={false} toneMapped={false} userData={FLAT} />
   </mesh>
  </group>
 );
}

export function OrbitSky({ destinations, onSky }) {
 const glow = useMemo(() => createGlowTexture(), []);
 useEffect(() => () => glow.dispose(), [glow]);
 const shine = useRef({});
 const shining = useRef(null);
 const sky = useRef(null);
 const moon = useRef(null);
 const stars = useRef(null);
 const labels = useMemo(() => [], []);
 const facing = useMemo(() => new THREE.Quaternion(), []);
 const starlight = useMemo(() => uniform(0), []);
 const moonModel = useMemo(() => createMoon(), []);
 const moonMaterial = useMemo(() => {
  const one = celestial(LIGHT, { ambient: 0.18, strength: 0.98, contrast: 1.25, rim: "#aebcff", air: 0.2 });
  one.userData.flat = true;
  return one;
 }, []);
 const moonAt = useMemo(() => placeInView(SPOTS.moon), []);
 useEffect(
  () => () => {
   moonModel.dispose();
   moonMaterial.dispose();
  },
  [moonModel, moonMaterial],
 );
 useEffect(() => {
  onSky?.(sky.current);
  const onKey = (event) => {
   if (event.repeat || event.metaKey || event.ctrlKey) return;
   labels.find((entry) => entry.open && entry.code === event.code)?.go();
  };
  voyage.spot = (id) => labels.find((entry) => entry.id === id)?.body.getWorldPosition(new THREE.Vector3()) ?? null;
  voyage.keys = Object.fromEntries(destinations.filter((one) => one.open).map((one) => [one.id, one.hotkey ?? "V"]));
  window.addEventListener("keydown", onKey);
  return () => {
   window.removeEventListener("keydown", onKey);
   voyage.spot = null;
   voyage.keys = null;
  };
 }, [labels, onSky, destinations]);

 useFrame(({ camera, clock }, delta) => {
  const space = rig.space;
  sky.current.rotation.y = rig.viewYaw ?? 0;
  if (space === 1 && shining.current === null && isUnlocked("explorador-galactico") && !readSaved(SHINE.key)) {
   shining.current = clock.elapsedTime;
   writeSaved(SHINE.key, true);
  }
  const far = smooth(0.55, 1, space);
  starlight.value = far * 0.9;
  stars.current.position.copy(camera.position);
  moonMaterial.opacity = far;
  moon.current.rotation.y = clock.elapsedTime * 0.01;
  facing.copy(sky.current.quaternion).invert().multiply(camera.quaternion);
  const lit = shining.current === null ? 0 : Math.sin(Math.min(1, (clock.elapsedTime - shining.current) / SHINE.lasts) * Math.PI);
  for (const mesh of Object.values(shine.current)) {
   if (!mesh) continue;
   mesh.material.opacity = lit * 0.9;
   mesh.visible = lit > 0.001;
   mesh.quaternion.copy(facing);
  }
  for (const entry of labels) {
   entry.material.opacity = far;
   entry.body.quaternion.copy(facing);
   entry.mesh.quaternion.copy(facing);
   // Mientras la cámara termina de inclinarse la etiqueta aún cae fuera: solo se enseña cuando cabe entera
   entry.fit += ((fitsOnScreen(entry.mesh, camera) ? 1 : 0) - entry.fit) * Math.min(1, delta * 6);
   entry.mesh.material.opacity = smooth(0.8, 1, space) * entry.fit;
   entry.mesh.scale.setScalar(entry.open ? 1 + Math.sin(clock.elapsedTime * 2.4) * 0.035 : 1);
  }
 });

 return (
  <>
   <group ref={stars}>
    <OrbitStars shown={starlight} />
   </group>
   <group ref={sky}>
    <mesh ref={moon} name="luna de la órbita" geometry={moonModel} material={moonMaterial} position={moonAt} scale={SPOTS.moon.radius} />
    <mesh ref={(node) => (shine.current.here = node)} position={ORBIT_VIEW.focus} scale={-ORBIT_VIEW.focus[1] * SHINE.size} renderOrder={-1}>
     <planeGeometry />
     <meshBasicMaterial map={glow} color="#fff2c4" transparent opacity={0} depthWrite={false} fog={false} toneMapped={false} blending={THREE.AdditiveBlending} userData={FLAT} />
    </mesh>
    {destinations.map((one) => (
     <Destination key={one.id} {...one} labels={labels} shine={shine} glow={glow} />
    ))}
   </group>
  </>
 );
}

import { useMemo } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import { world } from "../worlds";
import { updateSeeThrough } from "./environment/seeThrough";
import { photo, player } from "./state";

const ORBIT = { near: 2.6, far: 42, low: 0.04, high: 1.45, lift: 1, follow: 9, ground: 0.4 };

// Va después de la cámara del astronauta y antes de los carteles del mundo, que se colocan mirando a la cámara
export function PhotoCamera() {
 const aim = useMemo(() => new THREE.Vector3(), []);
 const now = useMemo(() => ({ yaw: 0, pitch: 0, distance: 0 }), []);
 useFrame(({ camera, size }, delta) => {
  // El rodaje del teaser (tools/teaser) trae su propia cámara y no quiere huecos abiertos hacia el astronauta
  if (import.meta.env.DEV && window.__world.film) {
   const { position, look, fov } = window.__world.film;
   camera.position.fromArray(position);
   if (camera.fov !== fov) {
    camera.fov = fov;
    camera.updateProjectionMatrix();
   }
   camera.lookAt(aim.fromArray(look));
   camera.updateMatrixWorld();
   updateSeeThrough(camera, size, delta, false);
   return;
  }
  if (!photo.active) return;
  const target = player.position;
  aim.set(target.x, target.y + ORBIT.lift, target.z);
  if (photo.fresh) {
   const from = camera.position.clone().sub(aim);
   photo.distance = Math.min(ORBIT.far, Math.max(ORBIT.near, from.length()));
   photo.yaw = Math.atan2(from.x, from.z);
   photo.pitch = Math.min(ORBIT.high, Math.max(ORBIT.low, Math.asin(from.y / from.length())));
   Object.assign(now, { yaw: photo.yaw, pitch: photo.pitch, distance: photo.distance });
   photo.fresh = false;
  }
  photo.pitch = Math.min(ORBIT.high, Math.max(ORBIT.low, photo.pitch));
  photo.distance = Math.min(ORBIT.far, Math.max(ORBIT.near, photo.distance));
  const ease = 1 - Math.exp(-ORBIT.follow * delta);
  now.yaw += (photo.yaw - now.yaw) * ease;
  now.pitch += (photo.pitch - now.pitch) * ease;
  now.distance += (photo.distance - now.distance) * ease;

  const flat = Math.cos(now.pitch) * now.distance;
  camera.position.set(aim.x + Math.sin(now.yaw) * flat, aim.y + Math.sin(now.pitch) * now.distance, aim.z + Math.cos(now.yaw) * flat);
  camera.position.y = Math.max(camera.position.y, world.height(camera.position.x, camera.position.z) + ORBIT.ground);
  camera.lookAt(aim);
  camera.updateMatrixWorld();
  updateSeeThrough(camera, size, delta);
 }, 0.25);
 return null;
}

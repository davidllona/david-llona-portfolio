import { useEffect, useMemo } from "react";
import * as THREE from "three";
import { useGLTF } from "@react-three/drei";
import { useFrame, useThree } from "@react-three/fiber";
import { uniform } from "three/tsl";
import { ASTRONAUT_SCALE, WOODY_SCALE } from "../../../characters/looks";
import { uCurve } from "../../../experience/environment/bend";
import { player } from "../../../experience/state";
import { useAlien } from "../alien";
import { cinema, nextShort } from "../cinema";
import { createLibrary } from "./library";
import { createOffice } from "./office";
import { createRainShort } from "./rain";
import { alienActor, createStage, puppet, smooth } from "./stage";
import { createWheat } from "./wheat";

const SIZE = { width: 512, height: 288 };
// Cine mudo a 18 fotogramas: además de parecerlo, cuesta menos
const RATE = 1 / 18;
const IRIS = { open: 0.9, close: 1.1 };
const REACH = 75;
const MAKERS = [createLibrary, createWheat, createRainShort, createOffice];

function createFilm(astronaut, woody, alien) {
 const stage = createStage({ astronaut: puppet(astronaut, ASTRONAUT_SCALE), woody: puppet(woody, WOODY_SCALE), alien: alienActor(alien) });
 const shorts = MAKERS.map((make) => make(stage));
 shorts.forEach((one) => stage.scene.add(one.group));
 const target = new THREE.RenderTarget(SIZE.width, SIZE.height, { samples: 1 });
 target.texture.colorSpace = THREE.LinearSRGBColorSpace;
 const look = { tint: uniform(new THREE.Color(shorts[0].tint)), iris: uniform(1), frame: uniform(0), light: 1 };
 const dispose = () => {
  shorts.forEach((one) => one.dispose());
  Object.values(stage.cast).forEach((one) => one.dispose?.());
  target.dispose();
 };
 return { stage, shorts, target, look, dispose };
}

const frustum = new THREE.Frustum(), matrix = new THREE.Matrix4();

// Los cortos se proyectan siempre, pero solo se pintan cuando la pantalla está a la vista
export function useShorts(screen) {
 const gl = useThree((state) => state.gl);
 const astronaut = useGLTF("/models/characters/astronauta.glb");
 const woody = useGLTF("/models/characters/woody.glb");
 const alien = useAlien(0.72);
 const film = useMemo(() => createFilm(astronaut, woody, alien), [astronaut, woody, alien]);
 const clock = useMemo(() => ({ wait: 0, first: true, frozen: false }), []);
 const sphere = useMemo(() => new THREE.Sphere(new THREE.Vector3(screen.x, screen.y, screen.z), screen.radius), [screen]);
 useEffect(() => {
  if (import.meta.env.DEV) window.__world.shorts = { film, clock, seek: (short, time) => Object.assign(cinema, { short, time }) };
  return film.dispose;
 }, [film, clock]);

 useFrame(({ camera }, rawDelta) => {
  if (cinema.credits !== null) return;
  const dt = Math.min(rawDelta, 0.1);
  const { shorts, stage, target, look } = film;
  if (!clock.frozen) cinema.time += dt;
  if (cinema.time >= shorts[cinema.short].length) nextShort(shorts.length);
  const short = shorts[cinema.short];
  look.iris.value = Math.min(smooth(0, IRIS.open, cinema.time), 1 - smooth(short.length - IRIS.close, short.length, cinema.time));
  look.light = short.light * look.iris.value;
  matrix.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
  frustum.setFromProjectionMatrix(matrix);
  const seen = !player.hidden && (cinema.car !== null || (frustum.intersectsSphere(sphere) && camera.position.distanceTo(sphere.center) < REACH));
  clock.wait -= dt;
  if (!clock.first && (!seen || clock.wait > 0)) return;
  clock.wait = RATE;
  // La primera vez se pinta todo junto para que ningún corto tenga que compilar a mitad de sesión
  shorts.forEach((one) => (one.group.visible = clock.first || one === short));
  short.frame(cinema.time);
  if (clock.first) Object.values(stage.cast).forEach((one) => (one.root.visible = true));
  clock.first = false;
  look.tint.value.set(short.tint);
  look.frame.value = (look.frame.value + 1) % 997;
  const curve = uCurve.value, previous = gl.getRenderTarget();
  uCurve.value = 0;
  gl.setRenderTarget(target);
  gl.render(stage.scene, stage.camera);
  gl.setRenderTarget(previous);
  uCurve.value = curve;
 });
 return film;
}

useGLTF.preload("/models/characters/astronauta.glb");
useGLTF.preload("/models/characters/woody.glb");

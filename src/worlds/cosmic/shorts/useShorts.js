import { useEffect, useMemo } from "react";
import * as THREE from "three";
import { useGLTF } from "@react-three/drei";
import { useFrame, useThree } from "@react-three/fiber";
import { uniform } from "three/tsl";
import { CINEMA } from "../../../content/cosmic";
import { ASTRONAUT_SCALE, WOODY_SCALE } from "../../../characters/looks";
import { uCurve } from "../../../experience/environment/bend";
import { player } from "../../../experience/state";
import { useAlien } from "../alien";
import { cinema, endShort, nextShort } from "../cinema";
import { createLibrary } from "./library";
import { createMoonShort } from "./moon";
import { createOffice } from "./office";
import { createRainShort } from "./rain";
import { createRocketShort } from "./rocket";
import { alienActor, castOnly, createStage, puppet, smooth } from "./stage";
import { createWheat } from "./wheat";

// Desde el coche la pantalla ocupa más de la mitad del encuadre; en el móvil son menos píxeles y basta con menos
const SIZES = { high: { width: 1280, height: 720, samples: 4 }, low: { width: 768, height: 432, samples: 4 } };
// Cine mudo a 18 fotogramas: además de parecerlo, cuesta menos
const RATE = 1 / 18;
const IRIS = { open: 0.9, close: 1.1 };
const INTERVAL = { length: 4.5, iris: 0.5, light: 0.4 };
const REACH = 75;
const MAKERS = [createLibrary, createRocketShort, createWheat, createMoonShort, createRainShort, createOffice];

function createFilm(astronaut, woody, alien, { width, height, samples }) {
 const stage = createStage({ astronaut: puppet(astronaut, ASTRONAUT_SCALE), woody: puppet(woody, WOODY_SCALE), alien: alienActor(alien) });
 const shorts = MAKERS.map((make) => make(stage));
 shorts.forEach((one) => stage.scene.add(one.group));
 const soon = shorts.map((_, i) => ({ over: CINEMA.soon, text: CINEMA.shorts[shorts[(i + 1) % shorts.length].id].title, title: true }));
 const target = new THREE.RenderTarget(width, height, { samples });
 target.texture.colorSpace = THREE.LinearSRGBColorSpace;
 const look = { tint: uniform(new THREE.Color(shorts[0].tint)), iris: uniform(1), frame: uniform(0), light: 1 };
 const dispose = () => {
  shorts.forEach((one) => one.dispose());
  Object.values(stage.cast).forEach((one) => one.dispose?.());
  stage.card.dispose();
  target.dispose();
 };
 return { stage, shorts, soon, target, look, dispose };
}

const frustum = new THREE.Frustum(), matrix = new THREE.Matrix4();

// Los cortos se proyectan siempre, pero solo se pintan cuando la pantalla está a la vista
export function useShorts(screen, quality) {
 const gl = useThree((state) => state.gl);
 const astronaut = useGLTF("/models/characters/astronauta.glb");
 const woody = useGLTF("/models/characters/woody.glb");
 const alien = useAlien(0.72);
 const film = useMemo(() => createFilm(astronaut, woody, alien, SIZES[quality]), [astronaut, woody, alien, quality]);
 const clock = useMemo(() => ({ wait: 0, first: true, frozen: false }), []);
 const sphere = useMemo(() => new THREE.Sphere(new THREE.Vector3(screen.x, screen.y, screen.z), screen.radius), [screen]);
 useEffect(() => {
  if (import.meta.env.DEV) window.__world.shorts = { film, clock, seek: (short, time) => Object.assign(cinema, { short, time, interval: false }) };
  return film.dispose;
 }, [film, clock]);

 useFrame(({ camera }, rawDelta) => {
  if (cinema.credits !== null) return;
  const dt = Math.min(rawDelta, 0.1);
  const { shorts, soon, stage, target, look } = film;
  if (!clock.frozen) cinema.time += dt;
  if (cinema.interval && cinema.time >= INTERVAL.length) nextShort(shorts.length);
  else if (!cinema.interval && cinema.time >= shorts[cinema.short].length) endShort(shorts[cinema.short].id, shorts.length);
  const short = shorts[cinema.short];
  const { interval } = cinema, open = interval ? INTERVAL.iris : IRIS.open, close = interval ? INTERVAL.iris : IRIS.close, length = interval ? INTERVAL.length : short.length;
  look.iris.value = Math.min(smooth(0, open, cinema.time), 1 - smooth(length - close, length, cinema.time));
  look.light = (interval ? INTERVAL.light : short.light) * look.iris.value;
  matrix.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
  frustum.setFromProjectionMatrix(matrix);
  // En el rodaje del teaser la cámara de cine se coloca después de este paso: aquí todavía es la del juego
  const filming = import.meta.env.DEV && Boolean(window.__world.film);
  const seen = filming || (!player.hidden && (cinema.car !== null || (frustum.intersectsSphere(sphere) && camera.position.distanceTo(sphere.center) < REACH)));
  clock.wait -= dt;
  if (!clock.first && (!seen || clock.wait > 0)) return;
  clock.wait = RATE;
  // La primera vez se pinta todo junto para que ningún corto tenga que compilar a mitad de sesión
  shorts.forEach((one) => (one.group.visible = clock.first || one === short));
  stage.card.mesh.visible = clock.first;
  if (interval) {
   castOnly(stage);
   stage.card.show(soon[cinema.short]);
  } else short.frame(cinema.time);
  if (clock.first) [...Object.values(stage.cast).map((one) => one.root), stage.card.mesh].forEach((one) => (one.visible = true));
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

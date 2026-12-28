import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import { PerformanceMonitor } from "@react-three/drei";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { bloom } from "three/addons/tsl/display/BloomNode.js";
import { fxaa } from "three/addons/tsl/display/FXAANode.js";
import { pass, renderOutput } from "three/tsl";
import { RenderPipeline, WebGPURenderer } from "three/webgpu";
import { Woody } from "../characters/Woody";
import { progress, stage } from "../ui/loaderControl";
import { SCENES, world } from "../worlds";
import { Staged } from "../worlds/Staged";
import { voyageReady } from "../worlds/travel";
import { sceneLights } from "./lightSources";
import { events, photo } from "./state";
import { capture } from "./photo";
import { PhotoCamera } from "./PhotoCamera";
import { Interactions } from "./Interactions";
import { Lights } from "./Lights";
import { Player } from "./Player";
import { Props } from "./Props";
import { Ship } from "./Ship";
import { Sky } from "./Sky";
import { current } from "./theme";
import { WarmLights } from "./WarmLights";
import { WorldUi } from "./ui3d/WorldUi";
import { Bursts } from "./effects/Bursts";
import { splitLongFaces } from "./environment/bend";
import { seeThroughOrder } from "./environment/seeThrough";
import { Welcome } from "./Welcome";

const QUALITY = {
 high: { pixelRatio: 1.5, shadowMapSize: 2048, smoothEdges: true, stars: 3000, warmLights: 6, bloomMips: 5 },
 low: { pixelRatio: 1.25, shadowMapSize: 1024, smoothEdges: false, stars: 1200, warmLights: 3, bloomMips: 3 },
};

// Conduciendo en táctil el coche llena la pantalla y los bordes en escalera cantan: se dibuja más fino mientras el móvil lo aguante.
// Si baja de 30 fps estables se cede un escalón de resolución, y lo último que se suelta es el suavizado de bordes
const SHARP = { steps: [{ ratio: 2, smooth: true }, { ratio: 1.75, smooth: true }, { ratio: 1.5, smooth: true }, { ratio: 1.25, smooth: true }, { ratio: 1.25, smooth: false }], floor: 34, window: 2, settle: 2.5, hitch: 0.4 };
const sharpness = { step: 0 };

const debug = import.meta.env.DEV ? new URLSearchParams(window.location.search) : null;
const forceWebGL = import.meta.env.DEV && debug.get("backend") === "webgl";
const flag = (name, fallback) => (debug?.has(name) ? Number(debug.get(name)) : fallback);

const pipelines = { pending: 0, waiting: [] };
const pipelinesSettled = () => (pipelines.pending === 0 ? Promise.resolve() : new Promise((resolve) => pipelines.waiting.push(resolve)));
function asyncPipelines(renderer) {
 const backend = renderer.backend;
 renderer._pipelines._releasePipeline = () => {};
 renderer._pipelines._releaseProgram = () => {};
 if (!backend.isWebGPUBackend) return;
 const create = backend.createRenderPipeline;
 backend.createRenderPipeline = function (renderObject, promises) {
  const list = promises ?? [];
  const from = list.length;
  create.call(this, renderObject, list);
  for (const promise of list.slice(from)) {
   pipelines.pending += 1;
   promise.finally(() => {
    pipelines.pending -= 1;
    if (pipelines.pending === 0) pipelines.waiting.splice(0).forEach((resolve) => resolve());
   });
  }
 };
 const device = backend.device;
 const passes = backend.textureUtils._getPassUtils();
 const asked = new Map();
 const transfer = (format, dimension = "2d-array") => {
  const key = `${format}-${dimension}`;
  if (passes.transferPipelines[key]) return null;
  if (!asked.has(key)) {
   let descriptor;
   device.createRenderPipeline = (given) => ((descriptor = given), null);
   try {
    passes.getTransferPipeline(format, dimension);
   } finally {
    delete device.createRenderPipeline;
    delete passes.transferPipelines[key];
   }
   asked.set(key, device.createRenderPipelineAsync(descriptor).then((pipeline) => (passes.transferPipelines[key] = pipeline)));
  }
  return asked.get(key);
 };
 const mipmaps = passes.generateMipmaps;
 passes.generateMipmaps = function (textureGPU, encoder = null) {
  const pending = transfer(textureGPU.format, textureGPU.textureBindingViewDimension || "2d-array");
  if (!pending) return mipmaps.call(this, textureGPU, encoder);
  pending.then(() => mipmaps.call(this, textureGPU, null)).catch(() => {});
 };
 if (import.meta.env.DEV) {
  const createSync = device.createRenderPipeline;
  window.__world.syncPipelines = [];
  Object.getPrototypeOf(device).createRenderPipeline = function (descriptor) {
   if (this === device) window.__world.syncPipelines.push(descriptor.label ?? "?");
   return createSync.call(this, descriptor);
  };
 }
 const draw = backend.draw;
 backend.draw = function (renderObject, info) {
  if (this.get(renderObject.pipeline).pipeline === undefined) {
   if (import.meta.env.DEV) ((window.__world.skipped ??= []).length < 4000) && window.__world.skipped.push({ frame: renderer.info.frame, object: renderObject.object, material: renderObject.material, target: renderObject.context?.textures?.[0]?.name ?? "", key: renderObject.pipeline.cacheKey, context: renderObject.context?.id });
   return;
  }
  return draw.call(this, renderObject, info);
 };
}

function createRenderer(canvas, onReady) {
 const renderer = new WebGPURenderer({
  canvas,
  antialias: false,
  powerPreference: "high-performance",
  forceWebGL,
 });
 canvas.style.visibility = "hidden";
 live.canvas = canvas;
 const device = forceWebGL ? null : window.__gpuDevice;
 Promise.resolve(device)
  .then((found) => {
   if (found && renderer.backend.isWebGPUBackend) renderer.backend.parameters.device = found;
   return renderer.init();
  })
  .then(() => {
   asyncPipelines(renderer);
   renderer.setOpaqueSort(seeThroughOrder);
   if (import.meta.env.DEV) Object.assign(window.__world, { renderer, backend: renderer.backend.isWebGPUBackend ? "webgpu" : "webgl2" });
   stage("gpu");
   onReady();
  });
 return renderer;
}

const live = { scenePass: null, depth: null, draw: null, queue: [], drained: null, loading: true, held: new Map(), warmed: new WeakSet(), canvas: null, receiver: null };
const WARM_BUDGET = 12;
const SHADOW_GROUP = 3;
const isDrawn = (object) => object.isMesh || object.isLine || object.isPoints || object.isSprite;

const receives = (object) => object.isMesh && object.receiveShadow && [].concat(object.material).some((material) => /Lambert|Standard|Physical|Phong|Toon/.test(material.type));
function shadowReceiver(scene) {
 if (live.receiver?.parent) return live.receiver;
 live.receiver = null;
 scene.traverse((object) => {
  if (!live.receiver && receives(object)) live.receiver = object;
 });
 return live.receiver;
}

function hold(scene) {
 scene.traverse((object) => {
  if (!isDrawn(object) || live.held.has(object)) return;
  live.held.set(object, object.layers.mask);
  object.layers.mask = 0;
 });
}

function cover() {
 live.loading = true;
 live.warmed = new WeakSet();
 live.receiver = null;
 if (live.canvas) live.canvas.style.visibility = "hidden";
}

function release() {
 for (const [object, mask] of live.held) object.layers.mask = mask;
 live.held.clear();
 live.loading = false;
 if (live.canvas) live.canvas.style.visibility = "";
}

function exposed(objects, work) {
 const undo = [];
 for (const object of objects) {
  undo.push([object, object.visible, object.frustumCulled, object.layers.mask]);
  object.visible = true;
  object.frustumCulled = false;
  if (live.held.has(object)) object.layers.mask = live.held.get(object);
  for (let parent = object.parent; parent; parent = parent.parent) {
   if (parent.visible) continue;
   undo.push([parent, false, parent.frustumCulled, parent.layers.mask]);
   parent.visible = true;
  }
 }
 try {
  return work();
 } finally {
  for (let i = undo.length - 1; i >= 0; i--) {
   const [object, visible, frustumCulled, mask] = undo[i];
   object.visible = visible;
   object.frustumCulled = frustumCulled;
   object.layers.mask = mask;
  }
 }
}

function compileNow(gl, scene, camera) {
 const pass = live.scenePass;
 const target = gl.getRenderTarget();
 const mrt = gl.getMRT();
 const contexts = gl._renderContexts;
 const depth = gl._callDepth;
 const aligned = Boolean(pass && contexts && typeof depth === "number" && live.depth !== null);
 if (pass) {
  gl.setRenderTarget(pass.renderTarget);
  gl.setMRT(pass.getMRT());
 }
 if (aligned) {
  contexts.get = (renderTarget, renderMrt, callDepth) => Object.getPrototypeOf(contexts).get.call(contexts, renderTarget, renderMrt, callDepth ?? live.depth);
  gl._callDepth = live.depth;
 }
 try {
  gl.compileAsync(scene, camera);
 } finally {
  if (aligned) {
   delete contexts.get;
   gl._callDepth = depth;
  }
  gl.setRenderTarget(target);
  gl.setMRT(mrt);
 }
}

const drawOnce = (objects) => live.queue.push(...objects);
const queueDrained = () => (live.queue.length === 0 ? Promise.resolve() : new Promise((resolve) => (live.drained = resolve)));

const breathe = () =>
 new Promise((resolve) => {
  const channel = new MessageChannel();
  channel.port1.onmessage = () => resolve();
  channel.port2.postMessage(0);
 });

async function warmUp(gl, scene, camera, onProgress) {
 const seen = live.warmed;
 const spent = { objetos: 0, compilar: 0, sombras: 0, tandas: 0, gpu: 0 };
 for (;;) {
  hold(scene);
  const drawn = [...live.held.keys()].filter((object) => !seen.has(object) && object.parent);
  if (!drawn.length) break;
  spent.objetos += drawn.length;
  let next = 0;
  let casters = [];
  while (next < drawn.length) {
   const started = performance.now();
   while (next < drawn.length && performance.now() - started < WARM_BUDGET) {
    const object = drawn[next++];
    seen.add(object);
    exposed([object], () => compileNow(gl, scene, camera));
    if (object.castShadow) casters.push(object);
   }
   spent.compilar += performance.now() - started;
   onProgress?.((next / drawn.length) * 0.95);
   if (casters.length) {
    drawOnce(casters);
    spent.tandas += 1;
    casters = [];
   }
   await breathe();
  }
 }
 let from = performance.now();
 await queueDrained();
 spent.sombras = performance.now() - from;
 from = performance.now();
 await pipelinesSettled();
 spent.gpu = performance.now() - from;
 if (import.meta.env.DEV) (window.__world.warm ??= []).push(Object.fromEntries(Object.entries(spent).map(([key, value]) => [key, Math.round(value)])));
 onProgress?.(1);
}

function Ready({ last, onCompiling, onProgress, onReady }) {
 const frames = useRef(0);
 const compiled = useRef(false);
 const { gl, scene, camera } = useThree();
 useFrame(() => {
  if (frames.current === 1 && !compiled.current) {
   compiled.current = "pending";
   onCompiling?.();
   warmUp(gl, scene, camera, onProgress)
    .catch((error) => console.error("No se pudo precompilar la escena", error))
    .then(() => {
     if (last) release();
     compiled.current = true;
    });
  }
  if (frames.current > 5) return;
  if (frames.current < 2 || compiled.current === true) frames.current += 1;
  if (frames.current > 5) onReady?.();
 });
 return null;
}

function Sharpness({ step, onSlow }) {
 const seen = useRef({ time: 0, frames: 0 });
 useEffect(() => {
  seen.current = { time: -SHARP.settle, frames: 0 };
 }, [step]);
 useFrame((_, delta) => {
  const now = seen.current;
  // Un parón suelto (cambiar de pestaña, compilar un material) no es el móvil yendo justo
  if (delta > SHARP.hitch) return Object.assign(now, { time: Math.min(now.time, 0), frames: 0 });
  now.time += delta;
  if (now.time < 0) return;
  now.frames += 1;
  if (now.time < SHARP.window) return;
  const fps = now.frames / now.time;
  Object.assign(now, { time: 0, frames: 0 });
  if (fps < SHARP.floor) onSlow();
 });
 return null;
}

function Pipeline({ quality, effects, smooth }) {
 const { gl, scene, camera } = useThree();
 const pipeline = useMemo(() => {
  const result = new RenderPipeline(gl);
  const scenePass = pass(scene, camera);
  const color = scenePass.getTextureNode("output");
  let output = color;
  let glow = null;
  if (effects) {
   glow = bloom(color, 0.3, 0.75, 1.14);
   glow._nMips = quality.bloomMips;
   output = color.add(glow);
  }
  result.outputColorTransform = false;
  output = renderOutput(output);
  let smoothed = null;
  // Solo cambia el último paso: la escena no se vuelve a compilar al poner o quitar el suavizado
  const setSmooth = (on) => {
   result.outputNode = on ? (smoothed ??= fxaa(output)) : output;
   result.needsUpdate = true;
  };
  setSmooth(false);
  return { render: () => result.render(), dispose: () => result.dispose(), glow, scenePass, setSmooth };
 }, [gl, scene, camera, quality, effects]);
 useEffect(() => pipeline.setSmooth(smooth && flag("aa", 1) > 0), [pipeline, smooth]);
 useEffect(() => {
  live.scenePass = pipeline.scenePass;
  live.depth = null;
  live.draw = (objects) => {
   hold(scene);
   // En órbita la sombra del sol solo se repinta cada pocos fotogramas: sin forzarla, la tanda no compilaría su sombra
   sceneLights.sun.shadow.needsUpdate = true;
   const receiver = objects.length && !objects.some(receives) ? shadowReceiver(scene) : null;
   exposed(receiver ? [...objects, receiver] : objects, () => pipeline.render());
  };
  if (import.meta.env.DEV) window.__world.scene = scene;
  scene.onBeforeRender = (renderer, _scene, _camera, target) => {
   if (target === pipeline.scenePass.renderTarget && typeof renderer._callDepth === "number") live.depth = renderer._callDepth;
  };
  return () => {
   live.scenePass = null;
   live.draw = null;
   scene.onBeforeRender = () => {};
   pipeline.dispose();
  };
 }, [pipeline, scene]);

 useFrame(({ gl, camera, size }) => {
  scene.fog.density = current.fogDensity;
  if (pipeline.glow) pipeline.glow.strength.value = current.bloom;
  if (!live.loading && photo.shoot) {
   const shoot = photo.shoot;
   photo.shoot = null;
   return shoot(capture(gl, camera, size, pipeline.render));
  }
  if (!live.loading) return pipeline.render();
  if (live.queue.length || live.depth === null) live.draw(live.queue.splice(0, SHADOW_GROUP));
  if (!live.queue.length && live.drained) {
   live.drained();
   live.drained = null;
  }
 }, 1);
 return null;
}

export function Experience({ active, lowPower, onReady }) {
 const preset = lowPower ? QUALITY.low : QUALITY.high;
 const quality = useMemo(() => ({ ...preset, pixelRatio: flag("dpr", preset.pixelRatio), shadowMapSize: import.meta.env.DEV ? flag("sombras", preset.shadowMapSize) : preset.shadowMapSize }), [preset]);
 const [pixelRatio, setPixelRatio] = useState(quality.pixelRatio);
 const [sharp, setSharp] = useState(null);
 useEffect(() => {
  const onCircuit = (event) => {
   const { type, handheld } = event.detail ?? {};
   if (type === "exit") setSharp(null);
   // Un móvil al que ya hubo que bajarle la resolución andando empieza por el último escalón
   else if (type === "enter" && handheld) setSharp(pixelRatio < quality.pixelRatio ? SHARP.steps.length - 2 : sharpness.step);
  };
  events.addEventListener("circuit", onCircuit);
  return () => events.removeEventListener("circuit", onCircuit);
 }, [pixelRatio, quality]);
 const fine = sharp === null || debug?.has("dpr") ? null : SHARP.steps[sharp];
 useEffect(() => {
  if (import.meta.env.DEV) window.__world.sharp = fine;
 }, [fine]);
 const [gpuReady, setGpuReady] = useState(false);
 const [tier, setTier] = useState(0);
 const [built, setBuilt] = useState(false);
 const scene = useRef(null);
 const [worldId, setWorldId] = useState(world.id);
 useEffect(() => {
  const onWorld = () => {
   cover();
   setBuilt(false);
   setWorldId(world.id);
  };
  events.addEventListener("world", onWorld);
  return () => events.removeEventListener("world", onWorld);
 }, []);
 const Scene = SCENES[worldId];

 return (
  <Canvas
   className="experience"
   frameloop={gpuReady ? "always" : "never"}
   shadows={flag("shadows", 1) > 0}
   dpr={[1, fine?.ratio ?? pixelRatio]}
   gl={(canvas) => createRenderer(canvas, () => setGpuReady(true))}
   camera={{ fov: 40, near: 0.5, far: 4500, position: [0, 17, 21] }}
  >
   <color attach="background" args={["#f4b98a"]} />
   <fogExp2 attach="fog" args={["#f4b98a", 0.0075]} />

   {!debug?.has("dpr") && <PerformanceMonitor onDecline={() => setPixelRatio(1)} />}

   <Lights shadowMapSize={quality.shadowMapSize} />
   <WarmLights count={quality.warmLights} />
   <Sky stars={quality.stars} />

   <Suspense fallback={null}>
    <Welcome onMounted={() => stage("models")} />
    <Ready
     onCompiling={() => stage("scene")}
     onReady={() => {
      stage("shaders");
      setTier(1);
     }}
    />
   </Suspense>

   {tier > 0 && (
    <Suspense fallback={null}>
     <group key={worldId} ref={scene}>
      <Staged
       onDone={() => {
        const split = splitLongFaces(scene.current);
        if (import.meta.env.DEV) window.__world.split = split;
        stage("built");
        setBuilt(true);
       }}
      >
       <Scene quality={lowPower ? "low" : "high"} />
       <Props />
       <Ship />
       <Player active={active} />
       <Woody active={active} />
       <Bursts />
       <WorldUi />
      </Staged>
     </group>
     {built && (
      <Ready
       key={`listo-${worldId}`}
       last
       onProgress={progress}
       onReady={() => {
        onReady();
        stage("world");
        voyageReady();
       }}
      />
     )}
    </Suspense>
   )}
   <Interactions active={active} />
   <PhotoCamera />
   {fine && (
    <Sharpness
     step={sharp}
     onSlow={() => {
      sharpness.step = Math.min(SHARP.steps.length - 1, sharp + 1);
      setSharp(sharpness.step);
     }}
    />
   )}
   <Pipeline quality={quality} effects={flag("fx", 1) > 0} smooth={fine?.smooth ?? quality.smoothEdges} />
  </Canvas>
 );
}

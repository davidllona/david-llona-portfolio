import * as THREE from "three";

export class AnimationController {
 constructor(root, clips, { aliases = {}, events = [], onEvent, layers = {}, layerBones = {} } = {}) {
  this.mixer = new THREE.AnimationMixer(root);
  this.clips = new Map(clips.map((clip) => [clip.name, clip]));
  this.aliases = aliases;
  this.onEvent = onEvent;
  this.actions = new Map();
  this.current = null;
  this.layers = layers;
  this.layerBones = layerBones;
  this.overlays = new Map();
  this.events = new Map();
  for (const event of events) {
   if (!this.events.has(event.clip)) this.events.set(event.clip, []);
   this.events.get(event.clip).push({ time: event.time_s, name: event.event });
  }
 }

 has(name) {
  return this.clips.has(this.aliases[name] ?? name);
 }

 get name() {
  return this.current?.name ?? null;
 }

 get busy() {
  return Boolean(this.current && !this.current.loop && !this.current.finished);
 }

 action(name) {
  const real = this.aliases[name] ?? name;
  if (!this.actions.has(real)) {
   const clip = this.clips.get(real);
   if (!clip) return null;
   this.actions.set(real, this.mixer.clipAction(clip));
  }
  return this.actions.get(real);
 }

 get phase() {
  return this.current ? this.current.action.time / this.current.action.getClip().duration : 0;
 }

 play(name, { fade = 0.2, loop = true, speed = 1, phase = 0, onDone } = {}) {
  const action = this.action(name);
  if (!action) {
   if (import.meta.env.DEV) console.warn(`[animación] clip inexistente: ${name}`);
   onDone?.();
   return false;
  }
  if (this.current?.action === action && loop && this.current.loop) {
   action.timeScale = speed;
   return true;
  }
  action.reset();
  action.time = phase * action.getClip().duration;
  action.setLoop(loop ? THREE.LoopRepeat : THREE.LoopOnce, loop ? Infinity : 1);
  action.clampWhenFinished = true;
  action.timeScale = speed;
  action.enabled = true;
  action.setEffectiveWeight(1);
  if (this.current && this.current.action !== action) action.crossFadeFrom(this.current.action, fade, false);
  else action.fadeIn(fade);
  action.play();
  this.current = { name, real: this.aliases[name] ?? name, action, loop, onDone, lastTime: action.time - 1e-6, finished: false };
  return true;
 }

 once(name, options = {}) {
  return new Promise((resolve) => this.play(name, { ...options, loop: false, onDone: resolve }));
 }

 // El clip del cuerpo ya mueve los huesos de esa capa: manda él, y la capa espera
 moves(group) {
  return Boolean(this.current?.action.getClip().tracks.some((track) => this.layerBones[group].test(track.name)));
 }

 overlaid(group) {
  const overlay = this.overlays.get(group);
  return overlay?.action.isRunning() ? overlay.name : null;
 }

 overlay(name, { fade = 0.12, loop = false, speed = 1 } = {}) {
  const group = this.layers[name];
  if (this.moves(group)) return false;
  const action = this.action(name), last = this.overlays.get(group);
  if (loop && last?.action === action && action.isRunning()) {
   action.timeScale = speed;
   return true;
  }
  action.reset();
  action.setLoop(loop ? THREE.LoopRepeat : THREE.LoopOnce, loop ? Infinity : 1);
  action.timeScale = speed;
  action.setEffectiveWeight(1);
  if (last && last.action !== action && last.action.isRunning()) action.crossFadeFrom(last.action, fade, false);
  else action.fadeIn(fade);
  action.play();
  this.overlays.set(group, { name, action });
  return true;
 }

 clearOverlay(group, fade = 0.25) {
  this.overlays.get(group)?.action.fadeOut(fade);
  this.overlays.delete(group);
 }

 update(delta) {
  for (const group of this.overlays.keys()) if (this.moves(group)) this.clearOverlay(group, 0.15);
  this.mixer.update(delta);
  const current = this.current;
  if (!current) return;
  const { action } = current;
  const time = action.time;

  const marks = this.events.get(current.real);
  if (marks && this.onEvent) {
   const wrapped = time < current.lastTime;
   for (const mark of marks) {
    const crossed = wrapped
     ? mark.time > current.lastTime || mark.time <= time
     : mark.time > current.lastTime && mark.time <= time;
    if (crossed) this.onEvent(mark.name, current.real);
   }
  }
  current.lastTime = time;

  if (!current.loop && !current.finished && time >= action.getClip().duration - 1e-3) {
   current.finished = true;
   const done = current.onDone;
   current.onDone = null;
   done?.();
  }
 }

 dispose() {
  this.mixer.stopAllAction();
  this.mixer.uncacheRoot(this.mixer.getRoot());
 }
}

// Se inyecta antes que la web. Mientras carga, el tiempo es el de verdad; al echar el cierre, el reloj solo avanza con step(),
// así cada fotograma dura lo mismo tarde lo que tarde en pintarse
(() => {
 const real = {
  now: performance.now.bind(performance),
  date: Date.now,
  frame: window.requestAnimationFrame.bind(window),
  cancelFrame: window.cancelAnimationFrame.bind(window),
  timeout: window.setTimeout.bind(window),
  clearTimeout: window.clearTimeout.bind(window),
  interval: window.setInterval.bind(window),
  clearInterval: window.clearInterval.bind(window),
 };
 const clock = { locked: false, now: 0, epoch: 0, next: 1e9, frames: new Map(), timers: new Map() };

 performance.now = () => (clock.locked ? clock.now : real.now());
 Date.now = () => (clock.locked ? clock.epoch + clock.now : real.date());
 window.requestAnimationFrame = (run) => {
  if (!clock.locked) return real.frame(run);
  clock.frames.set(++clock.next, run);
  return clock.next;
 };
 window.cancelAnimationFrame = (id) => (clock.frames.delete(id) ? undefined : real.cancelFrame(id));
 const later = (every) => (run, ms = 0, ...rest) => {
  if (!clock.locked) return (every ? real.interval : real.timeout)(run, ms, ...rest);
  clock.timers.set(++clock.next, { at: clock.now + ms, every: every ? Math.max(ms, 1) : 0, run: () => run(...rest) });
  return clock.next;
 };
 window.setTimeout = later(false);
 window.setInterval = later(true);
 window.clearTimeout = (id) => (clock.timers.delete(id) ? undefined : real.clearTimeout(id));
 window.clearInterval = (id) => (clock.timers.delete(id) ? undefined : real.clearInterval(id));

 const copy = document.createElement("canvas");
 const channel = new MessageChannel();
 const pause = () => new Promise((resolve) => {
  channel.port1.onmessage = resolve;
  channel.port2.postMessage(0);
 });

 const clamp = (value) => Math.min(1, Math.max(0, value));
 // Lo que usan los planos para mover la cámara: tramos entre 0 y 1 con arranque y frenada suaves
 const kit = {
  clamp,
  ease: (value) => {
   const k = clamp(value);
   return k * k * k * (k * (k * 6 - 15) + 10);
  },
  mix: (from, to, k) => from.map((value, i) => value + (to[i] - value) * k),
 };

 window.__reel = {
  kit,
  // La escena ya tenía pedido su siguiente fotograma al reloj de verdad: hay que esperarlo para que el próximo lo pida aquí
  lock() {
   clock.now = real.now();
   clock.epoch = real.date() - clock.now;
   clock.locked = true;
   return new Promise((resolve) => real.frame(() => real.frame(resolve)));
  },
  // La escena solo pinta un fotograma por tarea: entre paso y paso hay que soltar el hilo
  pause,
  step(ms) {
   clock.now += ms;
   for (const [id, timer] of [...clock.timers].sort((a, b) => a[1].at - b[1].at)) {
    if (timer.at > clock.now || !clock.timers.has(id)) continue;
    if (timer.every) timer.at += timer.every;
    else clock.timers.delete(id);
    timer.run();
   }
   const frames = [...clock.frames.values()];
   clock.frames.clear();
   for (const run of frames) run(clock.now);
  },
  // El lienzo se copia en la misma tarea en la que se pinta: después, WebGPU ya lo ha entregado y saldría vacío
  async shoot(ms, quality) {
   this.step(ms);
   const canvas = document.querySelector(".experience canvas");
   copy.width = canvas.width;
   copy.height = canvas.height;
   copy.getContext("2d").drawImage(canvas, 0, 0);
   const blob = await new Promise((resolve) => copy.toBlob(resolve, "image/jpeg", quality));
   const bytes = new Uint8Array(await blob.arrayBuffer());
   let text = "";
   for (let i = 0; i < bytes.length; i += 0x8000) text += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
   return btoa(text);
  },
 };
})();

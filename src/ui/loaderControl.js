const STAGES = [
 { id: "code", upTo: 8, next: "Woody está buscando el camino…" },
 { id: "models", upTo: 18, next: "Encendiendo las estrellas…" },
 { id: "gpu", upTo: 26, next: "Colgando los farolillos…" },
 { id: "scene", upTo: 34, next: "Colgando los farolillos…" },
 { id: "shaders", upTo: 42, next: "Despertando el bosque…" },
 { id: "built", upTo: 62, next: "Preparando el aterrizaje…" },
 { id: "world", upTo: 100, next: "" },
];
const LAST = STAGES[STAGES.length - 1].id;

const done = new Set();
let target = 4;
let shown = 0;
let finished = false;
let onGone = null;
const element = () => document.getElementById("loader");

export function stage(id) {
 if (done.has(id)) return;
 done.add(id);
 performance.mark(`carga:${id}`);
 if (!STAGES.some((one) => one.id === id)) return;
 const furthest = STAGES.filter((one) => done.has(one.id)).pop();
 target = Math.max(target, furthest.upTo);
 const step = document.getElementById("loader-step");
 if (step && furthest.next) step.textContent = furthest.next;
 if (id === LAST) finished = true;
}

export function progress(fraction) {
 const from = STAGES[STAGES.length - 2].upTo;
 if (done.has(STAGES[STAGES.length - 2].id)) target = Math.max(target, from + (99 - from) * Math.min(1, fraction));
}

function tick() {
 const root = element();
 if (!root) return;
 shown = finished ? 100 : Math.min(target, shown + Math.max(0.6, (target - shown) * 0.2));
 document.getElementById("loader-number").textContent = String(Math.round(shown));
 document.getElementById("loader-bar").style.transform = `scaleX(${shown / 100})`;
 if (finished) {
  const step = document.getElementById("loader-step");
  if (step) step.textContent = "";
  root.classList.add("is-leaving");
  onGone?.();
  window.setTimeout(() => root.remove(), 800);
  return;
 }
 requestAnimationFrame(tick);
}
requestAnimationFrame(tick);

export const whenLoaderLeaves = (callback) => (onGone = callback);

export function dismissLoader() {
 finished = true;
}

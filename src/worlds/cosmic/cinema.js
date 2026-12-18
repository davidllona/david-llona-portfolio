import { isUnlocked } from "../../achievements/store";
import { emit } from "../../experience/state";

const SEEN_KEY = "autocine-cortos";
const WORLDS_DONE = ["explorador", "relojero", "energia-cosmica"];

// El programa del autocine: qué corto va y por dónde; «whole» dice si alguien lo está viendo desde un coche desde el principio.
// «credits» es el segundo de los créditos finales mientras se proyectan
export const cinema = { car: null, short: 0, time: 0, whole: false, credits: null, leave: null, watch: null, seen: new Set(load()) };

function load() {
 try {
  return JSON.parse(window.localStorage.getItem(SEEN_KEY) ?? "[]");
 } catch {
  return [];
 }
}

const announce = () => emit("cine", { car: cinema.car, short: cinema.short });

// Los créditos salen la primera vez que alguien se sienta con los tres mundos completados; si se baja antes del final, vuelven a salir
const creditsDue = () => WORLDS_DONE.every(isUnlocked) && !isUnlocked("fin");

// Al subir al coche el corto vuelve a empezar: nadie más lo está viendo
export function sitIn(car) {
 Object.assign(cinema, { car, time: 0, whole: true, credits: creditsDue() ? 0 : null });
 announce();
}
export function standUp() {
 Object.assign(cinema, { car: null, whole: false, credits: null });
 announce();
}
// Desde el panel de logros, con «Fin» ya conseguido: vuelven a empezar aunque no toque
export function playCredits() {
 cinema.credits = 0;
 announce();
}
export function endCredits() {
 Object.assign(cinema, { credits: null, time: 0, whole: cinema.car !== null });
 emit("secret", { id: "fin" });
 announce();
}

export function nextShort(count) {
 if (cinema.whole) {
  cinema.seen.add(cinema.short);
  try {
   window.localStorage.setItem(SEEN_KEY, JSON.stringify([...cinema.seen]));
  } catch {
  }
  if (cinema.seen.size >= count) emit("secret", { id: "sesion-completa" });
 }
 Object.assign(cinema, { short: (cinema.short + 1) % count, time: 0, whole: cinema.car !== null });
 announce();
}

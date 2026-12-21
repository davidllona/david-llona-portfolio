import { isUnlocked } from "../../achievements/store";
import { emit } from "../../experience/state";

const SEEN_KEY = "autocine-cortos";
const WORLDS_DONE = ["explorador", "relojero", "energia-cosmica"];

// El programa del autocine: qué corto va y por dónde; «whole» dice si alguien lo está viendo desde un coche desde el principio.
// «interval» es la cartela que anuncia el siguiente y «credits», el segundo de los créditos finales mientras se proyectan
export const cinema = { car: null, short: 0, time: 0, whole: false, interval: false, credits: null, leave: null, seen: new Set(load()) };

function load() {
 try {
  return JSON.parse(window.localStorage.getItem(SEEN_KEY) ?? "[]").filter((one) => typeof one === "string");
 } catch {
  return [];
 }
}

const announce = () => emit("cine", { car: cinema.car, short: cinema.short });

// Los créditos salen la primera vez que alguien se sienta con los tres mundos completados; si se baja antes del final, vuelven a salir
const creditsDue = () => WORLDS_DONE.every(isUnlocked) && !isUnlocked("fin");

// Al subir al coche el corto vuelve a empezar: nadie más lo está viendo
export function sitIn(car) {
 Object.assign(cinema, { car, time: 0, whole: true, interval: false, credits: creditsDue() ? 0 : null });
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
 Object.assign(cinema, { credits: null, time: 0, interval: false, whole: cinema.car !== null });
 emit("secret", { id: "fin" });
 announce();
}

export function endShort(id, count) {
 if (cinema.whole) {
  cinema.seen.add(id);
  try {
   window.localStorage.setItem(SEEN_KEY, JSON.stringify([...cinema.seen]));
  } catch {
  }
  if (cinema.seen.size >= count) emit("secret", { id: "sesion-completa" });
 }
 Object.assign(cinema, { interval: true, time: 0 });
}

export function nextShort(count) {
 Object.assign(cinema, { short: (cinema.short + 1) % count, interval: false, time: 0, whole: cinema.car !== null });
 announce();
}

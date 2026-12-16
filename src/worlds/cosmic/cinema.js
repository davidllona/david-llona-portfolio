import { emit } from "../../experience/state";

const SEEN_KEY = "autocine-cortos";

// El programa del autocine: qué corto va y por dónde; «whole» dice si alguien lo está viendo desde un coche desde el principio
export const cinema = { car: null, short: 0, time: 0, whole: false, leave: null, seen: new Set(load()) };

function load() {
 try {
  return JSON.parse(window.localStorage.getItem(SEEN_KEY) ?? "[]");
 } catch {
  return [];
 }
}

const announce = () => emit("cine", { car: cinema.car, short: cinema.short });

// Al subir al coche el corto vuelve a empezar: nadie más lo está viendo
export function sitIn(car) {
 Object.assign(cinema, { car, time: 0, whole: true });
 announce();
}
export function standUp() {
 Object.assign(cinema, { car: null, whole: false });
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

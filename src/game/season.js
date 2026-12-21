import { now, today } from "./clock.js";
import { override } from "./overrides.js";

// Fechas en [mes, día], las dos incluidas; si el fin cae antes que el inicio, la temporada cruza el cambio de año
export const SEASONS = [
 {
  id: "navidad",
  name: "Navidad",
  from: [12, 10],
  to: [1, 6],
  worlds: ["living", "twisted"],
  // Donde nieva la Navidad no se monta la estación: serían dos nieves y dos luces a la vez
  rules: ["living"],
  decor: { living: () => import("../worlds/living/christmas/Christmas") },
  music: ["navidad.mp3"],
 },
 {
  id: "halloween",
  name: "Halloween",
  from: [10, 25],
  to: [11, 2],
  worlds: ["living", "twisted", "cosmic"],
  decor: {
   living: () => import("../worlds/living/halloween/Halloween"),
   twisted: () => import("../worlds/twisted/halloween/Halloween"),
   cosmic: () => import("../worlds/cosmic/halloween/Halloween"),
  },
  // Lo que se pone Woody mientras dura, en cualquier mundo
  costume: () => import("../characters/GhostSheet"),
  // [música Halloween]: sin archivo todavía; va en public/musica/
  music: [],
 },
 // Alrededor de la gala de los premios de cine, que suele caer a primeros de marzo
 { id: "estreno", name: "Noche de estreno", from: [2, 25], to: [3, 15], worlds: ["cosmic"], decor: { cosmic: () => import("../worlds/cosmic/premiere/Premiere") }, music: [] },
];

const dayOf = (month, day) => month * 100 + day;

export function seasonOn(date) {
 const today = dayOf(date.getMonth() + 1, date.getDate());
 return (
  SEASONS.find(({ from, to }) => {
   const start = dayOf(...from), end = dayOf(...to);
   return start <= end ? today >= start && today <= end : today >= start || today <= end;
  }) ?? null
 );
}

// Las estaciones van aparte de los eventos: siempre hay una, y dura hasta que empieza la siguiente
export const STATIONS = [
 {
  id: "primavera",
  name: "Primavera",
  from: [3, 20],
  decor: {
   living: () => import("../worlds/living/seasons/Spring"),
   twisted: () => import("../worlds/twisted/seasons/Spring"),
   cosmic: () => import("../worlds/cosmic/seasons/Spring"),
  },
 },
 {
  id: "verano",
  name: "Verano",
  from: [6, 21],
  decor: {
   living: () => import("../worlds/living/seasons/Summer"),
   twisted: () => import("../worlds/twisted/seasons/Summer"),
   cosmic: () => import("../worlds/cosmic/seasons/Summer"),
  },
 },
 {
  id: "otono",
  name: "Otoño",
  from: [9, 22],
  decor: {
   living: () => import("../worlds/living/seasons/Autumn"),
   twisted: () => import("../worlds/twisted/seasons/Autumn"),
   cosmic: () => import("../worlds/cosmic/seasons/Autumn"),
  },
 },
 {
  id: "invierno",
  name: "Invierno",
  from: [12, 21],
  decor: {
   living: () => import("../worlds/living/seasons/Winter"),
   twisted: () => import("../worlds/twisted/seasons/Winter"),
   cosmic: () => import("../worlds/cosmic/seasons/Winter"),
  },
 },
];

export function stationOn(date) {
 const today = dayOf(date.getMonth() + 1, date.getDate());
 return STATIONS.findLast(({ from }) => today >= dayOf(...from)) ?? STATIONS.at(-1);
}

export const isNewYearsEve = (date) => date.getMonth() === 11 && date.getDate() === 31;

function pickSeason() {
 const forced = override("temporada");
 if (forced === "ninguna") return null;
 return SEASONS.find((one) => one.id === forced) ?? seasonOn(today());
}
export const season = pickSeason();
export const isHalloween = season?.id === "halloween";
export const seasonMusic = SEASONS.flatMap((one) => one.music);

export const station = STATIONS.find((one) => one.id === override("estacion")) ?? stationOn(today());

// Los decorados de un mundo: la estación y, encima, el evento. Cambian colores y materiales al cargarse, así que se piden antes de construirlo
export const loadDecor = (id) => {
 const event = season?.worlds.includes(id) ? season : null;
 const wanted = [event?.rules?.includes(id) ? null : station.decor[id], event?.decor[id]].filter(Boolean);
 return Promise.all(wanted.map((load) => load())).then((modules) => modules.map((module) => module.default));
};

const eve = override("nochevieja");
export const newYearsEve = eve === "1" || (eve !== "0" && season?.id === "navidad" && isNewYearsEve(today()));
// Se calcula al cargar: el brindis llega ya pasada la medianoche, cuando el año del reloj es el nuevo
export const nextYear = now().getFullYear() + 1;

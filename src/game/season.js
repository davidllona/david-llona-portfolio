// Fechas en [mes, día], las dos incluidas; si el fin cae antes que el inicio, la temporada cruza el cambio de año
export const SEASONS = [
 {
  id: "navidad",
  name: "Navidad",
  from: [12, 10],
  to: [1, 6],
  worlds: ["living", "twisted"],
  decor: { living: () => import("../worlds/living/christmas/Christmas") },
  music: ["navidad.mp3"],
 },
 { id: "halloween", name: "Halloween", from: [10, 25], to: [11, 2], worlds: [], decor: {}, music: [] },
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

export const isNewYearsEve = (date) => date.getMonth() === 11 && date.getDate() === 31;

const asked = (key) => (import.meta.env?.DEV && typeof window !== "undefined" ? new URLSearchParams(window.location.search).get(key) : null);

function pickSeason() {
 const forced = asked("temporada");
 if (forced === "ninguna") return null;
 return SEASONS.find((one) => one.id === forced) ?? seasonOn(new Date());
}

export const season = pickSeason();
export const seasonMusic = SEASONS.flatMap((one) => one.music);

const eve = asked("nochevieja");
export const newYearsEve = eve === "1" || (eve !== "0" && season?.id === "navidad" && isNewYearsEve(new Date()));
export const nextYear = () => new Date().getFullYear() + 1;

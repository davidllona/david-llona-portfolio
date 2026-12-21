import { SEASONS, isNewYearsEve, seasonOn, stationOn } from "../src/game/season.js";

const CASES = [
 [2026, 12, 9, null],
 [2026, 12, 10, "navidad"],
 [2026, 12, 24, "navidad"],
 [2026, 12, 31, "navidad"],
 [2027, 1, 1, "navidad"],
 [2027, 1, 6, "navidad"],
 [2027, 1, 7, null],
 [2027, 7, 15, null],
 [2028, 2, 29, "estreno"],
 [2032, 2, 29, "estreno"],
 [2024, 2, 29, "estreno"],
 [2027, 2, 24, null],
 [2027, 2, 25, "estreno"],
 [2027, 3, 7, "estreno"],
 [2027, 3, 15, "estreno"],
 [2027, 3, 16, null],
 [2031, 12, 10, "navidad"],
 [2099, 1, 6, "navidad"],
 [2024, 12, 9, null],
 [2026, 10, 24, null],
 [2026, 10, 25, "halloween"],
 [2026, 10, 31, "halloween"],
 [2026, 11, 1, "halloween"],
 [2026, 11, 2, "halloween"],
 [2026, 11, 3, null],
 [2028, 10, 25, "halloween"],
 [2026, 11, 30, null],
];

const EVES = [
 [2026, 12, 30, false],
 [2026, 12, 31, true],
 [2027, 1, 1, false],
 [2028, 12, 31, true],
 [2027, 11, 30, false],
 [2027, 10, 31, false],
];

const STATIONS = [
 [2027, 1, 1, "invierno"],
 [2027, 3, 19, "invierno"],
 [2027, 3, 20, "primavera"],
 [2027, 6, 20, "primavera"],
 [2027, 6, 21, "verano"],
 [2027, 9, 21, "verano"],
 [2027, 9, 22, "otono"],
 [2027, 12, 20, "otono"],
 [2027, 12, 21, "invierno"],
 [2028, 2, 29, "invierno"],
];

let failures = 0;
for (const [year, month, day, expected] of CASES) {
 for (const hour of [0, 23]) {
  const got = seasonOn(new Date(year, month - 1, day, hour, hour ? 59 : 0))?.id ?? null;
  if (got !== expected) failures += 1;
  console.log(`${got === expected ? "OK   " : "FALLO"} ${String(day).padStart(2, "0")}/${String(month).padStart(2, "0")}/${year} a las ${hour ? "23:59" : "00:00"}: ${got ?? "fuera de temporada"}`);
 }
}
for (const [year, month, day, expected] of EVES) {
 for (const hour of [0, 23]) {
  const got = isNewYearsEve(new Date(year, month - 1, day, hour, hour ? 59 : 0));
  if (got !== expected) failures += 1;
  console.log(`${got === expected ? "OK   " : "FALLO"} ${String(day).padStart(2, "0")}/${String(month).padStart(2, "0")}/${year} a las ${hour ? "23:59" : "00:00"}: ${got ? "Nochevieja" : "no es Nochevieja"}`);
 }
}
for (const [year, month, day, expected] of STATIONS) {
 const got = stationOn(new Date(year, month - 1, day)).id;
 if (got !== expected) failures += 1;
 console.log(`${got === expected ? "OK   " : "FALLO"} ${String(day).padStart(2, "0")}/${String(month).padStart(2, "0")}/${year}: ${got}`);
}
const halloween = SEASONS.find((one) => one.id === "halloween");
const everywhere = ["living", "twisted", "cosmic"].every((id) => halloween?.worlds.includes(id) && typeof halloween.decor[id] === "function");
if (!everywhere) failures += 1;
console.log(`${everywhere ? "OK   " : "FALLO"} Halloween decora los tres mundos`);
const premiere = SEASONS.find((one) => one.id === "estreno");
const onlyCosmic = premiere?.worlds.length === 1 && premiere.worlds[0] === "cosmic" && typeof premiere.decor.cosmic === "function";
if (!onlyCosmic) failures += 1;
console.log(`${onlyCosmic ? "OK   " : "FALLO"} La noche de estreno solo decora The Cosmic Lab`);
// Fuera de desarrollo la URL no fuerza la temporada: manda la fecha
globalThis.window = { location: { search: "?temporada=estreno" } };
const built = await import("../src/game/season.js?produccion");
const ignored = (built.season?.id ?? null) === (seasonOn(new Date())?.id ?? null);
if (!ignored) failures += 1;
console.log(`${ignored ? "OK   " : "FALLO"} En producción ?temporada=estreno no cambia la temporada`);
globalThis.window = { location: { search: "?debug=eventos&temporada=navidad&nochevieja=1&estacion=verano" } };
const seen = await import("../src/game/season.js?panel");
const { clock, startClock } = await import("../src/game/clock.js?panel");
const at = () => Math.round(clock().hour * 3600);
const forced = seen.season?.id === "navidad" && seen.newYearsEve && seen.station.id === "verano" && at() === 86370;
startClock();
await new Promise((resolve) => setTimeout(resolve, 1100));
const runs = at() === 86371;
if (!forced || !runs) failures += 1;
console.log(`${forced && runs ? "OK   " : "FALLO"} Con ?debug=eventos sí se fuerzan, y el reloj de Nochevieja espera en las 23:59:30 hasta que se aterriza`);
console.log(failures ? `${failures} FALLOS` : "Todo bien");
process.exit(failures ? 1 : 0);

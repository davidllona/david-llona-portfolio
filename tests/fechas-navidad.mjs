import { isChristmas, isNewYearsEve } from "../src/game/season.js";

const CASES = [
 [2026, 12, 9, false],
 [2026, 12, 10, true],
 [2026, 12, 24, true],
 [2026, 12, 31, true],
 [2027, 1, 1, true],
 [2027, 1, 6, true],
 [2027, 1, 7, false],
 [2027, 7, 15, false],
 [2028, 2, 29, false],
 [2032, 2, 29, false],
 [2024, 2, 29, false],
 [2031, 12, 10, true],
 [2099, 1, 6, true],
 [2024, 12, 9, false],
];

const EVES = [
 [2026, 12, 30, false],
 [2026, 12, 31, true],
 [2027, 1, 1, false],
 [2028, 12, 31, true],
 [2027, 11, 30, false],
 [2027, 10, 31, false],
];

let failures = 0;
for (const [year, month, day, expected] of CASES) {
 for (const hour of [0, 23]) {
  const got = isChristmas(new Date(year, month - 1, day, hour, hour ? 59 : 0));
  if (got !== expected) failures += 1;
  console.log(`${got === expected ? "OK   " : "FALLO"} ${String(day).padStart(2, "0")}/${String(month).padStart(2, "0")}/${year} a las ${hour ? "23:59" : "00:00"}: ${got ? "Navidad" : "fuera de temporada"}`);
 }
}
for (const [year, month, day, expected] of EVES) {
 for (const hour of [0, 23]) {
  const got = isNewYearsEve(new Date(year, month - 1, day, hour, hour ? 59 : 0));
  if (got !== expected) failures += 1;
  console.log(`${got === expected ? "OK   " : "FALLO"} ${String(day).padStart(2, "0")}/${String(month).padStart(2, "0")}/${year} a las ${hour ? "23:59" : "00:00"}: ${got ? "Nochevieja" : "no es Nochevieja"}`);
 }
}
console.log(failures ? `${failures} FALLOS` : "Todo bien");
process.exit(failures ? 1 : 0);

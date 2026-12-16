// Las cuatro máquinas de los recreativos, sin navegador: cada una juega sola con semilla fija y se comprueba que
// el estado no se rompe, la puntuación es un entero dentro del máximo, los sonidos existen y el dibujo no falla
import * as comehuesos from "../src/game/arcade/comehuesos.js";
import * as huesos from "../src/game/arcade/huesos.js";
import * as invasores from "../src/game/arcade/invasores.js";
import * as palo from "../src/game/arcade/palo.js";
import soundData from "../src/worlds/cosmic/soundData.json" with { type: "json" };

const STEPS = 30000, DT = 1 / 60;
const seeded = (seed) => () => {
 seed = (seed * 1103515245 + 12345) % 2147483648;
 return seed / 2147483648;
};
// Un lienzo que acepta cualquier orden y la olvida
const canvas = new Proxy({}, { get: (_, key) => (key === "measureText" ? () => ({ width: 1 }) : ["createLinearGradient", "createRadialGradient"].includes(key) ? () => ({ addColorStop() {} }) : () => {}), set: () => true });
const broken = (value, seen = new Set()) => {
 if (typeof value === "number") return !Number.isFinite(value);
 if (!value || typeof value !== "object" || seen.has(value)) return false;
 seen.add(value);
 return Object.values(value).some((one) => typeof one !== "function" && broken(one, seen));
};

let failures = 0;
const check = (ok, text) => {
 if (!ok) failures += 1;
 console.log(`${ok ? "OK   " : "FALLO"} ${text}`);
};
for (const game of [palo, invasores, comehuesos, huesos]) {
 const { GAME } = game;
 check(Object.values(GAME.sounds).every((name) => soundData[`8bit-${name}`]), `${GAME.title}: todos sus sonidos están en el pack`);
 for (const seed of [1, 7, 42]) {
  const state = game.createGame(seeded(seed));
  let ended = false, problem = null, time = 0;
  for (let i = 0; i < STEPS && !ended; i++) {
   time += DT;
   const happened = game.step(state, DT, game.autoplay(state, time));
   if (happened.some((name) => !GAME.sounds[name])) problem = `suceso sin sonido: ${happened.join(", ")}`;
   ended = happened.includes("fin");
   if (i % 20 === 0) game.draw(canvas, state, time);
   if (broken(state)) problem ??= `número roto en el paso ${i}`;
  }
  const score = state.score;
  check(!problem && Number.isInteger(score) && score >= 0 && score <= GAME.max, `${GAME.title} (semilla ${seed}): ${ended ? "acaba" : "sigue jugando"} con ${score} puntos${problem ? ` · ${problem}` : ""}`);
 }
}
if (failures) process.exitCode = 1;

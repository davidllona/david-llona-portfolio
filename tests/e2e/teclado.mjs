// Todos los menús sin tocar el ratón: node tests/e2e/teclado.mjs [carpeta/]
import { check, open, wait } from "./common.mjs";
import { installPilot, placeCar } from "./piloto.mjs";
import { PIT_GATE } from "../../src/worlds/cosmic/layout.js";
import { sampleAt } from "../../src/worlds/cosmic/circuit/track.js";

const folder = process.argv.slice(2).find((one) => one.includes("/"));
const t = await open({ query: "?world=cosmic" });
const shot = (name) => folder && t.page.screenshot({ path: `${folder}${name}.jpg`, type: "jpeg", quality: 84 });
const press = async (...keys) => {
 for (const key of keys) {
  await t.page.keyboard.press(key);
  await wait(220);
 }
};
const focused = () => t.evaluate(() => (document.activeElement === document.body ? "" : (document.activeElement.getAttribute("aria-label") ?? document.activeElement.textContent).trim()));
const has = async (selector) => Boolean(await t.page.$(selector));
const paused = () => t.evaluate(() => Boolean(document.querySelector(".overlay:not(.overlay--hidden)")));
const race = () => t.evaluate(async () => {
 const { race } = await import("/src/worlds/cosmic/circuit/state.js");
 return { driving: race.driving, paused: race.paused, stage: race.hud.stage };
});
const send = (type, detail) => t.evaluate(async ([type, detail]) => (await import("/src/experience/state.js")).emit(type, detail), [type, detail]);

// La portada
await t.page.waitForFunction(() => document.querySelector(".intro__land:not([disabled])"), { timeout: 60000 });
await wait(2500);
await press("ArrowDown", "ArrowDown");
if ((await focused()) !== "Ver controles") await press("ArrowRight");
check((await focused()).includes("controles"), `en la portada las flechas llegan a los controles («${await focused()}»)`);
await press("Space");
check(await has("#intro-controles"), "y el Espacio los abre");
await press("ArrowUp", "ArrowLeft");
await t.page.evaluate(() => document.activeElement.blur());
await press("Enter");
await t.enter().catch(() => {});
check(!(await paused()), "Intro aterriza");

// La pausa del porfolio
await press("Escape");
await wait(500);
check(await paused(), "Esc abre la pausa");
await shot("pausa");
await press("Escape");
await wait(500);
check(!(await paused()), "y otra vez Esc la cierra");
await press("Escape");
await wait(500);
await press("Space");
await wait(500);
check(!(await paused()), "el Espacio también sigue");

// El menú de Woody
await press("KeyG");
const first = await focused();
await press("ArrowDown");
const second = await focused();
check(first !== "" && second !== "" && first !== second, `el menú de Woody se recorre con las flechas («${first}» → «${second}»)`);
await shot("woody");
await press("ArrowUp", "ArrowUp");
check((await focused()) !== first && (await focused()) !== "", `y da la vuelta por arriba («${await focused()}»)`);
await press("Escape");
check(!(await has(".woody-menu__list")) && !(await paused()), "Esc lo cierra sin abrir la pausa");

// Los logros, que tienen más texto que botones
await press("KeyL");
check(await has(".achievements"), "la L abre los logros");
const top = () => t.evaluate(() => document.querySelector(".sheet__scroll").scrollTop);
check(!(await t.evaluate(() => document.activeElement.matches(".sheet__close"))), "al abrirse, el botón de cerrar no sale marcado");
await press("ArrowDown", "ArrowDown", "ArrowDown");
await wait(400);
const low = await top();
check(low > 200, `las flechas los hacen subir y bajar (${low.toFixed(0)} px)`);
await press("Escape");
check(!(await has(".achievements")) && !(await paused()), "Esc los cierra");

// Una carta con enlaces
await t.evaluate(() => window.__world.section("Contacto"));
await wait(1600);
check(!(await t.evaluate(() => document.activeElement.matches(".modal__close"))), "al abrirse una carta, la X no sale marcada");
const card = [];
for (let i = 0; i < 3; i++) {
 await press("ArrowDown");
 card.push(await focused());
}
check(new Set(card).size > 2, `las cartas se recorren con las flechas (${[...new Set(card)].slice(0, 4).join(" · ")})`);
await press("Escape");
await wait(500);

// Los recreativos
await send("arcade", { type: "open", id: "invasores" });
await wait(500);
const start = await focused();
await press("ArrowRight");
const ranking = await focused();
await press("Enter");
check(start.length > 0 && ranking !== start && (await has(".score-top, .score-top__wait")), `en la recreativa «${start}» y «${ranking}» van con flechas e Intro`);
await press("Space");
await wait(300);
await press("Space");
await wait(500);
check(!(await has(".arcade__overlay")), "y el Espacio vuelve y empieza la partida");
await press("Escape");
await wait(400);

// Del coche del autocine se baja con Esc, sin que salga la pausa
await send("credits", {});
await wait(900);
const seated = await has(".cinema__button--leave");
await press("Escape");
await wait(900);
check(seated && !(await has(".cinema__button--leave")) && !(await paused()), "en el autocine, Esc baja del coche");

// La carrera: la pausa entera con el teclado
await installPilot(t);
await t.put(PIT_GATE.x, PIT_GATE.z, { settle: 1200 });
await t.page.waitForFunction(async () => Boolean((await import("/src/worlds/cosmic/circuit/state.js")).race.enter), { timeout: 30000 });
await t.evaluate(async () => (await import("/src/worlds/cosmic/circuit/state.js")).race.enter());
await t.page.waitForFunction(async () => (await import("/src/worlds/cosmic/circuit/state.js")).race.hud.stage === "racing", { timeout: 15000 });
await press("Escape");
check((await race()).paused && (await focused()).startsWith("Seguir"), "en la carrera, Esc abre la pausa sobre «Seguir»");
await press("ArrowDown", "KeyS");
check((await focused()) === "Salir del circuito", "las flechas y la S bajan hasta «Salir del circuito»");
await shot("carrera-pausa");
await press("KeyW", "Space");
await wait(400);
check((await race()).stage === "lights" && !(await race()).paused, "el Espacio elige «Reiniciar»");
await t.page.waitForFunction(async () => (await import("/src/worlds/cosmic/circuit/state.js")).race.hud.stage === "racing", { timeout: 15000 });

// Y la meta, con la tecla de acelerar todavía pulsada
const line = sampleAt(-12);
await placeCar(t, { x: line.x, z: line.z, heading: line.heading, speed: 25 });
await t.evaluate(async () => {
 const { CHECKPOINTS } = await import("/src/worlds/cosmic/circuit/track.js");
 Object.assign(window.__world.circuit.run.laps.run, { lap: 3, next: CHECKPOINTS.length * 3, hint: null });
});
await t.page.keyboard.down("KeyW");
await t.page.waitForFunction(() => document.querySelector(".circuit__result"), { timeout: 10000 });
for (let i = 0; i < 5; i++) await t.page.keyboard.down("KeyW");
await press("Space");
await wait(600);
check((await race()).stage === "done" && (await focused()) === "Otra vez", "al cruzar la meta, lo que ya se venía pulsando no elige nada y queda en «Otra vez»");
await t.page.keyboard.up("KeyW");
await shot("carrera-meta");
await press("ArrowRight");
check((await focused()).startsWith("Salir"), "la flecha pasa a «Salir»");
await press("ArrowUp");
if ((await t.evaluate(() => document.activeElement.tagName)) !== "INPUT") await press("ArrowLeft");
check((await t.evaluate(() => document.activeElement.id)) === "score-name", "y hacia arriba se llega al nombre");
await t.page.keyboard.type("Rrq a");
check((await t.evaluate(() => document.activeElement.value)).endsWith("Rrq a"), "en el nombre se escriben hasta las letras de la carrera y el espacio");
await t.evaluate(async () => {
 const { circuitBoard } = await import("/src/game/scores.js"), { emit } = await import("/src/experience/state.js");
 const result = await circuitBoard.saveScore("Rayo", 80080);
 emit(circuitBoard.channel, { type: "saved", mode: result.mode, place: result.rows.findIndex((row) => row.name === "Rayo"), game: circuitBoard.id });
});
await wait(300);
check((await t.evaluate(() => document.querySelector(".circuit__table .is-new")?.textContent ?? "")).endsWith("Rayo1:20.08"), "al guardar, el tiempo entra resaltado en la tabla y sin redondear");
check((await focused()) === "Otra vez", "y se vuelve a «Otra vez»");
await wait(600);
await press("ArrowRight");
await press("Enter");
await wait(900);
check(!(await race()).driving && !(await paused()), "Intro en «Salir» deja la carrera");
await t.done();

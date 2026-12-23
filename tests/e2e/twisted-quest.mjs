import { open, check, wait } from "./common.mjs";
import { TALE_CARDS } from "../../src/content/cards.js";
import { CLOCK, FUTURE, STOPS, STOP_ORDER, STORY, TIMELINE } from "../../src/content/twisted.js";
import { QUEST_STOPS, TELESCOPE, TOWER_DOOR } from "../../src/worlds/twisted/layout.js";

const t = await open({ query: "?world=twisted" });
await t.enter();
await wait(800);
await t.evaluate(() => {
 const pipelines = window.__world.renderer._pipelines;
 window.__hot = [];
 const create = pipelines._getRenderPipeline.bind(pipelines);
 pipelines._getRenderPipeline = (renderObject, ...rest) => {
  window.__hot.push(`${renderObject.material.type} · ${renderObject.object.type}${renderObject.object.name ? ` «${renderObject.object.name}»` : ""}`);
  return create(renderObject, ...rest);
 };
});
const clock = () => t.evaluate(() => window.__world.towerClock);
const counter = async () => ((await t.text(".quick__gears")) ?? "").replace(/\s+/g, " ").trim();
const gearsSeen = () =>
 t.evaluate(() => {
  let seen = 0;
  window.__world.scene.traverse((node) => node.name === "engranaje" && node.visible && node.scale.x > 0.05 && seen++);
  return seen;
 });
const modal = () =>
 t.evaluate(() => {
  const card = document.querySelector(".modal__card");
  if (!card) return null;
  return {
   eyebrow: card.querySelector(".modal__eyebrow")?.textContent ?? null,
   subtitle: card.querySelector(".colgante__subtitle")?.textContent ?? null,
   gear: card.querySelector(".colgante__gear text")?.textContent ?? null,
   next: card.querySelector(".modal__guide, .modal__voyage")?.textContent.trim() ?? null,
   object: [...card.classList].find((name) => name.startsWith("card--"))?.slice(6),
   photos: card.querySelectorAll(".colgante__polaroid").length,
   steps: card.querySelectorAll(".proceso__step").length,
   title: card.querySelector(".modal__title")?.textContent ?? null,
   text: [...card.querySelectorAll(".modal__text")].map((one) => one.textContent),
   timeline: [...card.querySelectorAll(".modal__timeline > li")].map((one) => [one.querySelector("b").textContent, one.querySelector("span").textContent, [...one.querySelectorAll(".modal__tools li")].map((tool) => tool.textContent)]),
   soon: card.querySelector(".modal__soon") ? { text: card.querySelector(".modal__soon").textContent.replace(/\s+/g, " ").trim(), disabled: card.querySelector(".modal__soon").disabled } : null,
   voyage: card.querySelector(".modal__voyage") ? { text: card.querySelector(".modal__voyage").textContent.replace(/\s+/g, " ").replace("→", "").trim(), disabled: card.querySelector(".modal__voyage").disabled } : null,
  };
 });
const close = async () => {
 await t.page.keyboard.press("Escape");
 await wait(700);
};

let state = await clock();
const stoppedAngle = ((10 + 10 / 60) / 12) * Math.PI * 2;
check(!state.running && state.level < 0.01 && state.cogs === 0, `al llegar el reloj está parado: esferas a media luz y ningún engranaje en la fachada (nivel ${state.level.toFixed(2)})`);
check(Math.abs(state.hourAngle - stoppedAngle) < 0.01, `las agujas están quietas en las diez y diez, no en la hora real (${((state.hourAngle / (Math.PI * 2)) * 12).toFixed(2)} h)`);
await wait(1200);
check(Math.abs((await clock()).minuteAngle - state.minuteAngle) < 1e-6, "y no se mueven");
check((await counter()) === `${CLOCK.counter} 0/3`, `el contador, junto a los logros: «${await counter()}»`);
check((await gearsSeen()) === 3, `hay tres engranajes a la vista, uno ante cada parada (${await gearsSeen()})`);

const props = await t.evaluate(() => {
 const names = {};
 window.__world.scene.traverse((node) => node.name && (names[node.name] = (names[node.name] ?? 0) + 1));
 return { names, stops: window.__world.stops };
});
const expected = ["tablón de notas", "notas del tablón", "mesa de bocetos", "estantería", "cama de Woody", "hueco de Woody", "retrato de Woody", "mapa con chinchetas", "maleta", "farolillo de papel"];
check(expected.every((name) => props.names[name] === 1), `cada parada tiene su detalle: ${expected.filter((name) => props.names[name] === 1).join(", ")}`);
check(props.stops.notes === 0 && props.stops.lantern < 0.01 && props.stops.scope < 0.01, "al llegar las notas están revueltas, el farolillo de papel apagado y el telescopio sin usar");
check(props.names["foto de Woody"] === 1, "el marco de la casita lleva la foto de Woody");

await t.put(TOWER_DOOR.x, TOWER_DOOR.z + 0.4, { settle: 1200 });
check((await t.hint()) === CLOCK.doorMissing(0, 3), `la puerta de la torre avisa: «${await t.hint()}»`);
await t.page.keyboard.press("KeyE");
await wait(600);
check((await t.toasts()).includes(CLOCK.missing(3)) && !(await clock()).running && !(await modal()), `sin engranajes no arranca: «${(await t.toasts()).join(" · ")}»`);

let have = 0;
for (const id of STOP_ORDER) {
 const spot = QUEST_STOPS[id], text = STOPS[id];
 await t.put(spot.x, spot.z, { settle: 1100 });
 const hint = await t.hint();
 await t.page.keyboard.press("KeyE");
 await t.page.waitForSelector(".modal__card", { timeout: 5000 }).catch(() => {});
 const card = await modal();
 const sameText = card && card.text.length === text.paragraphs.length && card.text.every((line, i) => line === text.paragraphs[i]);
 check(hint === text.hint && card?.title === text.title && sameText, `${text.place}: la E («${hint}») abre «${card?.title}» con su texto tal cual (${card?.text.length} párrafos)`);
 check(card?.object === "colgante" && card.photos === (text.steps ? 0 : TALE_CARDS[id].photos.filter(Boolean).length) && card.steps === (text.steps?.length ?? 0) && card.gear === `${have + 1}/3` && card.next === (text.go ?? CLOCK.next) && card.subtitle === (TALE_CARDS[id].subtitle ?? text.place), `   es un cartel colgante con ${text.steps ? `su esquema en 3D (${card?.steps} pasos)` : `sus ${card?.photos} polaroids`}, su engranaje, que dice lo que dirá el contador («${card?.gear}»), y el botón «${card?.next}»`);
 const before = await t.evaluate(() => window.__world.quest.count());
 await close();
 have += 1;
 const now = await t.evaluate((id) => ({ count: window.__world.quest.count(), has: window.__world.quest.has(id) }), id);
 check(before === have - 1 && now.count === have && now.has, `al cerrar el panel se gana su engranaje (${now.count}/3)`);
 check((await t.toasts()).includes(CLOCK.gear(have, 3)) && (await counter()) === `${CLOCK.counter} ${have}/3`, `aviso «${CLOCK.gear(have, 3)}» y contador «${await counter()}»`);
 if (id === "alquimista") check((await t.evaluate(() => window.__world.stops.notes)) > 0.99, "al usarla, las notas del tablón han volado y están ordenadas en columnas");
 if (id === "invernadero") check((await t.evaluate(() => window.__world.stops.lantern)) > 0.9, "al usarla, el farolillo de papel se ha encendido");
 if (id === "casita") {
  await wait(7500);
  const dog = await t.woody();
  const hollow = await t.evaluate(() => window.__world.woody.post);
  check(dog.posture === "lie" && hollow && Math.hypot(dog.x - hollow.x, dog.z - hollow.z) < 0.9, `junto a la casita Woody se tumba en su hueco del suelo, no en la cama (postura: ${dog.posture})`);
 }
}
await wait(900);
check((await gearsSeen()) === 0, `los engranajes recogidos ya no flotan ante las paradas (${await gearsSeen()})`);
await t.put(QUEST_STOPS.casita.x, QUEST_STOPS.casita.z, { settle: 900 });
await t.page.keyboard.press("KeyE");
await t.page.waitForSelector(".modal__card", { timeout: 5000 }).catch(() => {});
await close();
check((await t.evaluate(() => window.__world.quest.count())) === 3, "repetir una parada no suma engranajes");
const saved = await t.evaluate(() => JSON.parse(window.localStorage.getItem("luna-reloj") ?? "null"));
check(saved?.gears?.length === 3 && saved.running === false, `el progreso se guarda en la visita: ${saved?.gears?.join(", ")}`);
check((await t.evaluate(() => JSON.parse(window.localStorage.getItem("planeta-logros") ?? "{}").unlocked?.["tres-engranajes"])) > 0, "logro «Tres engranajes» conseguido");

const chimes = () => t.evaluate(() => window.__world.audio.sampled.campanada ?? 0);
const rung = await chimes();
await t.put(TOWER_DOOR.x, TOWER_DOOR.z + 0.4, { settle: 1200 });
check((await t.hint()) === CLOCK.doorReady, `con los tres, la puerta ofrece «${await t.hint()}»`);
await t.page.keyboard.press("KeyE");
await wait(1500);
state = await clock();
check(state.running && state.sequence > 1 && state.sequence < 3 && state.cogs >= 2 && state.level < 0.01, `secuencia en marcha: a los ${state.sequence.toFixed(1)} s ya han encajado ${state.cogs} engranajes y las esferas siguen apagadas`);
await t.page.keyboard.press("KeyW");
check(!(await modal()), "mientras dura no se abre nada");
await wait(2600);
state = await clock();
check(state.cogs === 3 && state.level > 0.3 && state.level < 1, `a los ${state.sequence.toFixed(1)} s están los tres y las esferas se van encendiendo (nivel ${state.level.toFixed(2)})`);
await t.page.waitForSelector(".modal__card", { timeout: 8000 }).catch(() => {});
let card = await modal();
check(card?.title === TIMELINE.title && card.timeline.length === TIMELINE.milestones.length && card.timeline.every(([when, what], i) => when === TIMELINE.milestones[i].name && what === TIMELINE.milestones[i].what), `al acabar se abre «${card?.title}» con sus ${card?.timeline.length} hitos: ${card?.timeline.map(([when]) => when).join(" · ")}`);
check(card?.timeline.every(([, , tools], i) => tools.join() === TIMELINE.milestones[i].tools.join()), `cada hito lleva sus herramientas: ${card?.timeline.map(([, , tools]) => tools.length).join(" · ")}`);
state = await clock();
check(state.running && state.level > 0.99 && Math.abs(state.hour - 12) < 0.05 && Math.abs((state.minuteAngle % (Math.PI * 2)) - (state.hour % 1) * Math.PI * 2) < 0.03, `el reloj anda y marca la hora del visitante (${state.hour.toFixed(2)} h; esferas al ${Math.round(state.level * 100)} %)`);
await wait(7000);
check((await chimes()) - rung === 4, `al arrancar suenan cuatro campanadas (${(await chimes()) - rung})`);
check((await t.evaluate(() => JSON.parse(window.localStorage.getItem("planeta-logros") ?? "{}").unlocked?.relojero)) > 0, "logro «Relojero» conseguido");
await close();
check((await t.hint()) === CLOCK.doorRunning, `después, la puerta abre «${await t.hint()}» cuando se quiera`);
check((await t.evaluate(() => JSON.parse(window.localStorage.getItem("luna-reloj")).running)) === true, "y queda guardado que el reloj anda");

await t.put(TELESCOPE.x, TELESCOPE.z, { settle: 1400 });
const lastHint = await t.hint();
await t.page.keyboard.press("KeyE");
await wait(1300);
check((await t.evaluate(() => window.__world.stops.scope)) > 0.8 && !(await modal()), "con la E se mira por el telescopio un instante (The Cosmic Lab, en un círculo) antes de abrirse el panel");
await t.page.waitForSelector(".modal__card", { timeout: 9000 }).catch(() => {});
card = await modal();
check(lastHint === FUTURE.hint && card?.title === FUTURE.title && card.text.join("|") === FUTURE.paragraphs.join("|"), `observatorio: «${card?.title}» con su texto`);
check(card?.voyage && !card.voyage.disabled && !card.soon && card.voyage.text === FUTURE.go, `el botón del final ya funciona: «${card?.voyage?.text}»`);
await close();

await t.evaluate(() => window.__world.section("Sobre mí"));
await wait(600);
const about = await t.evaluate(() => {
 const sheet = document.querySelector(".sheet .about");
 return sheet ? { titles: [...sheet.querySelectorAll(".about__title")].map((one) => one.textContent), text: sheet.textContent, walk: Boolean(sheet.querySelector(".about__walk button")) } : null;
});
const all = [...STORY.paragraphs, ...STOP_ORDER.flatMap((id) => STOPS[id].paragraphs), ...TIMELINE.milestones.flatMap(({ when, name, what }) => [when, name, what].filter(Boolean)), ...FUTURE.paragraphs];
check(about && all.every((line) => about.text.includes(line)) && about.walk, `el botón «Sobre mí» abre un panel con todo: ${about?.titles.join(" · ")} (${all.length} textos, tal cual)`);
check((await t.woody()).mode !== "guide", "y leerlo no pone a Woody a guiar");
await t.page.keyboard.press("Escape");
await wait(500);

const hot = await t.evaluate(() => [...new Set(window.__hot)]);
check(hot.length === 0, `0 pipelines en caliente en todo el juego${hot.length ? ": " + hot.join(", ") : ""}`);

await t.evaluate(() => sessionStorage.setItem("e2e-conservar", "1"));
await t.page.reload({ waitUntil: "load" });
await t.page.waitForFunction(() => !document.querySelector("#loader"), { timeout: 90000 });
await t.page.waitForFunction(() => { const enter = document.querySelector(".overlay__enter"); return !enter || !enter.disabled; }, { timeout: 90000 });
await t.enter();
await wait(1500);
state = await clock();
check(state.running && state.level > 0.99 && state.cogs === 3 && (await counter()) === `${CLOCK.counter} 3/3` && (await gearsSeen()) === 0, `tras recargar el reloj sigue en marcha y el contador en «${await counter()}»`);
const safe = await t.evaluate(() => {
 const original = Storage.prototype.setItem;
 Storage.prototype.setItem = () => { throw new Error("almacenamiento lleno"); };
 try {
  window.__world.quest.reset();
  const got = window.__world.quest.collect("casita");
  return { got, count: window.__world.quest.count() };
 } catch (error) {
  return { error: String(error) };
 } finally {
  Storage.prototype.setItem = original;
 }
});
check(safe.got === true && safe.count === 1, `con el almacenamiento roto el juego sigue (en memoria): ${JSON.stringify(safe)}`);

await t.put(TELESCOPE.x, TELESCOPE.z, { settle: 1400 });
await t.page.keyboard.press("KeyE");
await t.page.waitForSelector(".modal__voyage", { timeout: 9000 }).catch(() => {});
await t.evaluate(() => document.querySelector(".modal__voyage")?.click());
const reach = async (test, timeout) => {
 const from = Date.now();
 while (Date.now() - from < timeout) {
  if (await t.evaluate(test)) return true;
  await wait(200);
 }
 return false;
};
check(await reach(() => ["igniting", "ascending"].includes(window.__world.ship.flight.phase), 6000), "al pulsarlo, la nave despega sola");
check(await reach(() => window.__world.world().id === "cosmic" && window.__world.voyage.phase === "idle" && !window.__world.player.hidden, 120000), "y se llega a The Cosmic Lab: se aterriza y el astronauta sale");
await t.done();

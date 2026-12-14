import { open, check, wait } from "./common.mjs";
import { DANDELIONS, OBSERVATORY, PROJECT_CABINS, SCOREBOARD, grassAmount } from "../../src/worlds/living/layout.js";
import { SOLIDS } from "../../src/worlds/living/solids.js";

const centre = (solid) => (solid.poly ? [solid.poly.reduce((s, p) => s + p[0], 0) / solid.poly.length, solid.poly.reduce((s, p) => s + p[1], 0) / solid.poly.length] : [solid.x, solid.z]);
const grassy = SOLIDS.filter((solid) => grassAmount(...centre(solid)) > 0);
check(grassy.length === 0, `no crece hierba dentro de ningún obstáculo horneado (${grassy.length} de ${SOLIDS.length})`);

const t = await open();
await t.enter();
const unlocked = (id) => t.evaluate((id) => Boolean(JSON.parse(localStorage.getItem("planeta-logros") ?? "{}").unlocked?.[id]), id);

await t.put(SCOREBOARD.x, SCOREBOARD.z, { withWoody: false, settle: 600 });
const { x: bx, z: bz } = await t.pos();
check(Math.hypot(bx - SCOREBOARD.x, bz - SCOREBOARD.z) > 0.3, `el marcador del fútbol no se atraviesa: echa al jugador (${Math.hypot(bx - SCOREBOARD.x, bz - SCOREBOARD.z).toFixed(2)} m)`);

const emblems = await t.evaluate(() => {
 const names = [];
 window.__world.scene.traverse((node) => node.name.startsWith("emblema de «") && names.push(node.name));
 return names;
});
check(emblems.length === PROJECT_CABINS.length, `cada caseta tiene su emblema (${emblems.join(", ")})`);

const flower = DANDELIONS[0];
await t.put(flower.x - 1.7, flower.z - 0.1, { withWoody: false, settle: 700 });
check(/diente de león/.test((await t.hint()) ?? ""), `junto al diente de león: «${await t.hint()}»`);
await t.page.keyboard.press("KeyE");
await wait(150);
const blown = await t.evaluate(() => window.__world.dandelions.flowers.filter((one) => one.bare > 0).length);
await wait(1600);
const spread = await t.evaluate(() => window.__world.dandelions.flowers.filter((one) => one.bare > 0).length);
const seeds = await t.evaluate(() => window.__world.scene.getObjectByName("vilanos").count);
check(blown === 1 && spread > 1 && seeds > 0, `soplar uno suelta vilanos (${seeds}) que deshacen los de al lado (${blown} → ${spread})`);
await t.shot("mundo1-vilanos");

await t.put(OBSERVATORY.x, OBSERVATORY.z + 3, { withWoody: false, settle: 500 });
await t.page.keyboard.press("KeyE");
await t.page.waitForSelector(".telescope__lens", { timeout: 4000 }).catch(() => {});
await t.page.click(".telescope__target[aria-label='La luna']");
for (let i = 0; i < 2; i++) await t.page.click(".telescope__arrow[aria-label='Mirar a la derecha']");
await wait(200);
await t.page.click(".telescope__target[aria-label='The Twisted Moon']");
for (let i = 0; i < 3; i++) await t.page.click(".telescope__arrow[aria-label='Mirar a la derecha']");
await wait(200);
for (let i = 0; i < 7; i++) {
 await t.page.click(".stargaze__star--next");
 await wait(60);
}
await t.page.click(".telescope__arrow[aria-label='Mirar a la derecha']");
await wait(200);
await t.page.click(".telescope__target[aria-label='The Cosmic Lab']");
await wait(300);
check(/4\/4/.test(await t.text(".telescope__found")) && (await unlocked("astronomo")), `el telescopio: luna, los dos mundos y la Osa Mayor dan «Astrónomo» (${await t.text(".telescope__found")})`);
await t.shot("mundo1-telescopio");
await t.page.keyboard.press("Escape");
await wait(400);

await t.evaluate(() => window.__world.bench.sit());
await wait(2500);
await t.evaluate(() => (window.__world.bench.state.idle = 30));
await wait(1500);
const asleep = await t.evaluate(() => window.__world.player.asleep);
const snores = await t.evaluate(() => {
 let count = 0;
 window.__world.scene.traverse((node) => node.name === "ronquido" && node.visible && (count += 1));
 return count;
});
check(asleep && snores > 0 && (await t.evaluate(() => document.documentElement.dataset.momento)) === "night", `en el banco le entra el sueño: anochece y ronca (${snores} zetas)`);
await t.shot("mundo1-siesta");
await t.evaluate(() => window.__world.bench.stand());
await wait(900);
const still = await t.evaluate(() => window.__world.bench.state.busy);
check(still && (await t.toasts()).some((text) => /minutitos/.test(text)), "al levantarse remolonea: «Cinco minutitos más…»");
await wait(4500);
check(!(await t.evaluate(() => window.__world.bench.state.busy)) && (await t.evaluate(() => document.documentElement.dataset.momento)) === "day", "y se levanta despacio, de vuelta al día");
await t.done();

import { check, open, wait } from "./common.mjs";
import { BASKET, COURT, TREEHOUSE, TROPHIES } from "../../src/worlds/living/layout.js";
import { ACHIEVEMENTS } from "../../src/achievements/list.js";

let t = await open({ viewport: { width: 1440, height: 900 } });
await t.enter();
await wait(800);

const ship = await t.evaluate(() => {
 const out = { meshes: 0, bent: [] };
 window.__world.ship.body.traverse((node) => {
  if (!node.isMesh) return;
  out.meshes += 1;
  for (const material of [].concat(node.material)) if (!material.userData?.flat) out.bent.push(node.name || node.geometry.type);
 });
 return out;
});
check(ship.meshes > 10 && ship.bent.length === 0, `la nave entera va rígida, llama incluida: ${ship.meshes} mallas, ${ship.bent.length} que se curvarían con el planeta ${ship.bent.slice(0, 4).join(", ")}`);

const stage = await t.evaluate(() => {
 const names = {};
 window.__world.scene.traverse((node) => node.name && (names[node.name] = node.isInstancedMesh ? node.count : 1));
 return { stage: names["escenario de los logros"], medals: names["medallas"], board: names["tablón de los logros"], gold: window.__world.trophies?.gold, total: window.__world.trophies?.total };
});
check(stage.stage === 1 && stage.board === 1 && stage.medals === ACHIEVEMENTS.length && stage.total === ACHIEVEMENTS.length, `hay un escenario de logros con su tablón y ${stage.medals} medallas`);
await t.put(TROPHIES.x - 0.4, TROPHIES.z + 3.2, { settle: 1200 });
check((await t.hint()) === "Ver los logros", `ante el escenario se ofrece «${await t.hint()}»`);
const saved = await t.evaluate(() => Object.keys(JSON.parse(localStorage.getItem("planeta-logros") ?? "{}").unlocked ?? {}).length);
check((await t.evaluate(() => window.__world.trophies.gold)) === saved && saved >= 1, `las medallas doradas son las conseguidas (${saved}: ya están los primeros pasos)`);
await t.page.keyboard.press("KeyE");
await wait(900);
check((await t.evaluate(() => document.querySelectorAll(".achievements li, .achievements > *").length)) >= 24, "con la E se abre la vitrina con todos los logros");
await t.page.keyboard.press("Escape");
await wait(700);

await t.put(TREEHOUSE.x + 3.6, TREEHOUSE.z + 2.2, { settle: 1200 });
check((await t.hint()) === "Sentarse en el banco", `junto al banco se ofrece «${await t.hint()}»`);
const approachHeight = await t.evaluate(() => window.__world.camera.position.y);
await t.page.keyboard.press("KeyE");
await wait(4200);
let seat = await t.evaluate(() => ({ seated: window.__world.player.seated, clip: window.__world.astroClip(), hint: window.__world.ui3d.hint?.text, frozen: window.__world.player.frozen }));
check(seat.seated && seat.clip === "Astro_SitIdle" && seat.hint === "Levantarse", `con la E se sienta (${seat.clip}) y el aviso pasa a «${seat.hint}»`);
const woodyNear = await t.evaluate(() => Math.hypot(window.__world.woody.position.x - window.__world.player.position.x, window.__world.woody.position.z - window.__world.player.position.z));
check(woodyNear < 3.2, `Woody se viene al banco (a ${woodyNear.toFixed(1)} m)`);
const benchView = await t.evaluate(() => ({ y: window.__world.camera.position.y, distance: window.__world.rig.distance, focus: window.__world.rig.focus }));
check(benchView.focus && benchView.distance < 1 && benchView.y < approachHeight - 2, "al sentarse, la cámara baja y se acerca al banco");
await t.shot("casa-del-arbol-sentado");
await t.hold("KeyD", 700);
await wait(1500);
seat = await t.evaluate(() => ({ seated: window.__world.player.seated, frozen: window.__world.player.frozen }));
check(!seat.seated && !seat.frozen, "al querer andar se levanta y vuelve a moverse");
check(await t.evaluate(() => window.__world.rig.focus === null && window.__world.rig.distance === 1), "al levantarse, la cámara vuelve a seguir al astronauta");

await t.put(BASKET.ballStand.x + 0.9, BASKET.ballStand.z + 0.6, { settle: 600 });
await t.page.keyboard.press("KeyE");
await wait(500);
await t.put(BASKET.center.x - 1.5, BASKET.center.z + 0.5, { settle: 200 });
await t.evaluate((x, z) => window.__world.woody.position.set(x, 0, z), BASKET.center.x + 0.4, BASKET.center.z - 0.6);
await wait(800);
const bounce = await t.evaluate(
 () =>
  new Promise((resolve) => {
   const w = window.__world, samples = [], start = performance.now();
   const look = () => {
    const hand = w.dribbleHand;
    samples.push([w.ball.position.y - w.player.position.y, hand ? Math.hypot(hand.palm[0] - hand.ball[0], hand.palm[1] - hand.ball[1], hand.palm[2] - hand.ball[2]) : 9]);
    if (performance.now() - start < 1600) requestAnimationFrame(look);
    else resolve(samples);
   };
   requestAnimationFrame(look);
  }),
);
const heights = bounce.map(([y]) => y), low = Math.min(...heights), high = Math.max(...heights);
let floors = 0;
for (let i = 1; i < heights.length - 1; i++) if (heights[i] < 0.3 && heights[i] <= heights[i - 1] && heights[i] < heights[i + 1]) floors += 1;
check(low < 0.26 && high > 0.6 && floors >= 2, `con el balón en la mano, lo bota: baja a ${(low * 100).toFixed(0)} cm (su radio es 20) y sube a ${(high * 100).toFixed(0)}; ${floors} botes en 1,6 s`);
const touching = Math.min(...bounce.map(([, d]) => d));
check(touching < 0.3, `la mano derecha lo acompaña: la palma llega a ${(touching * 100).toFixed(0)} cm de su centro (radio, 20)`);
await wait(6000);
const side = await t.evaluate(() => ({ x: window.__world.woody.position.x, z: window.__world.woody.position.z }));
check(side.x < COURT.x0 + 1.6 && Math.hypot(side.x - (BASKET.center.x - 1.5), side.z - (BASKET.center.z + 0.5)) > 4, `mientras se juega, Woody se va a la banda (está en ${side.x.toFixed(1)}, ${side.z.toFixed(1)}; la banda del oeste, en x = ${COURT.x0})`);
check(t.pageErrors.length === 0, `sin excepciones de página${t.pageErrors.length ? ": " + t.pageErrors[0] : ""}`);
await t.browser.close();

t = await open({ mobile: true });
await t.page.tap(".overlay__enter");
await t.page.waitForFunction(() => window.__world.rig.intro === 0, { timeout: 15000 });
await wait(900);
await t.put(TREEHOUSE.x + 3.6, TREEHOUSE.z + 2.2, { settle: 1500 });
const button = await t.evaluate(() => {
 const node = document.querySelector(".touch__action");
 const box = node?.getBoundingClientRect();
 return node ? { text: node.textContent.trim(), w: box.width, h: box.height, font: parseFloat(getComputedStyle(node).fontSize) } : null;
});
check(button?.text === "Sentarse en el banco" && button.h >= 56 && button.font >= 16, `en móvil sale el botón de usar y dice lo que hace: «${button?.text}» (${button?.w.toFixed(0)} × ${button?.h.toFixed(0)} px, letra de ${button?.font} px)`);
const pill = await t.evaluate(() => {
 const s = window.__world.ui3d.hint?.screen;
 return s ? { high: ((s.top - s.bottom) / 2) * innerHeight, inside: s.left > -1 && s.right < 1 } : null;
});
check(pill && pill.high >= 24 && pill.inside, `el aviso de la escena se lee y cabe: ${pill?.high.toFixed(0)} px de alto en una pantalla de 390 (antes, 12)`);
const jump = await t.evaluate(() => document.querySelector(".touch__jump").getBoundingClientRect().width);
const stick = await t.evaluate(() => document.querySelector(".touch__stick").getBoundingClientRect().width);
check(jump >= 88 && stick >= 128, `botones a la medida del dedo: salto de ${jump.toFixed(0)} px, joystick de ${stick.toFixed(0)} px`);
await t.page.tap(".touch__action");
await wait(3600);
check(await t.evaluate(() => window.__world.player.seated), "tocando el botón, se sienta");
check((await t.evaluate(() => document.querySelector(".touch__action")?.textContent.trim())) === "Levantarse", "y el botón pasa a «Levantarse»");
check(t.pageErrors.length === 0, `sin excepciones de página en móvil${t.pageErrors.length ? ": " + t.pageErrors[0] : ""}`);
await t.done();

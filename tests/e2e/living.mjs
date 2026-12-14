import { distanceTo } from "../../src/worlds/collision.js";
import { open, check, wait } from "./common.mjs";
import { living, cabinFront } from "../../src/worlds/living/layout.js";
import { PROJECTS } from "../../src/content/projects.js";
import { LAB_PROJECTS } from "../../src/content/lab.js";

const { nodes, links } = living.guide;
for (const [from, to] of links) {
 const [ax, az] = nodes[from];
 const [bx, bz] = nodes[to];
 const steps = Math.ceil(Math.hypot(bx - ax, bz - az) / 0.25);
 let problem = null;
 let y = living.height(ax, az);
 for (let i = 1; i <= steps && !problem; i++) {
  const x = ax + ((bx - ax) * i) / steps;
  const z = az + ((bz - az) * i) / steps;
  if (living.blocked(x, z, y)) problem = `pared o agua honda en (${x.toFixed(1)}, ${z.toFixed(1)})`;
  const hit = living.colliders.find((c) => c.active !== false && distanceTo(c, x, z) < c.r + 0.42);
  if (hit) problem = `obstáculo en (${x.toFixed(1)}, ${z.toFixed(1)})`;
  y = living.height(x, z);
 }
 check(!problem, `camino ${from} → ${to}${problem ? ": " + problem : ""}`);
}
check(living.height(living.spawn.x, living.spawn.z) > living.waterLevel, "el punto de llegada está en tierra");

const t = await open();
const { page } = t;
await t.enter();
const prompt = async () => (await t.hint()) ?? "";
const title = () => t.text(".modal__title");
const use = async () => {
 await page.keyboard.press("KeyE");
 await wait(1300);
};
const close = async () => {
 await page.keyboard.press("Escape");
 await wait(300);
 if (await page.$(".overlay:not(.overlay--hidden)")) await t.enter();
};

check((await t.evaluate(() => window.__world.world().id)) === "living", "el planeta de inicio es The Living World");

await t.put(18.2, -0.6);
await page.keyboard.down("KeyD");
await wait(1300);
const mid = await t.pos();
await wait(2200);
await page.keyboard.up("KeyD");
const far = await t.pos();
check(mid.y > 0.3 && far.x > 26, `el puente se cruza a pie (a mitad y=${mid.y}, al final x=${far.x})`);

await t.put(-14.5, -14);
await page.keyboard.down("KeyW");
await page.keyboard.down("KeyD");
await wait(4200);
await page.keyboard.up("KeyD");
await page.keyboard.up("KeyW");
const top = await t.pos();
check(top.y > 3.5, `la rampa sube a la meseta (y=${top.y})`);

const { PROJECT_CABINS, LAB_TOTEMS, CV_KIOSK, TREEHOUSE, OBSERVATORY, CONTACT, WIND_CHIME, BASKET, SIGNPOSTS } = await import("../../src/worlds/living/layout.js");
for (const [i, cabin] of PROJECT_CABINS.entries()) {
 const project = PROJECTS[i];
 await t.put(cabinFront(cabin).x, cabinFront(cabin).z, { withWoody: false, settle: 500 });
 const hint = await prompt();
 await use();
 const shown = await title();
 const link = await t.evaluate(() => document.querySelector(".modal__link")?.getAttribute("href") ?? null);
 check(hint.includes(project.name) && shown === project.name && link === project.link, `cabaña ${i + 1}: «${shown}» ${project.link ? "con su enlace real" : "sin enlace, con esquema"}`);
 await close();
}
for (const [i, experiment] of LAB_PROJECTS.slice(0, 3).entries()) {
 await t.put(LAB_TOTEMS[i].x, LAB_TOTEMS[i].z + 1.8, { withWoody: false, settle: 500 });
 await use();
 check((await title()) === experiment.title, `tótem ${i + 1}: «${await title()}»`);
 await close();
}
await t.put(CV_KIOSK.x, CV_KIOSK.z + 1.4, { withWoody: false, settle: 500 });
check(/CV/.test(await prompt()), `atril del CV: "${await prompt()}"`);
await use();
const cvLink = await page.$(".modal__link");
check(/CV de David Llona/.test((await title()) ?? "") && Boolean(cvLink) && /CV_David_Llona_ES\.pdf$/.test(await page.evaluate((link) => link.getAttribute("href"), cvLink)), `CV con su PDF: «${await title()}», con botón de descarga`);
await close();
await t.put(TREEHOUSE.x + 2.6, TREEHOUSE.z + 3, { withWoody: false, settle: 500 });
check(!/Sobre mí/.test((await prompt()) ?? ""), `junto a la casa del árbol no se ofrece «Sobre mí» (indicación: ${JSON.stringify(await prompt())})`);
const signs = SIGNPOSTS.map((sign) => sign.text);
check(!signs.includes("SOBRE MÍ") && signs.length === 8, `no queda ningún cartel «SOBRE MÍ» (${signs.join(", ")})`);
const corner = await t.evaluate(() => Boolean(window.__world.scene.getObjectByName("rincón de la casa del árbol")) && Boolean(window.__world.scene.getObjectByName("casa del árbol")));
check(corner, "la casa del árbol sigue en su sitio, con su rincón (banco, tocón, arriate, leña)");
await t.evaluate(() => window.__world.section("Sobre mí"));
await wait(500);
check(Boolean(await title()) && /Twisted Moon/.test((await t.text(".modal__voyage")) ?? ""), `el botón «Sobre mí» del menú ofrece viajar a su mundo: «${await title()}»`);
await close();
await t.put(OBSERVATORY.x, OBSERVATORY.z + 3.0, { withWoody: false, settle: 500 });
check(/telescopio/i.test(await prompt()), `observatorio: "${await prompt()}"`);
await use();
await t.page.waitForSelector(".telescope__lens", { timeout: 4000 }).catch(() => {});
check(Boolean(await t.text(".telescope__found")), `el telescopio abre el ocular: «${await t.text(".telescope__found")}»`);
await t.page.click(".telescope__target[aria-label='La luna']");
await wait(300);
check(/1\/4/.test(await t.text(".telescope__found")) && /cráteres/.test(await t.text(".stargaze__caption")), `tocar la luna la cuenta: «${await t.text(".telescope__found")}»`);
await t.shot("living-telescopio");
await t.page.keyboard.press("Escape");
await wait(400);
check(!(await t.evaluate(() => Boolean(document.querySelector(".telescope__lens")))), "Esc cierra el ocular");
await t.put(CONTACT.post.x, CONTACT.post.z + 1.3, { withWoody: false, settle: 400 });
check(/contacto/i.test(await prompt()), `el poste de contacto: "${await prompt()}"`);
await t.put(WIND_CHIME.x, WIND_CHIME.z + 1.3, { withWoody: false, settle: 500 });
const chimed = () => t.evaluate(() => ({ gusts: window.__world.gusts ?? 0, notes: [0, 1, 2].map((i) => window.__world.audio.played[`chime-${i}`] ?? 0) }));
const before = await chimed();
await page.keyboard.press("KeyE");
await wait(400);
const one = await chimed();
check(one.gusts === before.gusts && one.notes[0] === before.notes[0] + 1, `un toque al carillón suena una nota y no trae viento (notas ${one.notes.join("/")}, ráfagas ${one.gusts - before.gusts})`);
await page.keyboard.press("KeyE");
await wait(400);
await page.keyboard.press("KeyE");
await wait(600);
const toast = (await t.toasts()).join(" · ");
const after = await chimed();
check(after.gusts === before.gusts + 1 && after.notes.every((count, i) => count === before.notes[i] + 1) && /llama al viento/i.test(toast ?? ""), `tres toques seguidos tocan sus tres tubos y la canción llama al viento (aviso: "${toast}"; ráfagas: ${after.gusts - before.gusts})`);
await wait(1500);
await t.shot("living-rafaga");
await t.put(BASKET.ballStand.x + 0.9, BASKET.ballStand.z + 0.6, { withWoody: false, settle: 600 });
check(/balón/i.test(await prompt()), `pista: "${await prompt()}"`);
await use();
await wait(500);
check(/canasta/i.test(await prompt()), `con el balón en la mano: "${await prompt()}"`);

await t.done();

if (process.argv[2] === "fps") {
 const r = await open({ viewport: { width: 1440, height: 810, deviceScaleFactor: 2 }, uncapped: true });
 await r.enter();
 for (const [name, x, z] of [["llegada", 0, 7.5], ["proyectos", -20, 0], ["estanque", 8, -6], ["meseta", 8, -24], ["pista", 3, 26]]) {
  await r.put(x, z, { settle: 1200 });
  console.log(`fps ${name}: ${await r.fps(3)}`);
 }
 await r.done();
}

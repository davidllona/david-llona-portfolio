import { open, check, wait } from "./common.mjs";
import { PAD } from "../../src/worlds/cosmic/layout.js";

const WORLD_NAMES = { living: { name: "The Living World" }, twisted: { name: "The Twisted Moon" } };
// Desde la órbita del mundo 3: el clic (o el dedo) sobre un planeta viaja a él, también en el margen de la foto y sobre el nombre
const mobile = process.argv[2] === "movil";
const CASES = mobile ? [["twisted", "centre"], ["living", "edge"]] : [["twisted", "edge"], ["living", "name"], ["twisted", "centre"]];

for (const [id, where] of CASES) {
 const t = await open({ query: "?world=cosmic", mobile });
 await t.enter();
 await t.put(PAD.x, PAD.z + 5.6, { withWoody: false, settle: 1000 });
 for (let i = 0; i < 40 && !(await t.hint()); i++) await wait(500);
 await t.page.keyboard.press("KeyE");
 const from = Date.now();
 while (Date.now() - from < 40000 && !(await t.evaluate(() => window.__world.voyage.canLeave))) await wait(200);
 await wait(1200);
 const planet = await t.evaluate((name) => {
  const w = window.__world;
  let photo = null;
  w.scene.traverse((one) => {
   if (one.name === `foto de ${name}`) photo = one;
  });
  const project = (x, y) => {
   const v = photo.localToWorld(new photo.position.constructor(x, y, 0)).project(w.camera);
   return [(v.x * 0.5 + 0.5) * innerWidth, (1 - (v.y * 0.5 + 0.5)) * innerHeight];
  };
  const menu = document.querySelector(".orbit-menu")?.getBoundingClientRect();
  // La foto mide 1 de lado y el disco del planeta ocupa algo menos; 0,62 cae ya fuera del disco, y −0,71 es donde va el nombre
  return { centre: project(0, 0), edge: project(0.62, 0.1), name: project(0, -0.71), menu: menu ? [menu.left, menu.top, menu.right, menu.bottom] : null };
 }, WORLD_NAMES[id].name);
 const [x, y] = planet[where];
 const covered = planet.menu && planet.centre[0] > planet.menu[0] && planet.centre[0] < planet.menu[2] && planet.centre[1] > planet.menu[1] && planet.centre[1] < planet.menu[3];
 check(!covered, `${WORLD_NAMES[id].name}: el menú de la órbita no tapa el planeta`);
 if (id === CASES[0][0] && where === CASES[0][1]) await t.shot(`orbita-clic-${mobile ? "movil" : "ancho"}`);
 if (mobile) await t.page.touchscreen.tap(x, y);
 else await t.page.mouse.click(x, y);
 await wait(1500);
 const after = await t.evaluate(() => ({ phase: window.__world.voyage.phase, to: window.__world.voyage.to ?? null }));
 check(after.phase !== "idle" && after.to === id, `${mobile ? "tocar" : "clic en"} ${WORLD_NAMES[id].name} (${where}, ${Math.round(x)}×${Math.round(y)}) viaja a él (${after.phase} → ${after.to})`);
 const errors = t.pageErrors.filter((one) => !/ResizeObserver/.test(one));
 check(!errors.length, `sin errores en la página${errors.length ? `: ${errors[0]}` : ""}`);
 await t.browser.close();
}

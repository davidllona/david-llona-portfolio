import { open, check, wait } from "./common.mjs";
import { PROJECTS } from "../../src/content/projects.js";
import { PROJECT_CABINS, cabinFront } from "../../src/worlds/living/layout.js";

const VIEWS = {
 ancho: { viewport: { width: 1920, height: 800 } },
 movil: { mobile: true, viewport: { width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true } },
};
const only = process.argv[2];

async function start(name, query = "") {
 const view = VIEWS[name];
 const t = await open({ ...view, query });
 if (view.mobile) await t.page.tap(".overlay__enter");
 else await t.page.click(".overlay__enter");
 await t.page.waitForFunction(() => window.__world.rig.intro === 0, { timeout: 20000 });
 await wait(1200);
 return t;
}

const card = (t) =>
 t.evaluate(() => {
  const node = document.querySelector(".modal__card");
  if (!node) return null;
  const images = [...node.querySelectorAll("img")].map((img) => ({ src: img.getAttribute("src"), alt: img.alt, loaded: img.complete && img.naturalWidth > 0, shape: img.offsetWidth / img.offsetHeight, ratio: img.naturalWidth / img.naturalHeight, cover: getComputedStyle(img).objectFit === "cover" }));
  // En el móvil la carta del CV y las máquinas con su lista son más altas que la pantalla: el modal se desplaza y basta con llegar al final
  const modal = node.closest(".modal");
  const reachable = (box) => box.bottom <= innerHeight + 1 || modal.classList.contains("is-movil") && box.bottom - innerHeight <= modal.scrollHeight - modal.clientHeight - modal.scrollTop + 1;
  const inside = (box) => box.left >= -1 && box.top >= -1 && box.right <= innerWidth + 1 && reachable(box);
  return {
   title: node.querySelector(".modal__title")?.textContent,
   eyebrow: node.querySelector(".modal__eyebrow")?.textContent,
   tagline: node.querySelector(".cartel__tagline, .maquina__tagline")?.textContent ?? null,
   text: [...node.querySelectorAll(".modal__text")].map((p) => p.textContent),
   role: node.querySelector(".cartel__role")?.textContent ?? null,
   tags: [...node.querySelectorAll(".modal__tags li")].map((li) => li.textContent),
   link: node.querySelector(".modal__link")?.getAttribute("href") ?? null,
   flow: node.querySelectorAll(".marker--flow").length,
   images,
   undistorted: images.every((img) => img.cover || Math.abs(img.shape - img.ratio) < 0.03),
   visible: inside(node.getBoundingClientRect()),
  };
 });

const openWith = (t, module, fn, args) =>
 t.evaluate(
  async (module, fn, args) => {
   const { emit } = await import("/src/experience/state.js");
   const cards = await import("/src/content/cards.js");
   const content = await import(module);
   emit("open", cards[fn](...args.map((arg) => (typeof arg === "string" && arg.startsWith("@") ? arg.slice(1).split(".").reduce((value, key) => value[key], content) : arg))));
  },
  module,
  fn,
  args,
 );

async function machines(name) {
 const t = await start(name, "?world=cosmic");
 for (const [id, shots, title] of [["dosia", 2, "Dosia"], ["epidos", 1, "Epidos"], ["viajes", 1, "Nokei"]]) {
  await openWith(t, "/src/content/cosmic.js", "appCard", [id, `@MACHINES.${id}`]);
  await wait(1600);
  const c = await card(t);
  check(c?.title === title && c.images.length === shots && c.images.every((img) => img.loaded && img.alt.length > 10) && c.undistorted && c.visible, `${name}: carta de ${title} con ${c?.images.length} imagen(es) cargadas, sin deformar y con texto alternativo`);
  if (process.env.E2E_DEBUG) console.log(JSON.stringify({ ...c, text: undefined }));
  if (id === "viajes") check(c.tagline === "Viajes que permanecen", `${name}: Nokei lleva su lema («${c.tagline}»)`);
  await t.shot(`c2-${name}-maquina-${title.toLowerCase()}`);
  await t.page.keyboard.press("Escape");
  await wait(500);
 }
 await t.done();
}

async function woody(name) {
 const t = await start(name, "?world=twisted");
 await openWith(t, "/src/content/twisted.js", "taleCard", ["casita", "@STOPS.casita"]);
 await wait(1600);
 const c = await card(t);
 const captions = await t.evaluate(() => [...document.querySelectorAll(".colgante__caption")].map((p) => p.textContent));
 check(c.images.length === 2 && c.images.every((img) => img.loaded) && c.undistorted && captions.join() === "Así llegó,Así es ahora", `${name}: la parada de Woody lleva sus dos fotos (${captions.join(" · ")}), sin deformar`);
 await t.shot(`c2-${name}-woody`);
 const photo = await t.evaluate(() => {
  let found = null;
  window.__world.scene.traverse((o) => o.name === "foto de Woody" && (found = o.material.map?.image?.src ?? null));
  return found;
 });
 check(/woody-ahora\.webp$/.test(photo ?? ""), `${name}: el marco de la casita lleva la foto del parque`);
 await t.done();
}

async function projects(name) {
 const t = await start(name);
 const first = PROJECT_CABINS[0];
 await t.put(cabinFront(first).x, cabinFront(first).z, { withWoody: false, settle: 700 });
 await t.page.keyboard.press("KeyE");
 await wait(1800);
 for (const [i, project] of PROJECTS.entries()) {
  const c = await card(t);
  const visualOk = project.images.length ? c.images.length === project.images.length && c.images.every((img) => img.loaded && img.alt.length > 10) && c.undistorted : c.flow === 1;
  const linkOk = c.link === (project.link ?? null);
  const roleOk = project.role ? c.role === `Mi papel: ${project.role}` : c.role === null;
  check(c.title === project.name && c.eyebrow === `Proyecto ${i + 1} / ${PROJECTS.length}` && visualOk && linkOk && roleOk && c.tags.join() === project.tags.join() && c.visible, `${name}: ${c.eyebrow} «${c.title}» (${project.images.length ? `${project.images.length} imágenes` : "con esquema"}${project.link ? ", con enlace" : ""}${project.role ? ", con «Mi papel»" : ""})`);
  await t.shot(`c2-${name}-proyecto-${i + 1}-${project.id}`);
  if (name === "movil") await t.evaluate(() => document.querySelector('.cartel__browse button[aria-label="Proyecto siguiente"]').click());
  else await t.page.keyboard.press("ArrowRight");
  await wait(900);
 }
 check((await card(t))?.title === PROJECTS[0].name, `${name}: tras el último vuelve al primero`);
 await t.evaluate(() => document.querySelector('.cartel__browse button[aria-label="Proyecto anterior"]').click());
 await wait(700);
 check((await card(t))?.title === PROJECTS.at(-1).name, `${name}: la flecha ← va al anterior`);
 await t.page.keyboard.press("Escape");
 await wait(500);
 await t.done();
}

async function village(name) {
 const t = await start(name);
 await t.put(-24, -1, { withWoody: false, settle: 500 });
 await t.evaluate(() => Object.assign(window.__world.rig, { focus: { x: -24, y: 0, z: -3 }, distance: name === "movil" ? 1.3 : 2.4, tilt: 0.5 }));
 await wait(3000);
 await t.shot(`c2-${name}-aldea`);
 await t.browser.close();
}

async function cv(name) {
 const t = await start(name);
 await t.evaluate(async () => {
  const { emit } = await import("/src/experience/state.js");
  const { cvCard } = await import("/src/content/cv.js");
  emit("open", cvCard());
 });
 await wait(1400);
 const c = await card(t);
 check(c.text[0]?.startsWith("Desarrollador frontend con 3 años") && c.link === "/cv/CV_David_Llona_ES.pdf" && c.visible, `${name}: la carta del CV lleva el resumen encima del botón`);
 await t.shot(`c2-${name}-cv`);
 await t.done();
}

for (const name of Object.keys(VIEWS)) {
 if (!only || only === "maquinas") await machines(name);
 if (!only || only === "woody") await woody(name);
 if (!only || only === "proyectos") await projects(name);
 if (!only || only === "aldea") await village(name);
 if (!only || only === "cv") await cv(name);
}

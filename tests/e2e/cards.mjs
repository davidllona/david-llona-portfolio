import { open, check, wait } from "./common.mjs";
import { TALE_CARDS } from "../../src/content/cards.js";
import { CONTACT_LINKS, EMAIL, signalCard } from "../../src/content/contact.js";
import { LAB, coreText } from "../../src/content/cosmic.js";
import { PROJECTS } from "../../src/content/projects.js";
import { TOOLBOX } from "../../src/content/tools.js";
import { CLOCK, STOPS, TIMELINE } from "../../src/content/twisted.js";
import { CONTACT, CV_KIOSK, PROJECT_CABINS, cabinFront } from "../../src/worlds/living/layout.js";
import { QUEST_STOPS, STORY_DOOR, TOWER_DOOR } from "../../src/worlds/twisted/layout.js";
import { ANTENNA, CORE, MACHINES } from "../../src/worlds/cosmic/layout.js";

const project = PROJECTS[0];
const HOUSE = [cabinFront(PROJECT_CABINS[0]).x, cabinFront(PROJECT_CABINS[0]).z];
const read = (t) =>
 t.evaluate(() => {
  const modal = document.querySelector(".modal"), card = document.querySelector(".modal__card");
  if (!card) return null;
  const style = getComputedStyle(modal), box = card.getBoundingClientRect();
  const turn = (selector) => {
   const node = card.querySelector(selector);
   if (!node) return null;
   const [a, b] = getComputedStyle(node).transform.match(/-?[\d.]+/g).map(Number);
   return +((Math.atan2(b, a) * 180) / Math.PI).toFixed(1);
  };
  return {
   object: [...card.classList].find((name) => name.startsWith("card--"))?.slice(6),
   mobile: modal.classList.contains("is-movil"),
   blur: style.backdropFilter || "none",
   veil: Number((style.backgroundColor.match(/[\d.]+\)$/) ?? ["1)"])[0].slice(0, -1)),
   from: [modal.style.getPropertyValue("--from-x"), modal.style.getPropertyValue("--from-y")],
   animated: getComputedStyle(card).animationName,
   eyebrow: card.querySelector(".modal__eyebrow")?.textContent ?? null,
   title: card.querySelector(".modal__title")?.textContent ?? null,
   font: getComputedStyle(card.querySelector(".modal__title")).fontFamily.split(",")[0].replace(/"/g, ""),
   text: [...card.querySelectorAll(".modal__text")].map((one) => one.textContent),
   closes: card.querySelectorAll(".modal__close").length,
   buttons: [...card.querySelectorAll(".modal__link")].map((one) => one.textContent.trim()),
   focusInside: card.contains(document.activeElement),
   dialog: modal.getAttribute("role") === "dialog" && modal.getAttribute("aria-modal") === "true",
   wide: box.width / innerWidth,
   tall: box.height / innerHeight,
   fits: box.left >= -1 && box.right <= innerWidth + 1,
   scrolls: style.overflowY,
   hud: getComputedStyle(document.querySelector(".quick")).opacity,
   pending: /\[(PENDIENTE|CONFIRMAR)/.test(modal.textContent),
   turns: { paperTop: turn(".cartel__paper--top"), paperBottom: turn(".cartel__paper--bottom"), polaroidTop: turn(".colgante__polaroid--top"), polaroidBottom: turn(".colgante__polaroid--bottom"), phoneTop: turn(".maquina__holo--top .maquina__glass"), phoneBottom: turn(".maquina__holo--bottom .maquina__glass") },
  };
 });
const count = (t, selector) => t.evaluate((selector) => document.querySelectorAll(selector).length, selector);
const fontReady = (t, face) => t.evaluate((face) => document.fonts.load(face).then((found) => found.length > 0), face);
const useIt = async (t, [x, z], settle = 900) => {
 await t.put(x, z, { withWoody: false, settle });
 await t.page.keyboard.press("KeyE");
 await t.page.waitForSelector(".modal__card", { timeout: 12000 }).catch(() => {});
 await wait(1100);
};
const close = async (t) => {
 await t.page.keyboard.press("Escape");
 await wait(700);
};
const near = (value, target, slack = 0.6) => value !== null && Math.abs(value - target) <= slack;

let t = await open();
await t.enter();
await useIt(t, HOUSE);
let card = await read(t);
check(card?.object === "cartel" && card.title === project.name && card.text[0] === project.description && card.eyebrow === `Proyecto 1 / ${PROJECTS.length}`, `mundo 1: la casa abre un cartel de madera («${card?.eyebrow}», «${card?.title}») con su descripción tal cual`);
check(card.blur === "none" && card.veil > 0.1 && card.veil < 0.45 && card.from.every((value) => /px$/.test(value)) && card.animated !== "none" && card.hud === "0", `velo suave sin desenfoque (${Math.round(card.veil * 100)} %), crece desde el objeto (${card.from.join(", ")}) y el menú de arriba se retira`);
check(card.dialog && card.closes === 1 && card.focusInside, "es un diálogo, con una sola X y el foco dentro");
const sign = await t.evaluate(() => {
 const card = document.querySelector(".modal__card"), frame = getComputedStyle(card.querySelector(".cartel"));
 return { border: [frame.borderTopColor, frame.borderBottomColor], width: frame.borderTopWidth, screws: card.querySelectorAll(".cartel__screw").length, planks: card.querySelectorAll(".cartel__planks polyline").length, nails: card.querySelectorAll(".cartel__planks circle").length, pins: [card.querySelectorAll(".cartel__paper--top .cartel__pin").length, card.querySelectorAll(".cartel__paper--bottom .cartel__pin").length], fold: card.querySelectorAll(".cartel__paper--bottom .cartel__fold").length, papers: card.querySelectorAll(".cartel__paper").length, badge: card.querySelector(".cartel__badge")?.textContent, tags: [...card.querySelectorAll(".modal__tags li")].map((one) => one.textContent), href: card.querySelector(".modal__link")?.getAttribute("href"), words: card.textContent };
});
check(sign.border[0] === "rgb(125, 67, 34)" && sign.border[1] === "rgb(62, 28, 10)" && sign.width === "16px" && sign.screws === 4 && sign.planks > 20 && sign.nails > 10, `marco marrón grueso con relieve (claro arriba, oscuro abajo), cuatro tornillos y cara de tablones con vetas (${sign.planks}) y clavos (${sign.nails})`);
check(near(card.turns.paperTop, -4.5) && sign.papers === 2 && sign.pins.join() === "1,2" && sign.fold === 1, `dos capturas clavadas, la de arriba con una chincheta y girada ${card.turns.paperTop}°, la de abajo con dos y la esquina doblada`);
check((await fontReady(t, '1em "Titan One"')) && card.font === "Titan One" && (sign.badge ?? null) === project.year && sign.tags.join() === project.tags.join(), `título en ${card.font}, placa del año (${sign.badge}) y etiquetas como plaquitas (${sign.tags.join(", ")})`);
check(card.buttons.length === 1 && card.buttons[0].startsWith(project.linkLabel ?? "Ver proyecto") && sign.href === project.link && sign.words.includes(`Mi papel: ${project.role}`) && !/Código/.test(sign.words) && !card.pending, "un solo botón, «Ver proyecto», con su enlace real; «Mi papel» con su texto y sin ningún «[PENDIENTE]»");
let inside = true;
for (let i = 0; i < 5; i++) {
 await t.page.keyboard.press("Tab");
 inside &&= await t.evaluate(() => document.querySelector(".modal__card").contains(document.activeElement));
}
check(inside, "con Tab el foco no sale de la carta");
await t.evaluate(() => window.__world.card({ visuals: ["/images/projects/temyplast-configurador.webp", "/images/projects/temyplast-ambientes.webp"].map((src) => ({ kind: "image", src, alt: "captura" })) }));
await wait(400);
check((await count(t, ".cartel__paper img")) === 2 && (await count(t, ".cartel__paper svg.marker")) === 0, "con dos imágenes en el contenido, los dos papeles las enseñan (sin tocar el componente)");
await t.page.keyboard.press("KeyE");
await wait(900);
check((await count(t, ".modal")) === 0 && (await t.evaluate(() => Number(getComputedStyle(document.querySelector(".quick")).opacity))) > 0.5, "la E cierra la carta, no la reabre, y vuelve el menú");
await t.page.keyboard.press("KeyE");
await t.page.waitForSelector(".modal__card", { timeout: 12000 }).catch(() => {});
await wait(700);
await close(t);
check((await count(t, ".modal")) === 0 && (await count(t, ".overlay--hidden")) === 1, "Esc también la cierra (y no pausa el juego)");
await useIt(t, [CV_KIOSK.x, CV_KIOSK.z + 1]);
const cv = await read(t);
check(cv?.object === "cartel" && (await count(t, ".cartel__paper")) === 0 && cv.closes === 1 && !cv.pending, `el CV usa el mismo cartel, sin imágenes («${cv?.title}»)`);
await close(t);
await t.evaluate(() => window.__world.section("Contacto"));
await t.page.waitForSelector(".modal__card", { timeout: 6000 }).catch(() => {});
await wait(700);
const contact = await read(t);
const links = await t.evaluate(() => [...document.querySelectorAll(".cartel__links a")].map((one) => one.getAttribute("href")));
check(contact?.object === "cartel" && (await count(t, ".cartel__paper")) === 0 && contact.text.join() === EMAIL && links.join() === CONTACT_LINKS.filter((one) => !one.href.startsWith("mailto:")).map((one) => one.href).join() && contact.buttons.length === 1, `Contacto, también: el correo, sus enlaces (${links.length}) y un solo botón («${contact?.buttons[0]}»)`);
await close(t);
await t.evaluate(() => window.__world.section("Sobre mí"));
await wait(900);
const offer = await read(t);
check(offer?.object === "cartel" && offer.buttons.length === 1 && /Twisted Moon/.test(offer.buttons[0]) && (await count(t, ".modal__about")) === 1, `los avisos de viaje usan el cartel del mundo en que se está: un botón («${offer?.buttons[0]}») y, de segunda opción, un enlace de texto`);
await close(t);
await t.done();

t = await open({ viewport: { width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true }, mobile: true });
await t.page.emulateMediaFeatures([{ name: "prefers-reduced-motion", value: "reduce" }]);
await t.enter();
await useIt(t, HOUSE);
card = await read(t);
const column = await t.evaluate(() => getComputedStyle(document.querySelector(".cartel__in")).flexDirection);
check(card?.mobile && card.wide > 0.88 && card.fits && column === "column" && card.scrolls === "auto", `en móvil, el cartel en vertical: ${Math.round(card?.wide * 100)} % del ancho, papeles arriba y texto debajo, y se desplaza con el dedo`);
check(card.animated === "none", "con «reducir movimiento» la carta aparece en su sitio, sin animación");
await t.done();

t = await open({ query: "?world=twisted" });
await t.enter();
await useIt(t, [QUEST_STOPS.casita.x, QUEST_STOPS.casita.z]);
const woody = await read(t);
check(woody?.object === "colgante" && woody.title === STOPS.casita.title && woody.text.join("|") === STOPS.casita.paragraphs.join("|") && woody.closes === 1 && woody.blur === "none" && !woody.pending, `mundo 2: la parada de Woody abre un cartel colgante («${woody?.title}»), con su texto tal cual`);
const board = await t.evaluate(() => {
 const card = document.querySelector(".modal__card");
 const css = (selector, name) => getComputedStyle(card.querySelector(selector))[name];
 return { arm: Boolean(card.querySelector(".colgante__arm path")), lantern: Boolean(card.querySelector(".colgante__flame")), wood: css(".colgante__wood", "clipPath"), tape: Boolean(card.querySelector(".colgante__tape")), nails: card.querySelectorAll(".colgante__nail").length, glow: css(".colgante__glow", "backgroundImage"), paper: css(".colgante__torn", "clipPath"), captions: [...card.querySelectorAll(".colgante__caption")].map((one) => one.textContent), captionFont: css(".colgante__caption", "fontFamily").split(",")[0].replace(/"/g, ""), drawn: card.querySelectorAll(".colgante__polaroid svg.marker").length, photos: card.querySelectorAll(".colgante__polaroid img").length, pins: card.querySelectorAll(".colgante__polaroid .colgante__pin").length, gear: card.querySelector(".colgante__gear text")?.textContent, subtitle: card.querySelector(".colgante__subtitle")?.textContent, note: card.querySelector(".colgante__note")?.textContent, noteFont: css(".colgante__note", "fontFamily").split(",")[0].replace(/"/g, ""), closeAt: (() => { const x = card.querySelector(".modal__close").getBoundingClientRect(), b = card.querySelector(".colgante__board").getBoundingClientRect(); return Math.abs(x.left + x.width / 2 - (b.left + b.width / 2)) / b.width; })(), button: getComputedStyle(card.querySelector(".modal__link")).color };
});
check(board.arm && board.lantern && /polygon/.test(board.wood) && board.tape && board.nails === 4 && /radial-gradient/.test(board.glow), "cuelga de su brazo de hierro con el farolillo encendido; tablón irregular, cinta a rayas, clavos y la luz cálida en la esquina");
check(near(woody.turns.polaroidTop, -6) && near(woody.turns.polaroidBottom, 5) && board.pins === 3 && board.drawn === 0 && board.photos === 2, `dos polaroids torcidas (${woody.turns.polaroidTop}° y ${woody.turns.polaroidBottom}°) con chinchetas doradas y las dos fotos de Woody`);
check(board.captions.join("|") === TALE_CARDS.casita.captions.join("|") && board.captionFont === "Caveat" && board.subtitle === TALE_CARDS.casita.subtitle, `con su nota manuscrita en ${board.captionFont} («${board.captions.join("», «")}») y el subtítulo «${board.subtitle}»`);
check((await fontReady(t, '1em "Mystery Quest"')) && woody.font === "Mystery Quest" && /polygon/.test(board.paper) && board.note === STOPS.casita.paragraphs.at(-1) && board.noteFont === "Caveat", `el texto, en una hoja de bordes rotos: título en ${woody.font} y la última frase manuscrita`);
check(board.gear === "1/3" && board.closeAt < 0.04 && woody.buttons.length === 1 && woody.buttons[0] === CLOCK.next && board.button === "rgb(255, 194, 74)", `el engranaje de la parada («${board.gear}») al lateral, la X arriba en el centro y un botón, «${woody.buttons[0]}», oscuro con letra dorada`);
await t.page.click(".modal__guide");
await wait(1500);
const after = await t.evaluate(() => ({ modal: document.querySelectorAll(".modal").length, gear: window.__world.quest.has("casita"), mode: window.__world.woodyBrain.mode, to: window.__world.woody.guideTo }));
check(after.modal === 0 && after.gear && after.mode === "guide" && /^luna-/.test(after.to ?? ""), `«Siguiente parada» cierra la carta, se gana el engranaje y Woody guía a la siguiente (${after.to})`);
await t.evaluate(() => window.dispatchEvent(new KeyboardEvent("keydown", { code: "KeyG" })));
await useIt(t, [STORY_DOOR.x, STORY_DOOR.z], 1400);
const story = await read(t);
check(story?.object === "colgante" && (await count(t, ".colgante__gear")) === 0 && (await count(t, ".colgante__ficha .toolbox__folds details")) === TOOLBOX.length && (await count(t, ".colgante__ficha details[open]")) === 0 && story.buttons.length === 1, `la casa sobre tronco, sin engranaje y con la caja de herramientas plegada por categorías («${story?.title}»)`);
await close(t);
await t.evaluate(() => { const q = window.__world.quest; ["alquimista", "casita", "invernadero"].forEach((id) => q.collect(id)); q.start(); });
await useIt(t, [TOWER_DOOR.x, TOWER_DOOR.z], 1600);
const tower = await read(t);
const line = await t.evaluate(() => ({ items: [...document.querySelectorAll(".colgante .modal__timeline > li")].map((one) => one.querySelector("b").textContent), drawn: getComputedStyle(document.querySelector(".colgante .modal__timeline"), "::before").backgroundImage, font: getComputedStyle(document.querySelector(".colgante .modal__timeline b")).fontFamily.split(",")[0].replace(/"/g, "") }));
check(tower?.object === "colgante" && tower.title === TIMELINE.title && line.items.length === TIMELINE.milestones.length && /svg/.test(line.drawn) && line.font === "Caveat" && !tower.pending, `«${tower?.title}»: la misma hoja con la línea de tiempo dibujada a mano (${line.items.length} hitos, fechas en ${line.font})`);
await close(t);
await t.done();

t = await open({ viewport: { width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true }, mobile: true, query: "?world=twisted" });
await t.enter();
await useIt(t, [QUEST_STOPS.casita.x, QUEST_STOPS.casita.z]);
const small = await read(t);
const layout = await t.evaluate(() => { const card = document.querySelector(".modal__card"), a = card.querySelector(".colgante__polaroid--top").getBoundingClientRect(), b = card.querySelector(".colgante__polaroid--bottom").getBoundingClientRect(), paper = card.querySelector(".colgante__paper").getBoundingClientRect(); return { hook: Boolean(card.querySelector(".colgante__hook")), arm: Boolean(card.querySelector(".colgante__arm")), row: Math.abs(a.top - b.top) < 60 && b.left > a.left + 40, below: paper.top > Math.max(a.top, b.top) + 40 }; });
check(small?.mobile && small.fits && layout.hook && !layout.arm && layout.row && layout.below, "en móvil: el brazo de hierro se reduce a un gancho, las polaroids arriba en fila y la hoja de papel debajo");
await t.done();

t = await open({ query: "?world=cosmic" });
await t.enter();
await t.evaluate(() => window.__world.lab.quest.switchOn("dosia"));
await useIt(t, [MACHINES.dosia.use.x + 0.4, MACHINES.dosia.use.z + 0.9]);
const machine = await read(t);
const parts = await t.evaluate(() => {
 const card = document.querySelector(".modal__card");
 const css = (selector, name) => getComputedStyle(card.querySelector(selector))[name];
 return { dome: Boolean(card.querySelector(".maquina__dome")), ball: css(".maquina__ball", "backgroundColor"), tube: css(".maquina__tube", "backgroundImage"), bubbles: css(".maquina__bubbles", "animationName"), lights: card.querySelectorAll(".maquina__lights span").length, screen: css(".maquina__screen", "backgroundImage"), scan: getComputedStyle(card.querySelector(".maquina__screen"), "::after").backgroundImage, phones: card.querySelectorAll(".maquina__holo").length, border: css(".maquina__glass", "borderTopColor"), cones: card.querySelectorAll(".maquina__cone").length, emitters: card.querySelectorAll(".maquina__emitter").length, shots: [...card.querySelectorAll(".maquina__glass img")].map((img) => img.getAttribute("src")), status: card.querySelector(".maquina__status")?.textContent.trim(), tone: css(".maquina__status", "backgroundColor"), tagline: css(".maquina__tagline", "color"), energy: card.querySelector(".maquina__energy")?.textContent, close: css(".modal__close", "borderTopColor"), video: card.querySelectorAll("video").length, media: [...performance.getEntriesByType("resource")].filter((entry) => /\.(mp4|webm|mov)(\?|$)/.test(entry.name)).length };
});
check(machine?.object === "maquina" && parts.dome && parts.ball === "rgb(216, 255, 106)" && /linear-gradient/.test(parts.tube) && parts.bubbles === "bubbles" && parts.lights === 3, "mundo 3: la carta es una máquina: carcasa con cúpula, antena con su bola lima, tubo de líquido con burbujas que suben y la fila de luces");
check(/radial-gradient/.test(parts.screen) && /repeating-linear-gradient/.test(parts.scan) && parts.phones === 2 && parts.border === "rgb(95, 242, 214)" && near(machine.turns.phoneTop, -3, 0.8) && near(machine.turns.phoneBottom, 3, 0.8), `pantalla morada con líneas de escaneo y dos pantallas holográficas de borde turquesa, torcidas (${machine.turns.phoneTop}° y ${machine.turns.phoneBottom}°)`);
check(parts.shots.join() === "/images/apps/dosia.webp,/images/apps/dosia-herramientas.webp" && parts.video === 0 && parts.media === 0, "las dos imágenes reales de Dosia; no hay vídeo ni se ha descargado ninguno");
check((await fontReady(t, '700 1em "Fredoka"')) && machine.font === "Fredoka" && parts.status === "Publicada" && parts.tone === "rgb(216, 255, 106)" && parts.tagline === "rgb(255, 159, 224)" && /ENERGÍA ENVIADA AL NÚCLEO · 1\/4/i.test(parts.energy ?? ""), `etiqueta «${parts.status}» en lima, título en ${machine.font}, subtítulo rosa y «${parts.energy}»`);
check(machine.closes === 1 && parts.close === "rgb(255, 122, 217)" && machine.buttons.join() === "Google Play,App Store" && !machine.pending, `X redonda con borde rosa; publicada con sus tiendas (${machine.buttons.join(", ")}) y sin enlace web: no sale «Abrir la app» (ni ningún «[PENDIENTE]»)`);
await t.evaluate(() => window.__world.card({ link: "https://example.com/", stores: [] }));
await wait(300);
const linked = await read(t);
await t.evaluate(() => window.__world.card({ link: null, stores: [{ label: "Google Play", href: "https://example.com/play" }, { label: "App Store", href: "https://example.com/store" }] }));
await wait(300);
const stores = await t.evaluate(() => [...document.querySelectorAll(".maquina__actions a.modal__store")].map((one) => `${one.textContent.trim()}>${one.getAttribute("href")}>${one.target}`));
check(stores.join() === "Google Play>https://example.com/play>_blank,App Store>https://example.com/store>_blank", `con los dos enlaces de tienda, un botón por tienda (${stores.length})`);
await t.evaluate(() => window.__world.card({ link: null, stores: [], status: "building", statusLabel: "En construcción" }));
await wait(300);
const building = await t.evaluate(() => ({ status: document.querySelector(".maquina__status").textContent.trim(), tone: getComputedStyle(document.querySelector(".maquina__status")).backgroundColor, buttons: document.querySelectorAll(".modal__link").length }));
check(linked.buttons.length === 1 && /^Abrir la app/.test(linked.buttons[0]) && building.status === "En construcción" && building.tone === "rgb(255, 185, 56)" && building.buttons === 0, `con enlace sale «${linked.buttons[0]}»; «${building.status}», en ámbar y sin botón`);
await close(t);
await useIt(t, [CORE.x, CORE.z + CORE.r + 1.1]);
const core = await read(t);
check(core?.object === "maquina" && core.title === LAB.corePanel.title && (await count(t, ".maquina__holo, .maquina__phone")) === 0 && core.closes === 1, `el núcleo abre la misma máquina, sin móviles («${core?.title}»)`);
const groups = await t.evaluate(() => [...document.querySelectorAll(".maquina .modal__tags li")].map((li) => li.textContent));
check(core.text.join("|") === [...coreText(1, 4), LAB.corePanel.tools].join("|") && /1 de 4/.test(core.text[0]) && /Faltan 3/.test(core.text[0]), `con una encendida, el núcleo dice cuántas hay y cuántas faltan («${core.text[0]}»)`);
check((await count(t, ".maquina .toolbox")) === 0 && groups.join("|") === TOOLBOX.map(({ group }) => group).join("|"), `de las herramientas quedan la frase y las ${groups.length} categorías, sin la lista entera`);
const fill = () => t.evaluate(() => {
 const tube = document.querySelector(".maquina__tube").getBoundingClientRect(), liquid = document.querySelector(".maquina__liquid").getBoundingClientRect();
 return Math.round((liquid.height / tube.height) * 100);
});
const filled = [await fill()];
for (const level of [0, 1]) {
 await t.evaluate((level) => window.__world.card({ level }), level);
 await wait(200);
 filled.push(await fill());
}
check(near(filled[0], 20, 3) && filled[1] === 0 && near(filled[2], 80, 3), `el tubo se llena con las máquinas encendidas: ${filled[0]} % con una, ${filled[1]} % sin ninguna, ${filled[2]} % con las cuatro`);
const [dark, lit] = [coreText(0, 4), coreText(4, 4)];
check(/apagado/.test(dark[0]) && !/apagado/.test(lit.join(" ")) && lit[0] === LAB.corePanel.lit, `apagado: «${dark[0]}»; encendido: «${lit[0]}»`);
await close(t);
await useIt(t, [ANTENNA.x, ANTENNA.z + 2.2], 1600);
const dish = await read(t);
check(dish?.object === "maquina" && dish.title === signalCard().title && dish.text.join("|") === signalCard().paragraphs.join("|"), `y la antena (el contacto), también («${dish?.title}»: ${dish?.text[0]})`);
await close(t);
await t.done();

t = await open({ viewport: { width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true }, mobile: true, query: "?world=cosmic" });
await t.enter();
await t.evaluate(() => window.__world.lab.quest.switchOn("dosia"));
await useIt(t, [MACHINES.dosia.use.x + 0.4, MACHINES.dosia.use.z + 0.9]);
const pocket = await read(t);
const upright = await t.evaluate(() => { const card = document.querySelector(".modal__card"), phones = card.querySelector(".maquina__phones").getBoundingClientRect(), text = card.querySelector(".maquina__text").getBoundingClientRect(), tube = card.querySelector(".maquina__tube").getBoundingClientRect(); return { below: text.top >= phones.bottom - 2, tube: tube.width }; });
check(pocket?.mobile && pocket.fits && pocket.wide > 0.88 && upright.below && upright.tube < 16, `en móvil: la máquina en vertical, las pantallas arriba y el texto debajo; el tubo, una franja lateral fina (${Math.round(upright.tube)} px)`);
await t.evaluate(async () => { const { events } = await import("/src/experience/state.js"); events.dispatchEvent(new CustomEvent("achievement", { detail: { id: "primeros-pasos" } })); });
await wait(900);
const notice = await t.evaluate(() => {
 const one = document.querySelector(".medal-notice");
 if (!one) return null;
 const box = one.getBoundingClientRect(), top = document.elementsFromPoint(box.left + box.width / 2, box.top + box.height / 2)[0];
 return { text: one.textContent, open: Boolean(document.querySelector(".modal__card")), inside: box.top >= 0 && box.left >= 0 && box.right <= window.innerWidth, above: Number(getComputedStyle(one).zIndex) > Number(getComputedStyle(document.querySelector(".modal")).zIndex), first: top === one || one.contains(top) || getComputedStyle(one).pointerEvents === "none", world: window.__world.ui3d.achievement };
});
check(notice?.open && /^Logro conseguido./.test(notice.text) && notice.inside && notice.above && !notice.world, `un logro que salta con una carta abierta se avisa por encima de ella, no detrás («${notice?.text}»)`);
await t.done();

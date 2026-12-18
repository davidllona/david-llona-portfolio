import { appCard, labCard, projectCard, taleCard } from "../content/cards";
import { contactCard } from "../content/contact";
import { MACHINE_ORDER, MACHINES } from "../content/cosmic";
import { cvCard } from "../content/cv";
import { LAB_PROJECTS } from "../content/lab";
import { PROJECTS } from "../content/projects";
import { FUTURE, STOP_ORDER, STOPS, STORY, TIMELINE } from "../content/twisted";
import "./cv.css";

function h(tag, props, ...children) {
 const element = document.createElement(tag);
 for (const [key, value] of Object.entries(props ?? {})) {
  if (value === null || value === undefined || value === false) continue;
  if (key === "class") element.className = value;
  else element.setAttribute(key, value === true ? "" : value);
 }
 element.append(...children.flat(Infinity).filter((child) => child !== null && child !== undefined && child !== false));
 return element;
}

const outward = (href) => (/^https?:/.test(href) ? { target: "_blank", rel: "noopener noreferrer" } : {});
const list = (items, className) => items?.length && h("ul", { class: className }, items.map((item) => h("li", null, item)));

// Las proporciones vienen en el contenido como «1600 / 704»: con ancho y alto el hueco de la imagen queda reservado antes de que llegue
function picture(image, caption) {
 const [width, height] = (image.ratio ?? "16 / 9").split("/").map((part) => part.trim());
 const img = h("img", { src: image.src, alt: image.alt, width, height, loading: "lazy", decoding: "async" });
 return h("figure", { class: "shot" }, img, caption && h("figcaption", null, caption));
}

function visuals(card) {
 const shots = (card.visuals ?? card.images ?? []).map((one, i) => {
  if (!one) return null;
  if (one.kind === "flow") return h("ol", { class: "flow", "aria-label": "Recorrido" }, one.steps.map((step) => h("li", null, step)));
  return picture(one, card.captions?.[i]);
 });
 return shots.some(Boolean) && h("div", { class: "shots" }, shots);
}

function toolbox(card) {
 if (!card.toolbox) return null;
 return h("div", { class: "toolbox" }, h("h4", null, card.toolboxTitle), h("dl", null, card.toolbox.map(({ group, tools }) => [h("dt", null, group), h("dd", null, tools.join(" · "))])));
}

function action(card) {
 if (!card.link) return null;
 return h("a", { class: "action", href: card.link, download: card.download, ...outward(card.link) }, card.linkLabel);
}

function card(data, level = "h3") {
 const steps = data.steps && h("ol", { class: "steps" }, data.steps.map(([what, detail]) => h("li", null, h("strong", null, what), " ", detail)));
 return h(
  "article",
  { class: "card", style: data.color ? `--tint: ${data.color}` : null },
  h("header", { class: "card__head" }, data.eyebrow && h("p", { class: "card__eyebrow" }, data.eyebrow), h(level, null, data.title), (data.badge || data.statusLabel) && h("span", { class: "badge" }, data.badge ?? data.statusLabel)),
  (data.tagline || data.subtitle) && h("p", { class: "card__tagline" }, data.tagline ?? data.subtitle),
  data.paragraphs.map((text) => h("p", null, text)),
  data.note && h("p", null, data.note),
  data.role && h("p", { class: "card__role" }, data.role),
  steps,
  list(data.features, "features"),
  list(data.tags, "tags"),
  toolbox(data),
  visuals(data),
  h("p", { class: "card__links" }, action(data), data.links?.map((link) => h("a", { href: link.href, ...outward(link.href) }, link.label))),
 );
}

function section(id, title, ...children) {
 return h("section", { class: "block", id, "aria-labelledby": `${id}-titulo` }, h("h2", { id: `${id}-titulo` }, title), children);
}

function timeline() {
 return h(
  "article",
  { class: "card" },
  h("header", { class: "card__head" }, h("p", { class: "card__eyebrow" }, TIMELINE.place), h("h3", null, TIMELINE.title)),
  h("ol", { class: "timeline" }, TIMELINE.milestones.map((step) => h("li", null, h("strong", null, step.when), h("p", null, step.what), list(step.tools, "tags")))),
 );
}

const about = [taleCard("historia", { ...STORY, paragraphs: [STORY.headline, ...STORY.paragraphs] }), ...STOP_ORDER.map((id) => taleCard(id, STOPS[id])), taleCard("observatorio", FUTURE)];

document
 .getElementById("contenido")
 .append(
  section("proyectos", "Proyectos", PROJECTS.map((project, i) => card(projectCard(project, i, PROJECTS.length))), h("h3", { class: "block__sub" }, "Experimentos con Three.js"), LAB_PROJECTS.map((experiment) => card(labCard(experiment)))),
  section("apps", "Apps propias", MACHINE_ORDER.map((id) => card(appCard(id, MACHINES[id])))),
  section("sobre-mi", "Sobre mí", about.slice(0, -1).map((one) => card(one)), timeline(), card(about.at(-1))),
  section("cv", "CV", card(cvCard())),
  section("contacto", "Contacto", card({ ...contactCard(), eyebrow: null })),
 );

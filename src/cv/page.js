import { projectCard, storeLinks, TALE_CARDS } from "../content/cards.js";
import { CONTACT_LINKS, EMAIL } from "../content/contact.js";
import { MACHINES } from "../content/cosmic.js";
import { CV } from "../content/cv.js";
import { ABOUT, FILES, HISTORY, LANGUAGES, LAST_CHANGE, README, RELEASES, TEAM, WOODY_FILE } from "../content/repository.js";
import { DOG, ICONS, LOGO } from "./icons.js";
import { href } from "./routes.js";

const escape = (text) => text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/"/g, "&quot;");
const each = (items, draw) => items.map(draw).join("");
const outward = (href) => (/^https?:/.test(href) ? ' target="_blank" rel="noopener noreferrer"' : "");
const chips = (items) => `<ul class="chips">${each(items, (item) => `<li>${escape(item)}</li>`)}</ul>`;

// El texto entero está siempre en la página: lo que se escribe letra a letra es el recorte de cada trozo, que en el móvil puede saltar de renglón
function typed(tokens, pace, dress = () => "") {
 let start = 0;
 return tokens
  .map((token) => {
   const html = `<span class="typed ${dress(token)}" style="--n:${token.length};--from:${start};--pace:${pace}ms">${escape(token)}</span>`;
   start += token.length + 1;
   return html;
  })
  .join(" ");
}

const TABS = [
 { id: "codigo", label: "Código", icon: ICONS.code, slug: "" },
 { id: "apps", label: "Apps", icon: ICONS.apps, slug: "apps", count: RELEASES.length },
 { id: "recorrido", label: "Recorrido", icon: ICONS.history, slug: "recorrido" },
];

const tab = (current) => ({ id, label, icon, slug, count }) =>
 `<a class="tab" id="tab-${id}" href="${href(slug)}"${id === current ? ' aria-current="page"' : ""} data-go>${icon}${label}${count ? `<span class="tab__count">${count}</span>` : ""}</a>`;

export const header = (route) => `<header class="top">
 <div class="top__bar">
  <p class="repo">${LOGO}<span class="repo__path"><span class="repo__owner">davidllona</span> / <strong>porfolio</strong></span><span class="repo__badge">Público</span></p>
  <nav class="top__actions" aria-label="Accesos directos">
   <a class="button" href="${CV.file}" download>Descargar CV</a>
   <a class="button button--main" href="/">Ver los tres mundos en 3D ↗</a>
  </nav>
 </div>
 <nav class="tabs" aria-label="Secciones del porfolio">${each(TABS, tab(route.tab))}</nav>
</header>`;

const slugOf = (file) => file.tab ?? file.page ?? (file.project ? file.name : "");

const row = (file, i) => `<li class="row" style="--i:${i}"><a href="${href(slugOf(file))}" data-go>
 <span class="row__icon${file.name.endsWith(".md") ? "" : " row__icon--folder"}">${file.name.endsWith(".md") ? ICONS.file : ICONS.folder}</span>
 <span class="row__name">${file.name}</span><span class="row__what">${escape(file.what)}</span>${file.tech ? `<span class="row__tech">${escape(file.tech)}</span>` : ""}
</a></li>`;

const COMMAND_TONES = { "→": "typed--arrow", "--wcag": "typed--flag" };

const home = () => `<div class="view" data-view="">
 <p class="branch" aria-hidden="true">${ICONS.branch}main</p>
 <section class="panel" aria-label="Archivos">
  <div class="panel__head"><span class="avatar" aria-hidden="true">DL</span><span class="commit"><strong>${LAST_CHANGE.who}</strong> · ${LAST_CHANGE.what}</span><span class="commit__when">${LAST_CHANGE.when}</span></div>
  <ul class="rows">${each(FILES, row)}</ul>
 </section>
 <article class="panel readme" id="leeme">
  <div class="panel__head">${ICONS.book}<span class="mono">README.md</span></div>
  <div class="prose">
   <h1 class="name">${typed(["David", "Llona"], 100)}<span class="cursor" aria-hidden="true"></span></h1>
   <p>${README.intro}</p>
   <h2>${README.method.title}</h2>
   <p class="terminal"><code>${typed(README.method.command, 32, (token) => COMMAND_TONES[token] ?? "")}</code></p>
   <p>${README.method.text}</p>
   <h2>${README.planet.title}</h2>
   <p>${README.planet.before}<a href="/">${README.planet.link}</a>${README.planet.after}</p>
  </div>
 </article>
</div>`;

// Las capturas están en WebP; el build saca de cada una un AVIF, que pesa menos, y un JPEG para quien no entienda ninguno de los dos
export const FORMATS = ["avif", "jpg"];
const as = (src, format) => src.replace(/\.webp$/, `.${format}`);

// La primera de cada página se ve nada más entrar: esa no espera
function picture(image, caption, first) {
 const [width, height] = image.ratio.split("/").map((part) => part.trim());
 const img = `<img src="${as(image.src, "jpg")}" alt="${escape(image.alt)}" width="${width}" height="${height}" ${first ? 'fetchpriority="high"' : 'loading="lazy"'} decoding="async">`;
 return `<figure><picture><source srcset="${as(image.src, "avif")}" type="image/avif"><source srcset="${image.src}" type="image/webp">${img}</picture>${caption ? `<figcaption>${escape(caption)}</figcaption>` : ""}</figure>`;
}

const path = (slug) => `<nav class="path" aria-label="Ruta"><a href="/cv" data-go>porfolio</a> / <span aria-current="page">${slug}</span></nav>`;

const sheet = ({ file, title, tags, lead, paragraphs, role, extra = "" }) => `<article class="view" data-view="${file}">
 ${path(file)}
 <div class="panel readme">
  <div class="panel__head">${ICONS.book}<span class="mono">${file === "woody" ? "WOODY.md" : "README.md"}</span><a class="back" href="/cv" data-go>← volver al porfolio</a></div>
  <div class="prose">
   <h1 tabindex="-1">${escape(title)}</h1>
   ${tags ? chips(tags) : ""}
   ${lead ? `<p class="prose__lead">${escape(lead)}</p>` : ""}
   ${each(paragraphs, (text) => `<p>${escape(text)}</p>`)}
   ${role ? `<p class="mine">${escape(role)}</p>` : ""}
   ${extra}
  </div>
 </div>
</article>`;

function project({ slug, project: one }) {
 const card = projectCard(one);
 const extra = each(card.visuals, (one, i) => (one.kind === "flow" ? `<ol class="flow" aria-label="Recorrido">${each(one.steps, (step) => `<li>${escape(step)}</li>`)}</ol>` : picture(one, null, i === 0)));
 const link = card.link ? `<p><a href="${card.link}"${outward(card.link)}>${card.linkLabel} ↗</a></p>` : "";
 return sheet({ file: slug, title: card.title, tags: [...card.tags, card.badge].filter(Boolean), lead: card.tagline, paragraphs: card.paragraphs, role: card.role, extra: `${link}<div class="shots">${extra}</div>` });
}

function woody() {
 const { photos, captions } = TALE_CARDS.casita;
 return sheet({ file: "woody", title: WOODY_FILE.title, paragraphs: WOODY_FILE.paragraphs, role: WOODY_FILE.role, extra: `<div class="shots shots--pair">${each(photos, (photo, i) => picture(photo, captions[i], i === 0))}</div>` });
}

function release({ app, version, where, status, tone }, i) {
 const { name, tagline, paragraphs } = MACHINES[app];
 const stores = storeLinks(app);
 return `<li class="release" style="--i:${i}">
  <p class="release__side"><span class="release__version">${version}</span>${where ? `<span>${where}</span>` : ""}</p>
  <article class="panel release__card"><h2>${name}</h2><span class="status status--${tone}">${status}</span><p class="release__tagline">${escape(tagline)}</p>${each(paragraphs, (text) => `<p>${escape(text)}</p>`)}${stores.length ? `<p class="release__stores">${each(stores, ({ label, href: to }) => `<a href="${to}"${outward(to)}>${label} ↗</a>`)}</p>` : ""}</article>
 </li>`;
}

const entry = ({ what, when }, i) => `<li style="--i:${i}"><div class="panel"><p>${escape(what)}</p><p class="history__when">${when}</p></div></li>`;

// Apps y recorrido son páginas con su título a la vista, igual que las fichas
const listing = ({ slug, name }, list) => `<div class="view" data-view="${slug}">
 ${path(slug)}
 <h1 class="view__title" tabindex="-1">${name}</h1>
 ${list}
</div>`;

export function view(route) {
 if (route.project) return project(route);
 if (route.slug === "woody") return woody();
 if (route.slug === "apps") return listing(route, `<ol class="releases">${each(RELEASES, release)}</ol>`);
 if (route.slug === "recorrido") return listing(route, `<ol class="history">${each(HISTORY, entry)}</ol>`);
 return home();
}

const CONTACT_ICONS = { Email: ICONS.mail, LinkedIn: ICONS.person, GitHub: ICONS.code };
const contact = ({ label, href: to }) => `<li><a href="${to}"${outward(to)}>${CONTACT_ICONS[label] ?? ICONS.phone}<span>${to.startsWith("mailto:") ? EMAIL : label}</span></a></li>`;
const BY_REACH = ["mailto:", "tel:", "https:"];
const reach = ({ href: to }) => BY_REACH.findIndex((start) => to.startsWith(start));

export const aside = () => `<aside class="side" aria-label="Sobre este porfolio">
 <section><h2>Acerca de</h2><p>${ABOUT.text}</p><p class="side__site"><a href="/">${ICONS.link}davidllona.com</a></p>${chips(ABOUT.topics)}</section>
 <section><h2>Contacto</h2><ul class="contact">${each([...CONTACT_LINKS].sort((a, b) => reach(a) - reach(b)), contact)}</ul></section>
 <section><h2>Colaboradores <span class="tab__count">${TEAM.length}</span></h2><ul class="team">${each(TEAM, ({ name, role }, i) => `<li>${i === 0 ? '<span class="avatar avatar--big" aria-hidden="true">DL</span>' : DOG}<p><strong>${name}</strong><span>${role}</span></p></li>`)}</ul></section>
 <section><h2>Idiomas</h2><div class="languages" aria-hidden="true"><i></i><i></i></div><ul class="legend">${each(LANGUAGES, (language) => `<li>${language}</li>`)}</ul></section>
</aside>`;

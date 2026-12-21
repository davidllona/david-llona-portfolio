import { projectCard, TALE_CARDS } from "../content/cards.js";
import { CONTACT_LINKS, EMAIL } from "../content/contact.js";
import { MACHINES } from "../content/cosmic.js";
import { CV } from "../content/cv.js";
import { PROJECTS } from "../content/projects.js";
import { ABOUT, FILES, HISTORY, LANGUAGES, LAST_CHANGE, README, RELEASES, TEAM, WOODY_FILE } from "../content/repository.js";
import { DOG, ICONS, PLANET } from "./icons.js";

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
 { id: "codigo", label: "Código", icon: ICONS.code, href: "/cv" },
 { id: "apps", label: "Apps", icon: ICONS.apps, href: "/cv?tab=apps", count: RELEASES.length },
 { id: "recorrido", label: "Recorrido", icon: ICONS.history, href: "/cv?tab=recorrido" },
];

const tab = ({ id, label, icon, href, count }, i) =>
 `<a class="tab" role="tab" id="tab-${id}" aria-controls="panel-${id}" aria-selected="${i === 0}" tabindex="${i === 0 ? 0 : -1}" href="${href}"${i ? ` data-title="${label}"` : ""} data-go>${icon}${label}${count ? `<span class="tab__count">${count}</span>` : ""}</a>`;

export const header = () => `<header class="top">
 <div class="top__bar">
  <p class="repo">${PLANET}<span class="repo__path"><span class="repo__owner">davidllona</span> / <strong>porfolio</strong></span><span class="repo__badge">Público</span></p>
  <nav class="top__actions" aria-label="Accesos directos">
   <a class="button" href="${CV.file}" download>Descargar CV</a>
   <a class="button button--main" href="/">Ver los tres mundos en 3D ↗</a>
  </nav>
 </div>
 <div class="tabs" role="tablist" aria-label="Secciones del porfolio">${each(TABS, tab)}</div>
</header>`;

function href(file) {
 if (file.tab) return `/cv?tab=${file.tab}`;
 return file.project || file.page ? `/cv?p=${file.page ?? file.name}` : "/cv";
}

const row = (file, i) => `<li class="row" style="--i:${i}"><a href="${href(file)}" data-go>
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

function picture(image, caption) {
 const [width, height] = (image.ratio ?? "4 / 5").split("/").map((part) => part.trim());
 return `<figure><img src="${image.src}" alt="${escape(image.alt)}" width="${width}" height="${height}" loading="lazy" decoding="async">${caption ? `<figcaption>${escape(caption)}</figcaption>` : ""}</figure>`;
}

const sheet = ({ file, title, tags, lead, paragraphs, role, extra = "" }) => `<article class="view" data-view="${file}" data-title="${escape(title)}" hidden>
 <nav class="path" aria-label="Ruta"><a href="/cv" data-go>porfolio</a> / <span aria-current="page">${file}</span></nav>
 <div class="panel readme">
  <div class="panel__head">${ICONS.book}<span class="mono">${file === "woody" ? "WOODY.md" : "README.md"}</span><a class="back" href="/cv" data-go>← volver</a></div>
  <div class="prose">
   <h1 tabindex="-1">${escape(title)}</h1>
   ${tags ? chips(tags) : ""}
   ${lead ? `<p class="prose__lead">${escape(lead)}</p>` : ""}
   ${each(paragraphs, (text) => `<p>${escape(text)}</p>`)}
   <p class="mine">${escape(role)}</p>
   ${extra}
  </div>
 </div>
</article>`;

function project(file) {
 const card = projectCard(PROJECTS.find((one) => one.id === file.project));
 const extra = each(card.visuals, (one) => (one.kind === "flow" ? `<ol class="flow" aria-label="Recorrido">${each(one.steps, (step) => `<li>${escape(step)}</li>`)}</ol>` : picture(one)));
 const link = card.link ? `<p><a href="${card.link}"${outward(card.link)}>${card.linkLabel} ↗</a></p>` : "";
 return sheet({ file: file.name, title: card.title, tags: [...card.tags, card.badge].filter(Boolean), lead: card.tagline, paragraphs: card.paragraphs, role: card.role ?? "[qué hice yo en este proyecto]", extra: `${link}<div class="shots">${extra}</div>` });
}

function woody() {
 const { photos, captions } = TALE_CARDS.casita;
 return sheet({ file: "woody", title: WOODY_FILE.title, paragraphs: WOODY_FILE.paragraphs, role: WOODY_FILE.role, extra: `<div class="shots shots--pair">${each(photos, (photo, i) => picture(photo, captions[i]))}</div>` });
}

function release({ app, version, where, status, tone }, i) {
 const { name, tagline, paragraphs } = MACHINES[app];
 return `<li class="release" style="--i:${i}">
  <p class="release__side"><span class="release__version">${version}</span>${where ? `<span>${where}</span>` : ""}</p>
  <article class="panel release__card"><h2>${name}</h2><span class="status status--${tone}">${status}</span><p class="release__tagline">${escape(tagline)}</p>${each(paragraphs, (text) => `<p>${escape(text)}</p>`)}</article>
 </li>`;
}

const entry = ({ what, when }, i) => `<li style="--i:${i}"><div class="panel"><p>${escape(what)}</p><p class="history__when">${when}</p></div></li>`;

const panel = (id, content, open = false) => `<div class="tabpanel" role="tabpanel" id="panel-${id}" aria-labelledby="tab-${id}"${open ? "" : " hidden"}>${content}</div>`;

export const main = () =>
 [
  panel("codigo", home() + each(FILES.filter((file) => file.project), project) + woody(), true),
  panel("apps", `<h1 class="hidden">Apps propias</h1><ol class="releases">${each(RELEASES, release)}</ol>`),
  panel("recorrido", `<h1 class="hidden">Recorrido</h1><ol class="history">${each(HISTORY, entry)}</ol>`),
 ].join("");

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

// Lo que lee un buscador, sin ejecutar JavaScript: el HTML que deja el build en dist/ para cada dirección del sitemap.
// node tests/seo.mjs [http://localhost:4173]   con una dirección, además prueba las redirecciones y el 404 contra ese servidor
import { existsSync, readFileSync } from "node:fs";
import { PROJECTS } from "../src/content/projects.js";
import { FILES, HISTORY, PROFILE, README, RELEASES } from "../src/content/repository.js";
import { MACHINES } from "../src/content/cosmic.js";
import { SITE } from "../src/content/site.js";

const server = process.argv[2]?.replace(/\/$/, "");
let failed = 0;
const check = (ok, text) => {
 console.log(`${ok ? "OK   " : "FALLO"} ${text}`);
 if (!ok) failed += 1;
};
const unescape = (text) => text.replace(/&quot;/g, '"').replace(/&lt;/g, "<").replace(/&amp;/g, "&");
const pick = (html, pattern) => [...html.matchAll(pattern)].map((match) => unescape(match[1]));
const words = (html) => unescape(html.replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/g, "").replace(/<[^>]+>/g, " ")).replace(/\s+/g, " ");

const sitemap = readFileSync("dist/sitemap.xml", "utf8");
const urls = pick(sitemap, /<loc>([^<]+)<\/loc>/g);
const slugs = FILES.filter((file) => file.project).map((file) => file.name);
const expected = ["/", "/cv", ...slugs.map((slug) => `/cv/${slug}`), "/cv/woody", "/cv/apps", "/cv/recorrido"].map((path) => SITE + path);
check(expected.every((url) => urls.includes(url)) && urls.length === expected.length, `el sitemap trae las ${expected.length} direcciones`);
check(pick(sitemap, /<lastmod>([^<]+)<\/lastmod>/g).every((date) => /^\d{4}-\d{2}-\d{2}$/.test(date) && date <= new Date().toISOString().slice(0, 10)), "cada una con la fecha de su último cambio");

const MAIN = {
 "/": () => [PROFILE.name, README.intro, ...PROJECTS.map((project) => project.name)],
 "/cv": () => [README.intro, README.method.text, ...FILES.map((file) => file.what)],
 "/cv/apps": () => RELEASES.flatMap(({ app }) => [MACHINES[app].name, ...MACHINES[app].paragraphs]),
 "/cv/recorrido": () => HISTORY.map(({ what }) => what),
 "/cv/woody": () => ["Woody"],
};
const seen = { title: new Map(), description: new Map(), canonical: new Map() };
for (const url of urls) {
 const path = url.slice(SITE.length), file = `dist${path === "/" ? "" : path}/index.html`;
 if (!existsSync(file)) {
  check(false, `${path}: no hay ${file}`);
  continue;
 }
 const html = readFileSync(file, "utf8"), text = words(html);
 const [title] = pick(html, /<title>([^<]*)<\/title>/g), [description] = pick(html, /<meta name="description" content="([^"]*)"/g), [canonical] = pick(html, /<link rel="canonical" href="([^"]*)"/g);
 const h1 = pick(html, /<h1[^>]*>([\s\S]*?)<\/h1>/g).map((one) => one.replace(/<[^>]+>/g, "").replace(/\s+/g, " ").trim());
 check(h1.length === 1 && h1[0].length > 0, `${path}: un solo h1 («${h1.join("», «")}»)`);
 check(title?.length > 10 && title.length < 60, `${path}: título de ${title?.length} caracteres («${title}»)`);
 check(description?.length >= 120 && description.length <= 155, `${path}: descripción de ${description?.length} caracteres`);
 check(canonical === url && pick(html, /<meta property="og:url" content="([^"]*)"/g)[0] === url, `${path}: canonical y og:url son su dirección`);
 for (const [kind, value] of [["title", title], ["description", description], ["canonical", canonical]]) {
  check(!seen[kind].has(value), `${path}: ${kind} distinto del resto${seen[kind].has(value) ? ` (igual que ${seen[kind].get(value)})` : ""}`);
  seen[kind].set(value, path);
 }
 const [image] = pick(html, /<meta property="og:image" content="([^"]*)"/g);
 check(image?.startsWith(SITE) && existsSync(`dist${image.slice(SITE.length)}`) && html.includes('name="twitter:card"'), `${path}: imagen al compartir (${image?.slice(SITE.length)})`);
 check(/<html lang="es">/.test(html), `${path}: en español`);
 const project = PROJECTS.find((one) => FILES.some((entry) => entry.project === one.id && `/cv/${entry.name}` === path));
 const main = project ? [project.name, project.description, project.role, ...project.tags] : MAIN[path]();
 const missing = main.filter((piece) => !text.includes(piece));
 check(missing.length === 0, `${path}: el texto principal está en el HTML${missing.length ? ` (falta: ${missing.join(" | ").slice(0, 120)})` : ""}`);
 let types = [];
 try {
  types = JSON.parse(pick(html, /<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)[0].replace(/\\u003c/g, "<"))["@graph"].map((node) => node["@type"]);
 } catch {
  types = [];
 }
 const wanted = project ? ["CreativeWork", "BreadcrumbList"] : path === "/" || path === "/cv" ? ["ProfilePage", "Person", "WebSite"] : ["WebPage", "BreadcrumbList"];
 check(wanted.every((type) => types.includes(type)), `${path}: datos estructurados (${types.join(", ")})`);
 const images = pick(html, /(<img [^>]*>)/g).filter((tag) => !tag.includes('aria-hidden="true"') && !tag.includes('alt=""'));
 check(images.every((tag) => /alt="[^"]+"/.test(tag) && /width="\d+"/.test(tag) && /height="\d+"/.test(tag)), `${path}: ${images.length} imágenes con texto alternativo y tamaño`);
 const vague = pick(html, /<a [^>]*>([\s\S]*?)<\/a>/g).map((one) => one.replace(/<[^>]+>/g, "").trim()).filter((one) => /^(aquí|clic|pincha|más|ver más|leer más)$/i.test(one) || !one);
 check(vague.length === 0, `${path}: los enlaces dicen a dónde van`);
}

const old = readFileSync("dist/antiguo/index.html", "utf8");
check(old.includes('<meta name="robots" content="noindex" />') && old.includes(`<link rel="canonical" href="${SITE}/" />`), "/antiguo no se indexa y cede el sitio a la portada");
const robots = readFileSync("dist/robots.txt", "utf8");
check(robots.includes("Disallow: /antiguo/") && robots.includes(`Sitemap: ${SITE}/sitemap.xml`), "robots.txt deja pasar, cierra /antiguo/ y apunta al sitemap");

if (server) {
 const MOVED = { "/cv?p=nenelandia": "/cv/nenelandia", "/cv?p=woody": "/cv/woody", "/cv?tab=apps": "/cv/apps", "/cv?tab=recorrido": "/cv/recorrido" };
 for (const [from, to] of Object.entries(MOVED)) {
  const answer = await fetch(server + from, { redirect: "manual" });
  const where = new URL(answer.headers.get("location") ?? "", server);
  check(answer.status === 308 && where.pathname === to, `${from} redirige con ${answer.status} a ${where.pathname}${where.search}`);
 }
 for (const path of ["/no-existe", "/cv/no-existe"]) {
  const answer = await fetch(server + path);
  check(answer.status === 404 && (await answer.text()).includes("no existe"), `${path} da ${answer.status} con la página propia`);
 }
 for (const url of urls) {
  const answer = await fetch(server + url.slice(SITE.length), { redirect: "manual" });
  check(answer.status === 200, `${url.slice(SITE.length)} responde ${answer.status}`);
 }
}
process.exit(failed ? 1 : 0);

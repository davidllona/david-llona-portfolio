import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";

const MARKS = /<!--(cabeza|cabecera|contenido|lateral)-->/g;
const PUBLIC = "public";
const OLD = "antiguo/index.html";
const LOST = "public/404.html";

// La versión rápida (/cv) sale del build como una página por dirección, con su contenido ya escrito dentro: se pinta, se lee y se indexa sin esperar
// al JavaScript. La web de mayo es una copia ya construida en public/antiguo
export function staticPages() {
 let load = (file) => import(pathToFileURL(resolve(file)).href);
 let template = "";

 async function fill(html, slug) {
  const [{ header, view, aside }, { head, pages }] = await Promise.all([load("src/cv/page.js"), load("tools/seo/head.js")]);
  const page = pages().find((one) => one.slug === slug);
  return html.replace(MARKS, (_, part) => ({ cabeza: () => head(page), cabecera: () => header(page), contenido: () => view(page), lateral: aside })[part]());
 }

 async function cover(html) {
  const [{ head, COVER }, { cover: block }] = await Promise.all([load("tools/seo/head.js"), load("tools/seo/cover.js")]);
  return html.replace("<!--cabeza-->", head(COVER)).replace("<!--portada-->", block());
 }

 // Cada proyecto con capturas se comparte con una suya
 async function shares() {
  const [{ pages, sharePath }, { shareImage }] = await Promise.all([load("tools/seo/head.js"), load("tools/seo/images.js")]);
  return pages().filter((page) => page.project?.images.length).map((page) => ({ path: sharePath(page.slug), draw: () => shareImage(join(PUBLIC, page.project.images[0].src)) }));
 }

 // Las direcciones de antes (?p= y ?tab=) se mudan para siempre a la suya; en Vercel lo hace vercel.json
 function moved(url) {
  if (!/^\/cv\/?$/.test(url.pathname)) return null;
  const slug = url.searchParams.get("p") ?? url.searchParams.get("tab");
  return slug === null ? null : slug === "codigo" ? "/cv" : `/cv/${slug}`;
 }

 const serve = (folder, missing) => (request, response, next) => {
  const url = new URL(request.url, "http://localhost"), to = moved(url);
  if (to) {
   response.writeHead(308, { Location: to });
   return response.end();
  }
  const path = url.pathname.replace(/\/$/, "");
  if (/\.\w+$/.test(path) || path.startsWith("/@") || path.startsWith("/src/") || path.startsWith("/node_modules/")) return next();
  const page = folder(path);
  if (page) request.url = page + url.search;
  else if (path) return missing(response);
  next();
 };

 const lost = (response) => {
  response.writeHead(404, { "Content-Type": "text/html; charset=utf-8" });
  response.end(readFileSync(LOST));
 };

 let out = "dist";

 return {
  name: "paginas-estaticas",
  configResolved(config) {
   out = resolve(config.root, config.build.outDir);
  },
  async buildStart() {
   const { SITE } = await load("src/content/site.js");
   if (!readFileSync(join(PUBLIC, "robots.txt"), "utf8").includes(`Sitemap: ${SITE}/sitemap.xml`)) this.warn("public/robots.txt no apunta al sitemap del dominio de src/content/site.js");
  },
  configureServer(server) {
   load = (file) => server.ssrLoadModule(`/${file}`);
   let slugs = null;
   server.middlewares.use(async (request, response, next) => {
    const share = request.url.startsWith("/og/") && (await shares()).find((one) => one.path === request.url.split("?")[0]);
    if (share) {
     response.writeHead(200, { "Content-Type": "image/jpeg" });
     return response.end(await share.draw());
    }
    slugs = (await load("src/cv/routes.js")).ROUTES.map((one) => one.slug);
    serve((path) => {
     if (path === "/antiguo") return "/antiguo/index.html";
     const [, slug] = path.match(/^\/cv(?:\/([\w-]+))?$/) ?? [];
     return path.startsWith("/cv") && slugs.includes(slug ?? "") ? "/cv/index.html" : null;
    }, lost)(request, response, next);
   });
  },
  configurePreviewServer(server) {
   const out = resolve(server.config.build.outDir);
   server.middlewares.use(serve((path) => (existsSync(join(out, path, "index.html")) ? `${path}/index.html` : null), lost));
  },
  transformIndexHtml: {
   order: "post",
   async handler(html, { path, originalUrl, server }) {
    if (path === "/index.html") return cover(html);
    if (!path.startsWith("/cv/")) return html;
    if (!server) template = html;
    const [, slug = ""] = new URL(originalUrl ?? "/cv", "http://localhost").pathname.match(/^\/cv\/([\w-]+)/) ?? [];
    return fill(html, slug);
   },
  },
  generateBundle: {
   order: "post",
   async handler() {
    const { ROUTES } = await load("src/cv/routes.js");
    for (const { slug } of ROUTES) if (slug) this.emitFile({ type: "asset", fileName: `cv/${slug}/index.html`, source: await fill(template, slug) });
    for (const { path, draw } of await shares()) this.emitFile({ type: "asset", fileName: path.slice(1), source: await draw() });
    this.emitFile({ type: "asset", fileName: "sitemap.xml", source: (await load("tools/seo/sitemap.js")).sitemap() });
   },
  },
  // La web de mayo ya no se indexa (lleva noindex) y además cede el sitio a la portada nueva
  async closeBundle() {
   const file = join(out, OLD);
   if (!existsSync(file)) return;
   const { SITE } = await load("src/content/site.js");
   writeFileSync(file, readFileSync(file, "utf8").replace('<meta name="robots" content="noindex" />', `<meta name="robots" content="noindex" />\n  <link rel="canonical" href="${SITE}/" />`));
  },
 };
}

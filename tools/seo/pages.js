import { existsSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";

const MARKS = /<!--(cabecera|contenido|lateral)-->/g;
const LOST = "public/404.html";

// La versión rápida (/cv) sale del build como una página por dirección, con su contenido ya escrito dentro: se pinta, se lee y se indexa sin esperar
// al JavaScript. La web de mayo es una copia ya construida en public/antiguo
export function staticPages() {
 let load = (file) => import(pathToFileURL(resolve(file)).href);
 let template = "";

 async function fill(html, slug) {
  const [{ header, view, aside }, { ROUTES }] = await Promise.all([load("src/cv/page.js"), load("src/cv/routes.js")]);
  const route = ROUTES.find((one) => one.slug === slug);
  return html.replace(MARKS, (_, part) => ({ cabecera: () => header(route), contenido: () => view(route), lateral: aside })[part]());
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

 return {
  name: "paginas-estaticas",
  configureServer(server) {
   load = (file) => server.ssrLoadModule(`/${file}`);
   let slugs = null;
   server.middlewares.use(async (request, response, next) => {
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
    if (path === "/index.html") return html.replace("<!--portada-->", (await load("tools/seo/cover.js")).cover());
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
   },
  },
 };
}

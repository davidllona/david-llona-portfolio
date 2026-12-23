import { execFileSync } from "node:child_process";
import { SITE } from "../../src/content/site.js";
import { pages } from "./head.js";

const git = (...args) => execFileSync("git", args, { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).trim();

// De qué archivos sale lo que se lee en cada dirección: su último commit es la fecha de la página
const SHARED = ["src/content/repository.js", "src/content/contact.js", "src/content/cv.js"];
function sources(page) {
 if (page.path === "/") return ["index.html", "src/content/projects.js", ...SHARED];
 if (page.project) return ["src/content/projects.js", ...page.project.images.map((image) => `public${image.src}`)];
 if (page.slug === "woody") return ["src/content/repository.js", "src/content/cards.js", "public/images/woody"];
 if (page.slug === "apps") return ["src/content/repository.js", "src/content/cosmic.js"];
 return page.slug ? ["src/content/repository.js"] : SHARED;
}

// Vercel clona solo los últimos commits y con eso las fechas saldrían mal: se pide el historial entero y, si no se puede, vale la del commit más antiguo que haya
function wholeHistory() {
 try {
  if (git("rev-parse", "--is-shallow-repository") === "true") git("fetch", "--unshallow", "--quiet");
 } catch {
  return;
 }
}

function changed(files) {
 try {
  return git("log", "-1", "--format=%cs", "--", ...files) || git("log", "-1", "--format=%cs");
 } catch {
  return new Date().toISOString().slice(0, 10);
 }
}

export function sitemap() {
 wholeHistory();
 const urls = pages().map((page) => ` <url>\n  <loc>${SITE}${page.path}</loc>\n  <lastmod>${changed(sources(page))}</lastmod>\n </url>`);
 return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join("\n")}\n</urlset>\n`;
}

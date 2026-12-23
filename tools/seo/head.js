import { PROFILE } from "../../src/content/repository.js";
import { SHARE_IMAGE, SITE } from "../../src/content/site.js";
import { ROUTES, href } from "../../src/cv/routes.js";

export const SHARE_SIZE = { width: 1200, height: 630 };
export const sharePath = (slug) => `/og/${slug}.jpg`;

const escape = (text) => text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/"/g, "&quot;");
const absolute = (path) => SITE + path;

export const COVER = {
 path: "/",
 name: PROFILE.name,
 title: `${PROFILE.name} | ${PROFILE.job} en ${PROFILE.city}`,
 description: `Porfolio de ${PROFILE.name}, ${PROFILE.job.toLowerCase()} y ${PROFILE.field} en ${PROFILE.city}: tres mundos en 3D para recorrer con Woody: proyectos, apps propias, CV y contacto.`,
};

export const pages = () => [COVER, ...ROUTES.map((route) => ({ ...route, path: href(route.slug) }))];

export function head(page) {
 const first = page.project?.images[0];
 const image = first ? { url: absolute(sharePath(page.slug)), type: "image/jpeg", alt: first.alt } : { url: absolute(SHARE_IMAGE.src), type: SHARE_IMAGE.type, alt: SHARE_IMAGE.alt };
 const url = absolute(page.path);
 return `<title>${escape(page.title)}</title>
  <meta name="description" content="${escape(page.description)}" />
  <link rel="canonical" href="${url}" />
  <meta property="og:type" content="${page.project ? "article" : "website"}" />
  <meta property="og:site_name" content="${PROFILE.name}" />
  <meta property="og:locale" content="es_ES" />
  <meta property="og:title" content="${escape(page.title)}" />
  <meta property="og:description" content="${escape(page.description)}" />
  <meta property="og:url" content="${url}" />
  <meta property="og:image" content="${image.url}" />
  <meta property="og:image:type" content="${image.type}" />
  <meta property="og:image:width" content="${SHARE_SIZE.width}" />
  <meta property="og:image:height" content="${SHARE_SIZE.height}" />
  <meta property="og:image:alt" content="${escape(image.alt)}" />
  <meta name="twitter:card" content="summary_large_image" />
  <meta name="twitter:title" content="${escape(page.title)}" />
  <meta name="twitter:description" content="${escape(page.description)}" />
  <meta name="twitter:image" content="${image.url}" />`;
}

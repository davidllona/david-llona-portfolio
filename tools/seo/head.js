import { CONTACT_LINKS, EMAIL } from "../../src/content/contact.js";
import { PROFILE, README } from "../../src/content/repository.js";
import { LOGO_IMAGE, SHARE_IMAGE, SITE } from "../../src/content/site.js";
import { TOOLBOX } from "../../src/content/tools.js";
import { ROUTES, href } from "../../src/cv/routes.js";

export const SHARE_SIZE = { width: 1200, height: 630 };
export const sharePath = (slug) => `/og/${slug}.jpg`;

const escape = (text) => text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/"/g, "&quot;");
const absolute = (path) => SITE + path;
const PERSON = `${SITE}/#david-llona`, WEBSITE = `${SITE}/#web`;

export const COVER = {
 path: "/",
 name: PROFILE.name,
 title: `${PROFILE.name} | ${PROFILE.job} en ${PROFILE.city}`,
 description: `Porfolio de ${PROFILE.name}, ${PROFILE.job.toLowerCase()} y ${PROFILE.field} en ${PROFILE.city}: tres mundos en 3D para recorrer con Woody: proyectos, apps propias, CV y contacto.`,
};

export const pages = () => [COVER, ...ROUTES.map((route) => ({ ...route, path: href(route.slug) }))];

const person = () => ({
 "@type": "Person",
 "@id": PERSON,
 name: PROFILE.name,
 jobTitle: PROFILE.job,
 description: README.intro,
 url: absolute("/"),
 image: absolute(LOGO_IMAGE),
 email: EMAIL,
 sameAs: CONTACT_LINKS.filter(({ href: to }) => to.startsWith("https:")).map(({ href: to }) => to),
 knowsAbout: TOOLBOX.flatMap(({ tools }) => tools),
 worksFor: { "@type": "Organization", name: PROFILE.company },
});

const website = () => ({ "@type": "WebSite", "@id": WEBSITE, url: absolute("/"), name: PROFILE.name, inLanguage: "es", publisher: { "@id": PERSON } });

const crumbs = (page) => ({
 "@type": "BreadcrumbList",
 itemListElement: [
  { "@type": "ListItem", position: 1, name: "Porfolio", item: absolute("/cv") },
  { "@type": "ListItem", position: 2, name: page.name, item: absolute(page.path) },
 ],
});

function graph(page, image) {
 const url = absolute(page.path);
 if (!page.slug) return [{ "@type": "ProfilePage", "@id": url, url, name: page.title, description: page.description, inLanguage: "es", isPartOf: { "@id": WEBSITE }, mainEntity: { "@id": PERSON } }, person(), website()];
 const author = { "@type": "Person", "@id": PERSON, name: PROFILE.name, url: absolute("/") };
 const { project } = page;
 const work = project
  ? { "@type": "CreativeWork", "@id": `${url}#proyecto`, name: project.name, headline: project.tagline, description: project.description, url, creator: author, keywords: project.tags.join(", "), inLanguage: "es", ...(image.own ? { image: image.url } : {}), ...(project.year ? { dateCreated: project.year } : {}) }
  : { "@type": "WebPage", "@id": url, url, name: page.name, description: page.description, inLanguage: "es", isPartOf: { "@id": WEBSITE, "@type": "WebSite", url: absolute("/"), name: PROFILE.name }, author };
 return [work, crumbs(page)];
}

export function head(page) {
 const first = page.project?.images[0];
 const image = first ? { own: true, url: absolute(sharePath(page.slug)), type: "image/jpeg", alt: first.alt } : { url: absolute(SHARE_IMAGE.src), type: SHARE_IMAGE.type, alt: SHARE_IMAGE.alt };
 const url = absolute(page.path);
 const ld = JSON.stringify({ "@context": "https://schema.org", "@graph": graph(page, image) }).replace(/</g, "\\u003c");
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
  <meta name="twitter:image" content="${image.url}" />
  <script type="application/ld+json">${ld}</script>`;
}

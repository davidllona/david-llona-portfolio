import { CONTACT_LINKS } from "../../src/content/contact.js";
import { CV } from "../../src/content/cv.js";
import { FILES, PROFILE, README } from "../../src/content/repository.js";
import { ROUTES, href } from "../../src/cv/routes.js";

const escape = (text) => text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/"/g, "&quot;");
const PROFILES = CONTACT_LINKS.filter(({ label }) => ["LinkedIn", "GitHub"].includes(label));

// Lo que lleva la portada en el HTML hasta que React monta el planeta: es lo que lee un buscador y lo que ve quien no tiene JavaScript
export const cover = () => `<div class="cover">
 <h1>${PROFILE.name}</h1>
 <p>${escape(README.intro)}</p>
 <noscript><p>Los tres mundos en 3D necesitan JavaScript. Todo lo demás está aquí:</p></noscript>
 <h2>Proyectos</h2>
 <ul>
${ROUTES.filter((route) => route.project).map((route) => `  <li><a href="${href(route.slug)}">${escape(route.name)}</a> · ${escape(FILES.find((file) => file.name === route.slug).what)}</li>`).join("\n")}
 </ul>
 <p class="cover__links"><a href="/cv">Porfolio sin 3D: proyectos, apps y recorrido</a><a href="${CV.file}">CV en PDF</a>${PROFILES.map(({ label, href: to }) => `<a href="${to}" rel="noopener">${label} de ${PROFILE.name}</a>`).join("")}</p>
</div>`;

import { MACHINES } from "../content/cosmic.js";
import { PROJECTS } from "../content/projects.js";
import { FILES, HISTORY, PROFILE, RELEASES, WOODY_FILE } from "../content/repository.js";

export const href = (slug) => (slug ? `/cv/${slug}` : "/cv");

const SIGNED = ` | ${PROFILE.name}`;
// Google corta los títulos hacia los 60 caracteres: se queda la variante más completa que quepa
const titled = (...options) => options.find((one) => one.length < 60) ?? options.at(-1);

// Entre 120 y 155 caracteres, que es lo que enseña Google: frases enteras mientras hagan falta y, si se pasa, corte en frase o en palabra
function summary(...sentences) {
 let text = "";
 for (const one of sentences.filter(Boolean)) {
  if (text.length >= 120) break;
  text = text ? `${text} ${one}` : one;
 }
 if (text.length <= 155) return text;
 const cut = text.slice(0, 155), stop = cut.lastIndexOf(". ") + 1;
 return stop >= 120 ? cut.slice(0, stop) : `${cut.slice(0, cut.lastIndexOf(" ", 153)).replace(/[,;:.]$/, "")}…`;
}

const apps = RELEASES.map(({ app }) => MACHINES[app]);
const listed = (names) => `${names.slice(0, -1).join(", ")} y ${names.at(-1)}`;

const home = {
 slug: "",
 tab: "codigo",
 name: PROFILE.name,
 title: titled(`${PROFILE.name} | Porfolio y CV: proyectos, apps y recorrido`),
 description: summary(`Porfolio de ${PROFILE.name}, ${PROFILE.job.toLowerCase()} y ${PROFILE.field} en ${PROFILE.city}: ${PROJECTS.length} proyectos, ${RELEASES.length} apps propias, recorrido, CV en PDF y contacto. Sin 3D.`),
};

const project = (file) => {
 const one = PROJECTS.find(({ id }) => id === file.project);
 return {
  slug: file.name,
  tab: "codigo",
  project: one,
  name: one.name,
  title: titled(`${one.name} · ${file.tech}${SIGNED}`, `${one.name}${SIGNED}`, one.name),
  description: summary(one.description, one.role, `Hecho con ${listed(one.tags)}.`),
 };
};

const woody = {
 slug: "woody",
 tab: "codigo",
 name: WOODY_FILE.title,
 title: titled(`${WOODY_FILE.title}, ${FILES.find((file) => file.page === "woody").what.toLowerCase()}${SIGNED}`),
 description: summary(`${WOODY_FILE.title}, el copiloto del porfolio de ${PROFILE.name}.`, ...WOODY_FILE.paragraphs, WOODY_FILE.role),
};

const releases = {
 slug: "apps",
 tab: "apps",
 name: "Apps propias",
 title: titled(`Apps propias: ${listed(apps.map((app) => app.name))}${SIGNED}`, `Apps propias${SIGNED}`),
 description: summary(`Las ${RELEASES.length} apps propias de ${PROFILE.name}.`, ...apps.map((app) => `${app.name}: ${app.tagline.toLowerCase()}.`)),
};

const history = {
 slug: "recorrido",
 tab: "recorrido",
 name: "Recorrido",
 title: titled(`Recorrido profesional${SIGNED}`),
 description: summary(`El recorrido de ${PROFILE.name}, ${PROFILE.job.toLowerCase()} en ${PROFILE.city}: ${HISTORY.map(({ what }) => what).join("; ")}.`),
};

export const ROUTES = [home, ...FILES.filter((file) => file.project).map(project), woody, releases, history];

export const routeAt = (path) => {
 const slug = path.replace(/\/$/, "").replace(/^\/cv\/?/, "");
 return ROUTES.find((one) => one.slug === slug) ?? null;
};

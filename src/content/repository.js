// La versión sin 3D (/cv) se presenta como un repositorio: aquí, sus carpetas, su historial y su columna lateral.
// Los textos de los proyectos y de las apps son los mismos que los de los mundos
export const FILES = [
 { name: "nenelandia", project: "nenelandia", what: "Migración de PrestaShop 1.7 a 9.1", tech: "PrestaShop" },
 { name: "staging-por-ramas", project: "staging", what: "Una copia de la web por cada rama", tech: "WordPress" },
 { name: "email-banca", project: "banca", what: "Newsletters y journeys de alta de tarjetas", tech: "Adobe Campaign" },
 { name: "configurador-temyplast", project: "temyplast", what: "La alfombra en tiempo real", tech: "Canvas 2D" },
 { name: "alborada-leroy-merlin", project: "alborada", what: "Pedidos por punchout agrupados en packs", tech: "PHP" },
 { name: "diplomas-3d", project: "diplomas", what: "Diplomas que se generan al vuelo", tech: "Three.js" },
 { name: "apps", tab: "apps", what: "Dosia, Epidos, Chuchómetro y Nokei", tech: "iOS · Android" },
 { name: "WOODY.md", page: "woody", what: "El copiloto" },
 { name: "README.md", what: "Quién soy" },
];

export const LAST_CHANGE = { who: "David", what: "IA con IBM y este porfolio", when: "último cambio: hoy" };

export const PROFILE = { name: "David Llona", job: "Desarrollador frontend", field: "martech", city: "Madrid", company: "Ádraba" };

export const README = {
 intro: `${PROFILE.job} y ${PROFILE.field} en ${PROFILE.city}. Llevo 3 años, casi todos en banca: BBVA con Accenture y Banco Sabadell con ${PROFILE.company}.`,
 method: { title: "Cómo trabajo", command: ["$", "boceto", "→", "ideas", "→", "agrupo", "→", "código", "→", "pruebo", "--wcag"], text: "Antes de tocar código, dibujo. Nada sale sin probarlo y sin pasar accesibilidad, ni en web ni en email." },
 planet: { title: "La versión en 3D", before: "Esto es la versión rápida. En ", link: "davidllona.com", after: " están los tres mundos, con Woody de guía." },
};

export const WOODY_FILE = {
 title: "Woody",
 paragraphs: ["Es un border collie con mastín y va a cumplir 4 años. Duerme en el suelo aunque tenga cama."],
 role: "En la versión 3D es el guía de los tres mundos.",
};

export const RELEASES = [
 { app: "dosia", version: "v1 · estable", where: "Google Play y App Store", status: "Publicada", tone: "green" },
 { app: "epidos", version: "beta", status: "Prueba cerrada", tone: "amber" },
 { app: "chuchometro", version: "borrador", status: "En construcción", tone: "grey" },
 { app: "viajes", version: "borrador", status: "En construcción", tone: "grey" },
];

export const HISTORY = [
 { what: "IA con IBM y este porfolio", when: "hoy" },
 { what: "Ádraba · Banco Sabadell: email marketing, web y 3D", when: "desde 2024" },
 { what: "Accenture · BBVA: simulador de hipotecas y su automatización", when: "dic 2023 – sep 2024" },
 { what: "Prakticalia y Dinamiq: un planner a medida y muchas webs rápidas", when: "2023" },
 { what: "DAW: Desarrollo de Aplicaciones Web", when: "2020 – 2023" },
];

export const ABOUT = {
 text: "Porfolio de David Llona: web, email marketing y 3D, con la accesibilidad por delante.",
 topics: ["frontend", "martech", "adobe-campaign", "three-js", "accesibilidad", "prestashop", "wordpress"],
};

export const TEAM = [
 { name: PROFILE.name, role: "todo el código" },
 { name: "Woody", role: "border collie con mastín · supervisa desde el suelo" },
];

export const LANGUAGES = ["Español", "Inglés B2"];

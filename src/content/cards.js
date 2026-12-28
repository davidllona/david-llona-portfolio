const projectVisuals = (project) => (project.images.length ? project.images.map((image) => ({ kind: "image", ...image })) : [{ kind: "flow", steps: project.flow }]);

export function projectCard(project, index, total) {
 return {
  variant: "cartel",
  kind: "project",
  eyebrow: `Proyecto ${index + 1} / ${total}`,
  badge: project.year,
  title: project.name,
  tagline: project.tagline,
  paragraphs: [project.description],
  role: project.role,
  tags: project.tags,
  color: project.color,
  visuals: projectVisuals(project),
  link: project.link,
  linkLabel: project.linkLabel ?? "Ver proyecto",
 };
}

export const labCard = (experiment) => ({ kind: "lab", eyebrow: experiment.type, title: experiment.title, paragraphs: [experiment.description], link: experiment.url, linkLabel: "Abrir experimento" });

export const TALE_CARDS = {
 historia: { drawing: "home", subtitle: null, photos: [null, null], captions: [null, null] },
 alquimista: { drawing: "gear", subtitle: null, photos: [null, null], captions: [null, null] },
 casita: {
  drawing: "dog",
  subtitle: "el guía de esta isla",
  portrait: true,
  photos: [
   { src: "/images/woody/woody-cachorro.webp", alt: "Woody de cachorro, tumbado sobre baldosas claras", ratio: "480 / 600" },
   { src: "/images/woody/woody-ahora.webp", alt: "Woody ahora, sentado en un parque con su arnés verde", ratio: "480 / 600" },
  ],
  captions: ["Así llegó", "Así es ahora"],
 },
 invernadero: { drawing: "map", subtitle: null, photos: [null, null], captions: [null, null] },
 torre: { drawing: "clock", scene: "reloj", subtitle: null, photos: [null, null], captions: [null, null] },
 observatorio: { drawing: "star", subtitle: null, photos: [null, null], captions: [null, null] },
};
export function taleCard(id, text) {
 const extra = TALE_CARDS[id] ?? {};
 const paragraphs = text.paragraphs ?? [];
 const note = paragraphs.length > 1 ? paragraphs[paragraphs.length - 1] : null;
 // Solo se cuelgan las fotos que existen: un hueco con un dibujo parece una foto que falta
 const photos = (extra.photos ?? []).map((photo, i) => photo && { ...photo, caption: extra.captions?.[i] ?? null }).filter(Boolean);
 const shown = !text.steps && !extra.scene && photos.length > 0;
 return {
  variant: "colgante",
  kind: "stop",
  stop: id,
  title: text.title,
  subtitle: extra.subtitle ?? text.place ?? null,
  paragraphs: note ? paragraphs.slice(0, -1) : paragraphs,
  note,
  drawing: extra.drawing ?? "star",
  portrait: extra.portrait ?? false,
  images: shown ? photos : null,
  steps: text.steps ?? null,
  scene: extra.scene ?? null,
  captions: shown ? photos.map((photo) => photo.caption) : [],
 };
}

export const APP_STATUS = { published: "Publicada", building: "En construcción" };
export const STORES = [
 { id: "googlePlay", label: "Google Play" },
 { id: "appStore", label: "App Store" },
];
export const APP_CARDS = {
 dosia: {
  status: "published",
  link: null,
  stores: { googlePlay: "https://play.google.com/store/apps/details?id=com.dosia.mobile", appStore: "https://apps.apple.com/es/app/dosia/id6817307810" },
  video: null,
  screens: [
   { src: "/images/apps/dosia.webp", alt: "Pantallas de Dosia: inicio, fármacos, preguntas tipo EIR y recordatorios de medicación", ratio: "680 / 453" },
   { src: "/images/apps/dosia-herramientas.webp", alt: "Dosia en cinco móviles, junto a su logotipo", ratio: "3 / 2" },
  ],
 },
 viajes: {
  status: "building",
  link: null,
  video: null,
  screens: [{ src: "/images/apps/nokei.webp", alt: "Dos pantallas de Nokei sobre un mapa antiguo, con un pasaporte y una tarjeta de embarque", ratio: "680 / 383" }],
 },
 epidos: {
  status: "building",
  link: null,
  video: null,
  screens: [{ src: "/images/apps/epidos.webp", alt: "Tres pantallas de Epidos: entrenamiento del día, series y progreso de fuerza", ratio: "680 / 383" }],
 },
 chuchometro: {
  status: "building",
  link: null,
  video: null,
  screens: [{ src: "/images/apps/chuchometro.webp", alt: "Cinco pantallas de Chuchómetro: mapa de paseo, diario del perro, test y avisos", ratio: "680 / 383" }],
 },
};
// Una tienda sin enlace no existe: ni botón ni hueco
export function storeLinks(id) {
 const { status, stores = {} } = APP_CARDS[id] ?? {};
 if (status !== "published") return [];
 return STORES.filter((store) => stores[store.id]).map((store) => ({ label: store.label, href: stores[store.id] }));
}

export function appCard(id, text, energy) {
 const extra = APP_CARDS[id] ?? {};
 const status = extra.status ?? "building";
 return {
  variant: "maquina",
  kind: "machine",
  machine: id,
  status,
  statusLabel: APP_STATUS[status],
  title: text.name,
  tagline: text.tagline ?? null,
  paragraphs: text.paragraphs ?? [],
  features: text.features ?? null,
  tags: text.tags ?? null,
  energy: energy ? `Energía enviada al núcleo · ${energy[0]}/${energy[1]}` : null,
  level: energy ? energy[0] / energy[1] : null,
  images: extra.screens ?? [null, null],
  video: extra.video ?? null,
  link: status === "published" ? (extra.link ?? null) : null,
  stores: storeLinks(id),
  linkLabel: "Abrir la app",
 };
}

export const WORLD_VARIANT = { living: "cartel", twisted: "colgante", cosmic: "maquina" };

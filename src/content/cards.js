export const PROJECT_CARDS = {
 0: { role: null, images: null },
 1: { role: null, images: null },
 2: { role: null, images: null },
 3: { role: null, images: null },
};
export function projectCard(project, index, total) {
 const extra = PROJECT_CARDS[project.id] ?? {};
 const images = extra.images ?? project.images ?? [];
 return {
  variant: "cartel",
  kind: "project",
  eyebrow: `Proyecto ${index + 1} / ${total}`,
  badge: project.year,
  title: project.name,
  tagline: project.tagline,
  paragraphs: [project.description],
  role: extra.role ?? null,
  tags: project.tags,
  color: project.color,
  images: [images[0] ?? null, images[1] ?? null],
  link: project.link,
  linkLabel: "Ver proyecto",
 };
}

export const TALE_CARDS = {
 historia: { drawing: "home", subtitle: null, photos: [null, null], captions: [null, null] },
 alquimista: { drawing: "gear", subtitle: null, photos: [null, null], captions: [null, null] },
 "casa-arbol": { drawing: "pad", subtitle: null, photos: [null, null], captions: [null, null] },
 casita: { drawing: "dog", subtitle: "el guía de esta isla", photos: [null, null], captions: ["Woody, en casa", "en el suelo, claro"] },
 invernadero: { drawing: "map", subtitle: null, photos: [null, null], captions: [null, null] },
 torre: { drawing: "clock", subtitle: null, photos: [null, null], captions: [null, null] },
 observatorio: { drawing: "star", subtitle: null, photos: [null, null], captions: [null, null] },
};
export function taleCard(id, text) {
 const extra = TALE_CARDS[id] ?? {};
 const paragraphs = text.paragraphs ?? [];
 const note = paragraphs.length > 1 ? paragraphs[paragraphs.length - 1] : null;
 return {
  variant: "colgante",
  kind: "stop",
  stop: id,
  title: text.title,
  subtitle: extra.subtitle ?? text.place ?? null,
  paragraphs: note ? paragraphs.slice(0, -1) : paragraphs,
  note,
  drawing: extra.drawing ?? "star",
  images: extra.photos ?? [null, null],
  captions: [extra.captions?.[0] ?? text.place ?? null, extra.captions?.[1] ?? text.title ?? null],
 };
}

export const APP_STATUS = { published: "Publicada", building: "En construcción" };
export const APP_CARDS = {
 dosia: { status: "published", link: null, video: null, screens: [null, null] },
 viajes: { status: "building", link: null, video: null, screens: [null, null] },
 epidos: { status: "building", link: null, video: null, screens: [null, null] },
 chuchometro: { status: "building", link: null, video: null, screens: [null, null] },
};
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
  energy: energy ? `Energía enviada al núcleo · ${energy[0]}/${energy[1]}` : null,
  images: extra.screens ?? [null, null],
  video: extra.video ?? null,
  link: status === "published" ? (extra.link ?? null) : null,
  linkLabel: "Abrir la app",
 };
}

export const WORLD_VARIANT = { living: "cartel", twisted: "colgante", cosmic: "maquina" };

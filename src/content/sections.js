export const SECTIONS = [
 { id: "proyectos", label: "Proyectos", world: "living", place: "proyectos" },
 { id: "sobre-mi", label: "Sobre mí", world: "twisted", place: "casa-tronco" },
 { id: "cv", label: "CV", world: "living", place: "cv" },
 { id: "contacto", label: "Contacto", world: "cosmic", place: "lab-antena", direct: true },
];

export const TRAVEL_OFFER = {
 living: {
  title: "Eso está en The Living World",
  paragraphs: ["Los proyectos y el CV están en el primer mundo: lo que hago.", "El cohete te lleva en un momento."],
  action: "Viajar a The Living World",
 },
 twisted: {
  title: "«Sobre mí» es ahora otro mundo",
  paragraphs: ["Quién soy se cuenta paseando por The Twisted Moon: cinco paradas en una luna torcida donde siempre es de noche.", "Sube al cohete: te lleva hasta allí."],
  action: "Viajar a The Twisted Moon",
  about: "Leerlo aquí",
 },
};

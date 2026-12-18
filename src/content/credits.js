import RESOURCES from "virtual:creditos";

// Los créditos del autocine; los recursos se leen de docs/CREDITOS.md al compilar
export const CREDITS = {
 roll: [
  { over: "Un portfolio de", title: "David Llona" },
  { over: "con", title: "Woody", under: "como él mismo" },
  { over: "y", title: "el alien", under: "como el anfitrión de The Cosmic Lab" },
  { over: "Al mando del astronauta", title: "tú" },
  { over: "Modelos, música y sonidos", names: RESOURCES.authors, under: "y otros autores de Envato que no firman sus paquetes" },
  { over: "Técnicas adaptadas de", names: RESOURCES.techniques },
  { over: "Letras", names: RESOURCES.fonts },
  { over: "Música de los créditos", names: ["«Silent Movie Piano»"] },
  { title: "Fin", end: true },
 ],
};

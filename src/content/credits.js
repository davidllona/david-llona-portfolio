import RESOURCES from "virtual:creditos";

// Los créditos del autocine; los recursos se leen de docs/CREDITOS.md al compilar.
// Unos 80 segundos: suben durante 72 y el «Fin» se queda quieto en el centro hasta que se funde
export const CREDITS = {
 timing: { length: 80, start: 1.5, hold: 6.5, fade: 1.5 },
 replay: "Ver créditos",
 // El piano de los cortos del autocine
 music: "musica/piano-cine-mudo.mp3",
 close: "Cerrar",
 roll: [
  { over: "Un portfolio de", title: "David Llona" },
  { over: "con", title: "Woody", under: "como él mismo" },
  { over: "y", title: "el alien", under: "como el anfitrión de The Cosmic Lab" },
  { over: "Al mando del astronauta", title: "tú" },
  { over: "Modelos, música y sonidos", names: RESOURCES.authors, under: "y otros autores de Envato que no firman sus paquetes" },
  { over: "Inspiración", names: RESOURCES.inspiration },
  { over: "Letras", names: RESOURCES.fonts },
  { over: "Música de los créditos", names: ["«Silent Movie Piano»"] },
  { title: "Fin", end: true },
 ],
};

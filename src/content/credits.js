// Los créditos del autocine: solo David, Woody y el alien. Los autores de los recursos están en docs/CREDITOS.md.
// Unos 45 segundos: suben durante 37 y el «Fin» se queda quieto en el centro hasta que se funde
export const CREDITS = {
 timing: { length: 45, start: 1.5, hold: 6.5, fade: 1.5 },
 replay: "Ver créditos",
 // El piano de los cortos del autocine
 music: "musica/piano-cine-mudo.mp3",
 close: "Cerrar",
 roll: [
  { over: "Un portfolio de", title: "David Llona" },
  { over: "con", title: "Woody", under: "como él mismo" },
  { over: "y", title: "el alien", under: "como el anfitrión de The Cosmic Lab" },
  { over: "Diseño y desarrollo", title: "David Llona" },
  { over: "Escenas de olfateo", title: "Woody", under: "sin dobles" },
  { over: "Voces en alienígena", title: "el alien", under: "sin subtítulos" },
  { title: "Fin", end: true },
 ],
};

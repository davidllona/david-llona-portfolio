import { emit } from "../experience/state";

// Con «Fin» ya conseguido, los créditos se piden desde el panel de logros: en The Cosmic Lab los recoge el autocine si puede
// sentar al astronauta en un coche; en cualquier otro sitio salen encima de la escena.
// Por eventos, para que el mundo 1 no descargue nada del mundo 3
export function askForCredits() {
 const ask = { taken: false };
 emit("credits", ask);
 if (!ask.taken) emit("credits-reel");
}

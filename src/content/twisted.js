export const CURRENT_COMPANY = null;

export const STOPS = {
 alquimista: {
  place: "Casa del alquimista",
  title: "Cómo trabajo",
  hint: "Cómo trabajo",
  paragraphs: [
   "Antes de tocar código, dibujo. Empiezo por bocetos de la web.",
   "Con proyectos propios como Dosia es distinto: son ideas que voy teniendo, cosas que veo y voy añadiendo. Lo junto todo, lo agrupo y entonces le doy forma.",
  ],
 },
 "casa-arbol": {
  place: "Casa del árbol",
  title: "A qué juego",
  hint: "A qué juego",
  paragraphs: ["Juego un poco a todo, pero lo que más me gusta son los juegos con historia.", "Mis sagas: Assassin's Creed, Resident Evil y Red Dead Redemption."],
 },
 casita: {
  place: "Casita de cuento",
  title: "Woody",
  hint: "Woody",
  paragraphs: ["Woody es un border collie con mastín. Va a cumplir 4 años.", "Lo vimos en un post de Instagram y nos lo trajimos a casa.", "Su manía: dormir en el suelo aunque tenga cama."],
 },
 invernadero: {
  place: "Invernadero",
  title: "Aventurero",
  hint: "Aventurero",
  paragraphs: ["Soy muy aventurero y me gusta aprender cosas nuevas.", "El primer sitio de la lista: Japón. Todavía no he ido. Me engancha toda su cultura."],
 },
};
export const STOP_ORDER = ["alquimista", "casa-arbol", "casita", "invernadero"];

export const TIMELINE = {
 place: "Torre del reloj",
 title: "Mi recorrido",
 milestones: [
  ["2021", "Empiezo a estudiar programación."],
  ["2024", "Termino los estudios."],
  ["BBVA", "Mi primer trabajo serio: cambios en webs y el simulador de hipotecas."],
  [CURRENT_COMPANY ?? "Ahora", "Donde estoy ahora."],
  ["Hoy", "Este porfolio."],
 ],
};

export const FUTURE = {
 place: "Observatorio",
 title: "Lo que viene",
 hint: "Lo que viene",
 paragraphs: ["Quiero llegar más lejos con el 3D.", "Con la IA, cualquiera puede tener una web. Lo difícil ahora es que alguien la recuerde. Por eso hago esto."],
 go: "Viajar a The Cosmic Lab",
 goTo: "cosmic",
};

export const STORY = { place: "Casa sobre tronco", title: "Mi historia" };

export const CLOCK = {
 counter: "Engranajes",
 gear: (have, total) => `Engranaje ${have} de ${total}`,
 again: "Ya tienes este engranaje",
 doorMissing: (have, total) => `El reloj está parado (${have}/${total} engranajes)`,
 doorReady: "Arrancar el reloj",
 doorRunning: "Mi recorrido",
 missing: (left) => (left === 1 ? "Falta un engranaje" : `Faltan ${left} engranajes`),
 started: "El reloj vuelve a andar",
 lantern: "Encender el farolillo",
 next: "Siguiente parada",
};

export const WOODY_CLOCK = {
 arrival: ["Esto es The Twisted Moon. Aquí siempre es de noche… pero yo llevo farol.", "¿Ves la torre? Su reloj está parado: le faltan cuatro engranajes.", "Hay uno en cada parada de la isla. Ven, te llevo al primero."],
 next: {
  alquimista: "El siguiente está en la casa del alquimista, la de las ventanas moradas.",
  "casa-arbol": "El siguiente está en la casa del árbol, cruzando el puente colgante.",
  casita: "El siguiente está en la casita de cuento, junto al río.",
  invernadero: "El siguiente está en el invernadero, el de cristal.",
 },
 allGears: "¡Los cuatro! A la torre: vamos a arrancar ese reloj.",
 doorMissing: "Sin los cuatro engranajes no anda. Yo te llevo a por el que falta.",
 started: "¡Guau! Ya marca tu hora, la de verdad.",
 afterClock: "Queda una cosa: el observatorio. Desde allí se ve lo que viene.",
};

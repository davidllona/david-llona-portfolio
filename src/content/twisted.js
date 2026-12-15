export const STOPS = {
 alquimista: {
  place: "Casa del alquimista",
  title: "Cómo trabajo",
  hint: "Cómo trabajo",
  paragraphs: [
   "Antes de tocar código, dibujo: bocetos de la web y, si hace falta, un prototipo en Figma.",
   "En proyectos propios como Dosia voy apuntando ideas y cosas que veo. Lo junto todo, lo agrupo y entonces le doy forma.",
   "Y nada sale sin probarlo: en los emails del banco, cada envío pasa por sus pruebas y por accesibilidad.",
  ],
  steps: [
   ["Boceto", "papel o Figma"],
   ["Ideas", "lo que voy viendo"],
   ["Agrupo", "y ordeno"],
   ["Código", "HTML, CSS, JS"],
   ["Pruebo", "pruebas y WCAG"],
  ],
 },
 "casa-arbol": {
  place: "Casa del árbol",
  title: "Una consola desenchufada",
  hint: "Usar la consola",
  paragraphs: ["Aquí jugaba David. Los juegos se han mudado a los recreativos de The Cosmic Lab."],
  woody: "¡Está desenchufada! Los juegos se han ido a otro planeta: a The Cosmic Lab. ¿Vamos?",
  go: "Viajar a The Cosmic Lab",
  goTo: "cosmic",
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
  paragraphs: [
   "Soy muy aventurero y me gusta aprender cosas nuevas: ahora mismo, el certificado profesional de IBM en IA.",
   "Hablo español e inglés (B2), y tengo nociones de francés y alemán.",
   "El primer sitio de la lista: Japón. Todavía no he ido, pero me engancha toda su cultura.",
  ],
 },
};
export const STOP_ORDER = ["alquimista", "casa-arbol", "casita", "invernadero"];

export const TIMELINE = {
 place: "Torre del reloj",
 title: "Mi recorrido",
 milestones: [
  { when: "2018 – 2023", what: "Bachillerato de Ciencias y el ciclo de Desarrollo de Aplicaciones Web (DAW). En 2021, un curso de apps móviles.", tools: ["HTML", "CSS", "JavaScript", "Java"] },
  { when: "2023", what: "Primeros trabajos: un planner web a medida en Prakticalia, webs en WordPress en Dinamiq y la app de Betfit.", tools: ["Django", "SQL", "WordPress", "Figma"] },
  { when: "Accenture · BBVA", what: "Frontend en AEM, código migrado a TypeScript, el simulador de hipotecas y tests inestables arreglados para Latinoamérica.", tools: ["AEM", "TypeScript"] },
  { when: "Ádraba · Sabadell", what: "Desde 2024: emails, newsletters y journeys del banco, la migración desde Eloqua, accesibilidad y un simulador de diplomas en 3D.", tools: ["Adobe Campaign", "Eloqua", "WCAG", "Three.js"] },
  { when: "Ádraba · e-commerce", what: "Una tienda migrada de PrestaShop 1.7 a 9.1 con SQL, pedidos B2B con Leroy Merlin y webs en WooCommerce.", tools: ["PrestaShop", "PHP", "SQL"] },
  { when: "Mis apps", what: "Dosia, publicada en Google Play y App Store. Epidos, en prueba cerrada.", tools: ["Kotlin", "Compose", "Firebase"] },
  { when: "Hoy", what: "El certificado de IBM en IA y este porfolio.", tools: ["IA", "React", "Three.js"] },
 ],
};

export const FUTURE = {
 place: "Observatorio",
 title: "Lo que viene",
 hint: "Lo que viene",
 paragraphs: [
  "Quiero llegar más lejos con el 3D: ya lo he llevado a un simulador de diplomas y a este porfolio.",
  "También amplío mi perfil con IA aplicada al desarrollo y a la automatización.",
  "Con la IA, cualquiera puede tener una web. Lo difícil ahora es que alguien la recuerde. Por eso hago esto.",
 ],
 go: "Viajar a The Cosmic Lab",
 goTo: "cosmic",
};

export const STORY = {
 place: "Casa sobre tronco",
 title: "Mi historia",
 headline: "Entre lo visual y lo interactivo",
 paragraphs: [
  "Soy David, desarrollador frontend y martech en Madrid. Llevo 3 años, casi todos en banca: BBVA con Accenture y Banco Sabadell con Ádraba.",
  "Combino la web con el email marketing: newsletters y journeys en Adobe Campaign, accesibilidad en web y email y, cuando el proyecto lo pide, 3D con Three.js.",
  "Empecé explorando la tecnología desde lo físico, construyendo y experimentando.",
 ],
};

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
  "casa-arbol": "El siguiente está en la casa del árbol, cruzando el puente colgante. Hay una consola.",
  casita: "El siguiente está en la casita de cuento, junto al río.",
  invernadero: "El siguiente está en el invernadero, el de cristal.",
 },
 allGears: "¡Los cuatro! A la torre: vamos a arrancar ese reloj.",
 doorMissing: "Sin los cuatro engranajes no anda. Yo te llevo a por el que falta.",
 started: "¡Guau! Ya marca tu hora, la de verdad.",
 afterClock: "Queda una cosa: el observatorio. Desde allí se ve lo que viene.",
};

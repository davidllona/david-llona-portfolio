// Lo que dice Woody. Edita aquí los textos: el juego los lee tal cual.
// Frases cortas (caben mejor en el bocadillo); no hace falta tocar nada más.

// Al aterrizar por primera vez: de uno en uno, se pasan con E o con un clic.
export const WELCOME = [
 "¡Guau! Bienvenido al planeta de David. Yo soy Woody.",
 "Muévete con WASD o las flechas. Shift para correr y Espacio para saltar.",
 "Cuando veas una E sobre algo, acércate y púlsala: así se abre lo que hay dentro.",
 "Si no sabes por dónde ir, pulsa mi botón, arriba, y te llevo yo.",
];

// Una frase la primera vez que se entra en cada zona.
export const ZONE_LINES = {
 proyectos: "Esta es la aldea de proyectos: cada casa guarda uno. Acércate a su escaparate.",
 "casa-arbol": "La casa del árbol. Buen sitio para sentarse un rato y mirar la isla.",
 contacto: "Aquí estaba el contacto. Ahora está en The Cosmic Lab, en la antena; el poste te lleva y te dice su correo.",
 cv: "En este atril está su currículum.",
 observatorio: "El observatorio. Con el telescopio se hace de noche… y otra vez de día.",
 pistas: "¡Las pistas! Coge el balón y prueba a encestar.",
 nave: "La nave. Súbete y verás el planeta entero desde arriba.",
 // The Twisted Moon.
 "luna-nave": "Esto es The Twisted Moon. Aquí siempre es de noche… pero yo llevo farol.",
 "casa-tronco": "La casa del tronco. Dentro está su historia: acércate a la puerta.",
 torre: "La torre del reloj. Con los cuatro engranajes vuelve a andar.",
 // The Cosmic Lab.
 "lab-nave": "Esto es The Cosmic Lab. Aquí se pesa poco: prueba a saltar.",
 "lab-nucleo": "El núcleo. Cada máquina encendida le manda su energía.",
 "lab-antena": "La antena del laboratorio: desde aquí se le envía una señal. LinkedIn, GitHub o un correo.",
};

// Menú del botón «Woody»: a dónde sabe llevar y cómo se le pide.
export const MENU = [
 { place: "proyectos", ask: "Muéstrame proyectos" },
 { place: "cohete", ask: "Llévame al cohete" },
 { place: "contacto", ask: "¿Dónde está Contacto?" },
 { place: "logros", ask: "Enséñame los logros" },
 { place: "lab-antena", ask: "Llévame a la antena (contacto)" },
 // The Twisted Moon.
 { place: "casa-tronco", ask: "Llévame a su historia" },
 { place: "torre", ask: "Súbeme a la torre del reloj" },
 { place: "luna-alquimista", ask: "A la casa del alquimista" },
 { place: "luna-casa-arbol", ask: "A la casa del árbol" },
 { place: "luna-casita", ask: "A la casita de cuento" },
 { place: "luna-invernadero", ask: "Al invernadero" },
 { place: "luna-observatorio", ask: "Al observatorio" },
 // The Cosmic Lab.
 { place: "lab-nucleo", ask: "Llévame al núcleo" },
 { place: "lab-dosia", ask: "A la máquina de Dosia" },
];
export const MENU_FOLLOW = "Acompáñame";
export const MENU_MUTE = "Silenciar consejos";
export const MENU_UNMUTE = "Activar consejos";

// Mientras guía.
export const GUIDE = {
 start: "¡Sígueme!",
 waiting: "¿Vienes? Te espero aquí.",
 stop: "Vale, voy contigo.",
 // Al llegar a cada sitio.
 arrive: {
  proyectos: "Aquí están los proyectos.",
  cohete: "El cohete.",
  contacto: "El contacto está en The Cosmic Lab. Este poste te lleva; y aquí tienes su correo.",
  cv: "Aquí tienes el CV.",
  logros: "El escenario de los logros. Las doradas ya son tuyas.",
  "casa-tronco": "La casa del tronco. Aquí empieza su historia.",
  torre: "La torre del reloj. Mira qué luna.",
  "luna-alquimista": "La casa del alquimista. Acércate a la puerta.",
  "luna-casa-arbol": "La casa del árbol. Aquí juega.",
  "luna-casita": "La casita de cuento. Esta es la mía.",
  "luna-invernadero": "El invernadero. Mira lo que hay entre las plantas.",
  "luna-observatorio": "El observatorio. Asómate al telescopio.",
  "lab-nucleo": "El núcleo. Está esperando energía.",
  "lab-dosia": "La máquina de Dosia. Enciéndela con la E.",
  "lab-antena": "La antena. Envía una señal desde cualquiera de los tres terminales.",
 },
};

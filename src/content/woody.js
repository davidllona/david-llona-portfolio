export const WELCOME = [
 "¡Guau! Bienvenido al planeta de David. Yo soy Woody.",
 "Muévete con WASD o las flechas. Shift para correr y Espacio para saltar.",
 "Cuando veas una E sobre algo, acércate y púlsala: así se abre lo que hay dentro.",
 "Si no sabes por dónde ir, pulsa «Ir a…», arriba, y te llevo yo.",
];

export const ZONE_LINES = {
 proyectos: "Esta es la aldea de proyectos: cada casa guarda uno. Acércate a su escaparate.",
 "casa-arbol": "La casa del árbol. Buen sitio para sentarse un rato y mirar la isla.",
 contacto: "Aquí estaba el contacto. Ahora está en The Cosmic Lab, en la antena; el poste te lleva y te dice su correo.",
 cv: "En esta mesa tiene su currículum.",
 observatorio: "El observatorio. Con el telescopio se hace de noche… y otra vez de día.",
 pistas: "¡Las pistas! Coge el balón y prueba a encestar.",
 nave: "La nave. Súbete y verás el planeta entero desde arriba.",
 "luna-nave": "Esto es The Twisted Moon. Aquí siempre es de noche… pero yo llevo farol.",
 "casa-tronco": "La casa del tronco. Dentro está su historia: acércate a la puerta.",
 torre: "La torre del reloj. Con los tres engranajes vuelve a andar.",
 "lab-nave": "Esto es The Cosmic Lab. Aquí se pesa poco: prueba a saltar.",
 "lab-autocine": "El autocine. Súbete a un coche: yo me siento a tu lado.",
 "lab-recreativos": "Los recreativos. Aquí están sus juegos… y uno mío.",
 "lab-nucleo": "El núcleo. Cada máquina encendida le manda su energía.",
 "lab-antena": "La antena del laboratorio: desde aquí se le envía una señal. LinkedIn, GitHub o un correo.",
 "lab-circuito": "El garaje del circuito. Entra con la E y saca el deportivo: tres vueltas contra el reloj.",
};

export const MENU = [
 { place: "proyectos", ask: "Muéstrame proyectos" },
 { place: "cohete", ask: "Llévame al cohete" },
 { place: "contacto", ask: "¿Dónde está Contacto?" },
 { place: "logros", ask: "Enséñame los logros" },
 { place: "trineo", ask: "Llévame al trineo" },
 { place: "lab-antena", ask: "Llévame a la antena (contacto)" },
 { place: "casa-tronco", ask: "Llévame a su historia" },
 { place: "torre", ask: "Súbeme a la torre del reloj" },
 { place: "luna-alquimista", ask: "A la casa del alquimista" },
 { place: "luna-casita", ask: "A la casita de cuento" },
 { place: "luna-invernadero", ask: "Al invernadero" },
 { place: "luna-observatorio", ask: "Al observatorio" },
 { place: "lab-autocine", ask: "Al autocine" },
 { place: "lab-recreativos", ask: "A los recreativos" },
 { place: "lab-nucleo", ask: "Llévame al laboratorio" },
 { place: "lab-dosia", ask: "A la máquina de Dosia" },
 { place: "lab-circuito", ask: "Al circuito" },
];
export const MENU_BUTTON = "Ir a…";
export const MENU_TITLE = "Woody te lleva";
export const MENU_CV = "Ver el CV";
export const MENU_FOLLOW = "Acompáñame";
export const MENU_MUTE = "Silenciar consejos";
export const MENU_UNMUTE = "Activar consejos";

export const GUIDE = {
 start: "¡Sígueme!",
 waiting: "¿Vienes? Te espero aquí.",
 stop: "Vale, voy contigo.",
 arrive: {
  proyectos: "Aquí están los proyectos.",
  cohete: "El cohete.",
  contacto: "El contacto está en The Cosmic Lab. Este poste te lleva; y aquí tienes su correo.",
  cv: "Aquí tienes el CV.",
  logros: "El escenario de los logros. Las doradas ya son tuyas.",
  trineo: "El trineo. Súbete con la E y gira con A y D; yo te espero abajo.",
  "casa-tronco": "La casa del tronco. Aquí empieza su historia.",
  torre: "La torre del reloj. Mira qué luna.",
  "luna-alquimista": "La casa del alquimista. Acércate a la puerta.",
  "luna-casita": "La casita de cuento. Esta es la mía.",
  "luna-invernadero": "El invernadero. Mira lo que hay entre las plantas.",
  "luna-observatorio": "El observatorio. Asómate al telescopio.",
  "lab-nucleo": "El núcleo. Está esperando energía.",
  "lab-dosia": "La máquina de Dosia. Enciéndela con la E.",
  "lab-autocine": "El autocine. Sube a un coche con la E.",
  "lab-recreativos": "Los recreativos. Entra, que hay sitio.",
  "lab-antena": "La antena. Envía una señal desde cualquiera de los tres terminales.",
  "lab-circuito": "El garaje. Dentro está el deportivo; yo te espero en la meta.",
 },
};

export const SECRET_HINTS = {
 "noche-de-tanabata": { world: "living", night: true, line: "De noche, los faroles del jardín japonés se quedan apagados. ¿Y si los enciendes todos?", wait: "Me queda un secreto que solo sale de noche. Vuelve cuando oscurezca y te cuento." },
 "paciencia-de-estanque": { world: "living", line: "En el puente rojo del jardín, si te quedas muy quieto, algo brilla en el agua." },
 "viento-a-favor": { world: "living", line: "El carillón que cuelga junto al árbol viejo se sabe una canción. Tócalo tres veces seguidas." },
 "paseo-por-la-orilla": { world: "living", line: "En la playa hay tres estrellas de mar varadas. Devuélvelas al agua, a ver qué pasa." },
 "siesta-en-la-meseta": { world: "living", line: "El banco de la casa del árbol es comodísimo. Siéntate y no toques nada un buen rato." },
 "truco-o-trato": { world: "twisted", line: "Hay una calabaza que no mira hacia el mismo lado que las demás. Dale la vuelta." },
 melomano: { world: "twisted", line: "Hay un tocadiscos esperando a que alguien le ponga un disco." },
 "medianoche-magica": { world: "twisted", line: "Con el reloj de la torre en marcha, quédate a su lado hasta que den las doce." },
 "ducha-de-luna": { world: "twisted", line: "Las cascadas de la luna caen a una poza. Ponte debajo, que no muerde." },
 mitologo: { world: "twisted", line: "Al lado de la torre hay un catalejo. Con el reloj en marcha, una estrella parpadea encima: únelas en orden." },
 "punto-de-apoyo": { line: "No pares tan pronto. Si sigues acariciándome, me apoyo en ti." },
 "panza-arriba": { line: "¿Sabes qué me gusta más que una caricia? Que no pares. Al final me pongo panza arriba." },
 centrifugado: { line: "Cuando me levanto del suelo, me sacudo entero. Ráscame la barriga y mira qué pasa al parar." },
 rebozado: { line: "Si te quedas quieto un buen rato, me aburro… y el suelo está ahí mismo." },
 "trago-largo": { world: "living", line: "Tanto correr da sed. Párate un poco junto al río o en la orilla y bebo." },
 "saque-de-honor": { line: "Llevas una pelota encima, la huelo desde aquí. ¡Lánzamela!" },
 "servicio-a-domicilio": { line: "Tú lanza la pelota y no te vayas lejos: te la dejo a los pies." },
 "al-vuelo": { line: "Algunas pelotas las cojo antes de que boten. Es cuestión de lanzar unas cuantas." },
 "beso-de-perro": { line: "Acaríciame dos veces y para de golpe. Igual te llevas un lametón." },
};
export const HINT_ELSEWHERE = (place) => `Una pista para ${place}:`;
export const HINT_DONE = "Ya has encontrado todos los secretos. ¡Ni yo tengo tan buen olfato!";

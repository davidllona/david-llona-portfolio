import { TIMELINE } from "../content/twisted.js";

export const ACHIEVEMENTS = [
 { id: "primeros-pasos", name: "Primeros pasos", description: "Da tus primeros pasos por el planeta.", group: "Exploración" },
 { id: "explorador", name: "Explorador", description: "Descubre las seis zonas de The Living World.", group: "Exploración", goal: 6 },
 { id: "primer-contacto", name: "Primer contacto", description: "Abre un proyecto real.", group: "Exploración" },
 { id: "primer-enceste", name: "Primer enceste", description: "Mete una canasta.", group: "Baloncesto" },
 { id: "francotirador", name: "Francotirador", description: "Consigue 20 puntos o más en el concurso de triples.", group: "Baloncesto" },
 { id: "mano-caliente", name: "Mano caliente", description: "Encadena 5 canastas sin fallar.", group: "Baloncesto", goal: 5 },
 { id: "contra-todo-pronostico", name: "Contra todo pronóstico", description: "Encesta con un defensor encima.", group: "Baloncesto" },
 { id: "primer-gol", name: "Primer gol", description: "Marca un gol.", group: "Fútbol" },
 { id: "al-palo", name: "Al palo", description: "Estrella el balón en el poste o el larguero.", group: "Fútbol" },
 { id: "especialista", name: "Especialista", description: "Marca 3 faltas directas.", group: "Fútbol", goal: 3 },
 { id: "dianas", name: "Dianas", description: "Derriba las cinco dianas en una ronda de precisión.", group: "Fútbol" },
 { id: "mejor-amigo", name: "Mejor amigo", description: "Acaricia a Woody 3 veces.", group: "Woody", goal: 3 },
 { id: "companeros-de-aventura", name: "Compañeros de aventura", description: "Acaricia a Woody en los tres mundos.", group: "Woody", goal: 3 },
 { id: "primera-caricia", name: "Primera caricia", description: "Acaricia a Woody por primera vez.", group: "Woody" },
 { id: "punto-de-apoyo", name: "Punto de apoyo", description: "Sigue acariciando a Woody hasta que se apoye en ti.", group: "Woody" },
 { id: "panza-arriba", name: "Panza arriba", description: "Ráscale la barriga a Woody.", group: "Woody" },
 { id: "centrifugado", name: "Centrifugado", description: "Mira cómo se sacude Woody.", group: "Woody" },
 { id: "rebozado", name: "Rebozado", description: "Pilla a Woody revolcándose él solo.", group: "Woody" },
 { id: "trago-largo", name: "Trago largo", description: "Ve a Woody beber del río o del mar.", group: "Woody" },
 { id: "saque-de-honor", name: "Saque de honor", description: "Lánzale la pelota a Woody.", group: "Woody" },
 { id: "servicio-a-domicilio", name: "Servicio a domicilio", description: "Espera a que Woody te deje la pelota a los pies.", group: "Woody" },
 { id: "al-vuelo", name: "Al vuelo", description: "Consigue que Woody coja la pelota en el aire.", group: "Woody" },
 { id: "beso-de-perro", name: "Beso de perro", description: "Llévate un lametón de Woody.", group: "Woody" },
 { id: "una-y-carne", name: "Uña y carne", description: "Vive con Woody todo lo anterior, de la primera caricia al lametón.", group: "Woody", goal: 10 },
 { id: "viajero-espacial", name: "Viajero espacial", description: "Despega por primera vez en el cohete.", group: "Espacio" },
 { id: "explorador-galactico", name: "Explorador galáctico", description: "Pisa los tres mundos.", group: "Espacio", goal: 3 },
 { id: "astronomo", name: "Astrónomo", description: "Encuentra por el telescopio la luna, los otros dos mundos y la Osa Mayor.", group: "Exploración", goal: 4 },
 { id: "tres-engranajes", name: "Tres engranajes", description: "Reúne los tres engranajes de The Twisted Moon.", group: "Exploración", goal: 3 },
 { id: "cruzapuentes", name: "Cruzapuentes", description: "Cruza los cinco puentes de The Twisted Moon.", group: "Exploración", goal: 5 },
 { id: "viaje-en-el-tiempo", name: "Viaje en el tiempo", description: "Recorre en la torre del reloj todas las paradas de «Mi recorrido».", group: "Exploración", goal: TIMELINE.milestones.length },
 { id: "relojero", name: "Relojero", description: "Arranca el reloj de la torre.", group: "Eventos" },
 { id: "mente-inquieta", name: "Mente inquieta", description: "Activa un experimento en The Cosmic Lab.", group: "Eventos" },
 { id: "energia-cosmica", name: "Energía cósmica", description: "Enciende las cuatro máquinas de The Cosmic Lab.", group: "Eventos" },
 { id: "record-en-orbita", name: "Récord en los recreativos", description: "Entra en el top 10 de cualquier máquina de los recreativos de The Cosmic Lab.", group: "Recreativos" },
 { id: "palo-a-palo", name: "Palo a palo", description: "Termina un combate de «Palo a palo».", group: "Recreativos" },
 { id: "invasores", name: "Invasores", description: "Termina una partida de «Invasores».", group: "Recreativos" },
 { id: "comehuesos", name: "Comehuesos", description: "Termina una partida de «Comehuesos».", group: "Recreativos" },
 { id: "huesos-en-orbita", name: "Huesos en órbita", description: "Termina una partida de «Huesos en órbita».", group: "Recreativos" },
 { id: "primera-vuelta", name: "Primera vuelta", description: "Completa una vuelta al circuito de The Cosmic Lab.", group: "Circuito" },
 { id: "derrape-de-cinco", name: "Derrape de 5 segundos", description: "Aguanta un derrape cinco segundos seguidos en el circuito.", group: "Circuito" },
 { id: "por-debajo-de-40", name: "Por debajo de 40", description: "Da una vuelta al circuito en menos de 40 segundos.", group: "Circuito" },
 { id: "marcha-atras", name: "Marcha atrás", description: "Da una vuelta entera al circuito marcha atrás.", group: "Circuito" },
 { id: "sesion-completa", name: "Sesión completa", description: "Ve desde un coche los seis cortos del autocine de The Cosmic Lab.", group: "Eventos" },
 { id: "cuatro-estaciones", name: "Las cuatro estaciones", description: "Visita el porfolio en dos estaciones distintas del año.", group: "Exploración", goal: 2, dated: true },
 { id: "fotografo", name: "Fotógrafo", description: "Haz una foto en el modo foto.", group: "Eventos" },
 { id: "fin", name: "Fin", description: "Quédate a ver los créditos del autocine después de completar los tres mundos.", group: "Eventos" },
 { id: "noche-de-tanabata", name: "Noche de Tanabata", description: "Enciende de noche los faroles del jardín japonés y deja que las dos estrellas se encuentren.", group: "Secretos", secret: true, hint: "Dicen que una noche al año se cruza un puente en el cielo." },
 { id: "paciencia-de-estanque", name: "Paciencia de estanque", description: "Quédate quieto en el puente del jardín japonés.", group: "Secretos", secret: true, hint: "En el estanque, quien espera ve más." },
 { id: "viento-a-favor", name: "Viento a favor", description: "Toca el carillón tres veces seguidas.", group: "Secretos", secret: true, hint: "El carillón se sabe una canción." },
 { id: "paseo-por-la-orilla", name: "Paseo por la orilla", description: "Devuelve al mar las tres estrellas varadas y abre el cofre.", group: "Secretos", secret: true, hint: "Tres estrellas se han quedado varadas en la orilla." },
 { id: "siesta-en-la-meseta", name: "Siesta en la meseta", description: "Quédate en el banco de la meseta hasta que te entre el sueño.", group: "Secretos", secret: true, hint: "Un buen banco merece un descanso largo." },
 { id: "truco-o-trato", name: "Calabaza del revés", description: "Da la vuelta a la calabaza que está al revés.", group: "Secretos", secret: true, hint: "Una calabaza de la luna no mira como las demás." },
 { id: "melomano", name: "Melómano", description: "Pon un disco en el tocadiscos.", group: "Secretos", secret: true, hint: "En la luna alguien guarda un disco." },
 { id: "medianoche-magica", name: "Medianoche mágica", description: "Espera junto a la torre a que el reloj dé las doce.", group: "Secretos", secret: true, hint: "La torre guarda algo para quien sabe esperar." },
 { id: "ducha-de-luna", name: "Ducha de luna", description: "Métete debajo de una cascada de The Twisted Moon.", group: "Secretos", secret: true, hint: "En la luna, el agua cae desde muy alto." },
 { id: "mitologo", name: "Mitólogo", description: "Dibuja el Can Mayor en el cielo de la luna.", group: "Secretos", secret: true, hint: "Junto a la torre hay un catalejo. Cuando el reloj anda, apunta a unas estrellas." },
 // Guiños: en el panel solo se cuentan; cada uno se enseña cuando se consigue
 { id: "mas-alla-del-tiempo", name: "Más allá del tiempo", description: "Quédate al otro lado de las estanterías y tira los libros que escriben un nombre.", group: "Guiños", secret: true, wink: true },
 { id: "campo-de-trigo", name: "Campo de trigo", description: "Llega al centro de la arena en ruinas.", group: "Guiños", secret: true, wink: true },
 { id: "algo-se-acerca", name: "Algo se acerca", description: "Mira temblar el vaso de agua desde dentro del coche.", group: "Guiños", secret: true, wink: true },
 { id: "gag-de-sofa", name: "Gag de sofá", description: "Ve todos los gags del sofá.", group: "Guiños", secret: true, wink: true, goal: 8 },
 { id: "mmm-donut", name: "Mmm, donut", description: "Mira la luna donut el tiempo suficiente.", group: "Guiños", secret: true, wink: true },
];

// Los de temporada no cuentan en el total: salen en su sección solo en sus fechas y se guardan como los demás
export const SEASONAL = [
 { id: "cuesta-abajo", name: "Cuesta abajo", description: "Baja entera la pista de trineo de The Living World.", group: "Navidad", season: "navidad" },
 { id: "alfombra-roja", name: "Alfombra roja", description: "Recorre la alfombra roja de The Cosmic Lab hasta el autocine en la noche de estreno.", group: "Noche de estreno", season: "estreno" },
 { id: "doce-uvas", name: "Las doce uvas", description: "Tómate las uvas con las campanadas de la torre de Twisted Moon. Solo el 31 de diciembre.", group: "Navidad", season: "navidad" },
 { id: "trece-calabazas", name: "Truco o trato", description: "Encuentra las 13 calabazas escondidas: 9 en The Twisted Moon, 2 en The Living World y 2 en The Cosmic Lab.", group: "Halloween", season: "halloween", goal: 13 },
];

// Acabar una partida en cada máquina tiene su logro
export const ARCADE_FINISH = { palo: "palo-a-palo", invasores: "invasores", comehuesos: "comehuesos", huesos: "huesos-en-orbita" };

// Lo que hace Woody y el logro que da; el último se lleva con todos los demás
export const WOODY_ACTS = {
 pet: "primera-caricia",
 lean: "punto-de-apoyo",
 belly: "panza-arriba",
 shake: "centrifugado",
 roll: "rebozado",
 drink: "trago-largo",
 throw: "saque-de-honor",
 fetch: "servicio-a-domicilio",
 catch: "al-vuelo",
 lick: "beso-de-perro",
};
export const WOODY_ALL = "una-y-carne";

// La vuelta rápida del circuito, en segundos
export const CIRCUIT_TARGET = 40;

export const BY_ID = Object.fromEntries([...ACHIEVEMENTS, ...SEASONAL].map((achievement) => [achievement.id, achievement]));

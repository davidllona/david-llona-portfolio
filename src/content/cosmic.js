export const MACHINES = {
 dosia: {
  name: "Dosia",
  tagline: "App de enfermería y medicación",
  paragraphs: ["La diseñé, la programé y la publiqué yo solo, en Google Play y en App Store. Se mantiene con anuncios."],
  features: ["Buscador de fármacos con datos oficiales", "Calculadoras de dosis y escalas de enfermería", "Simulacros del examen EIR y MIR", "Modo sencillo: letra grande y lectura en voz alta, para quien toma medicación o cuida de alguien"],
  tags: ["Android e iOS", "AdMob"],
 },
 epidos: {
  name: "Epidos",
  tagline: "Forja tu siguiente nivel",
  paragraphs: ["Entrenar fuerza como en un juego: cada entreno suma experiencia y sube de nivel. Ahora está en prueba cerrada."],
  features: ["Seguimiento de entrenos con XP y niveles", "Ligas privadas entre amigos", "Running con mapa", "Nutrición"],
  tags: ["Kotlin", "Jetpack Compose", "Material 3", "MVVM", "Hilt", "Room", "Firebase"],
 },
 chuchometro: {
  name: "Chuchómetro",
  tagline: "El mapa de los que pasean perros",
  paragraphs: ["Quien pasea a su perro marca en el mapa los sitios que conoce, y los demás los encuentran."],
  features: ["Mapa compartido de sitios", "Diario del perro", "Consejos y avisos"],
 },
 viajes: {
  name: "Nokei",
  tagline: "Viajes que permanecen",
  paragraphs: ["Una galería de viajes hecha de dioramas 3D."],
  features: ["Cada lugar es una pieza en 3D", "La pieza se desbloquea al llegar al sitio"],
 },
};
export const MACHINE_ORDER = ["dosia", "epidos", "chuchometro", "viajes"];

export const LAB = {
 counter: "Energía",
 hintOff: (name) => `Encender ${name}`,
 hintOn: (name) => name,
 on: (name, have, total) => `${name} encendida · ${have} de ${total}`,
 coreOff: "El núcleo está apagado",
 coreSome: (have, total) => `El núcleo: ${have} de ${total} máquinas`,
 coreLeft: (left) => (left === 1 ? "Falta 1 por encender" : `Faltan ${left} por encender`),
 corePanel: {
  title: "El núcleo",
  off: "El laboratorio está apagado.",
  lit: "El laboratorio está encendido: las cuatro máquinas mandan su energía aquí.",
  feeds: "Cada máquina que se enciende manda su energía aquí.",
  antenna: "Con todas encendidas, se activa la antena del fondo. (La antena es el contacto: funciona siempre.)",
  tools: "Y esto es lo que mueve las máquinas: las herramientas con las que trabajo.",
 },
 antennaHint: "Envía una señal",
 lit: "The Cosmic Lab, encendido",
};

// Lo que dice el núcleo va con lo que hay encendido: apagado, a medias o entero
export function coreText(have, total) {
 const { off, feeds, antenna } = LAB.corePanel;
 if (have >= total) return [LAB.corePanel.lit, antenna];
 if (have === 0) return [`${off} ${feeds}`, antenna];
 return [`${LAB.coreSome(have, total)}. ${LAB.coreLeft(total - have)}.`, feeds, antenna];
}

export const WOODY_LAB = {
 arrival: ["Esto es The Cosmic Lab: lo que le apasiona a David. Aquí se pesa poco, prueba a saltar.", "A la izquierda, el autocine; a la derecha, los recreativos; al fondo, su laboratorio, apagado.", "Cada máquina que enciendas manda energía al núcleo. Ven, te llevo a la primera."],
 afterFirst: "¡Guau! Ya llega energía al núcleo. Vamos a por la siguiente.",
 next: "Otra más. Ven, te llevo a la siguiente.",
 allOn: "¡Ha amanecido! Mira la antena del fondo: desde ahí se le envía una señal a David.",
 antenna: "La antena. Desde aquí se le envía una señal: LinkedIn, GitHub o un correo, en esos tres terminales.",
};

export const CINEMA = {
 sign: "Autocine",
 enter: "Subir al coche",
 leave: "Bajar del coche",
 soon: "Próximamente",
 shush: ["¡Chsss!", "¡Que empieza!", "¡Abajo esa escafandra!"],
 shorts: {
  biblioteca: { title: "La estantería infinita" },
  trigo: { title: "Una mano en el trigo" },
  lluvia: { title: "Al otro lado del túnel" },
  despacho: { title: "Un hueso para Woody" },
  cohete: {
   title: "El cohete que no arrancaba",
   cards: {
    title: { over: "Woody y el astronauta en", text: "El cohete que no arrancaba", title: true },
    push: { text: "«Habrá que empujar.»" },
    plug: { text: "Woody ha visto algo en el suelo…" },
    missed: { text: "Nadie se acordó de subirse." },
    end: { text: "Fin", title: true },
   },
  },
  luna: {
   title: "La pelota de la noche",
   cards: {
    title: { over: "Woody en", text: "La pelota de la noche", title: true },
    ball: { text: "«Esa pelota es mía.»" },
    dark: { text: "Aquella noche fue la más oscura del año." },
    back: { text: "A la noche siguiente, todo en su sitio. O casi." },
    end: { text: "Fin", title: true },
   },
  },
 },
};

// El alien habla en su idioma; los bocadillos son la traducción
export const VISITOR = {
 hint: "Hablar con el alien",
 next: "Seguir",
 welcome: [
  "¡Bienvenido a The Cosmic Lab!",
  "Aquí está lo que más le gusta a David: el cine, los videojuegos y sus apps.",
  "A la izquierda, el autocine. A la derecha, los recreativos. Al fondo, el laboratorio: enciende sus cuatro máquinas.",
  "Y si quieres hablar con él, la antena está en la loma.",
 ],
 halloween: "¡Truco o trato, terrícola! Este año me he disfrazado de ti. ¿A que doy miedo?",
};

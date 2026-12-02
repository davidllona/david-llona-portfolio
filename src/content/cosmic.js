export const MACHINES = {
 dosia: {
  ready: true,
  name: "Dosia",
  tagline: "App para enfermería y medicina",
  paragraphs: ["Preguntas de práctica, calculadoras de dosis, noticias y práctica del examen EIR."],
 },
 epidos: {
  ready: true,
  name: "Epidos",
  tagline: "Forja tu siguiente nivel",
  paragraphs: ["App de gimnasio, comida, etc."],
 },
 chuchometro: {
  ready: true,
  name: "Chuchómetro",
  paragraphs: ["Mapa para quienes pasean perros, donde se marcan sitios para los demás; con diario del perro y consejos."],
 },
 viajes: {
  ready: true,
  name: "Nokei",
  tagline: "Viajes que permanecen",
  paragraphs: ["Galería de viajes como dioramas 3D: cada lugar es una pieza que se desbloquea al llegar."],
 },
 experimentos: {
  ready: false,
  name: "Experimentos 3D",
 },
};
export const MACHINE_ORDER = ["dosia", "epidos", "chuchometro", "viajes", "experimentos"];

export const LAB = {
 counter: "Energía",
 hintOff: (name) => `Encender ${name}`,
 hintOn: (name) => name,
 on: (name, have, total) => `${name} encendida · ${have} de ${total}`,
 coreOff: "El núcleo está apagado",
 coreSome: (have, total) => `El núcleo: ${have} de ${total} máquinas`,
 corePanel: {
  title: "El núcleo",
  paragraphs: ["El laboratorio está apagado. Cada máquina que se enciende manda su energía aquí.", "Con todas encendidas, se activa la antena del fondo. (La antena es el contacto: funciona siempre.)"],
 },
 antennaHint: "Envía una señal",
};

export const WOODY_LAB = {
 arrival: ["Esto es The Cosmic Lab. Aquí se pesa poco: prueba a saltar.", "El laboratorio está apagado. Cada máquina que enciendas manda energía al núcleo.", "Ven, te llevo a la primera."],
 afterFirst: "¡Guau! Ya llega energía al núcleo. Vamos a por la siguiente.",
 next: "Otra más. Ven, te llevo a la siguiente.",
 allOn: "Encendidas todas las que hay montadas. ¡Mira la antena del fondo! Desde ahí se le envía una señal a David.",
 antenna: "La antena. Desde aquí se le envía una señal: LinkedIn, GitHub o un correo, en esos tres terminales.",
};

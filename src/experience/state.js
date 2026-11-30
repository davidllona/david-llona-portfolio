import * as THREE from "three";

// Estado que cambia en cada fotograma. Vive fuera de React a propósito: lo
// escriben el teclado, los controles táctiles y la escena, y lo lee el bucle de
// render, sin provocar renders de componentes.

export const input = {
 keys: { forward: false, back: false, left: false, right: false, run: false },
 stick: { x: 0, y: 0 }, // joystick táctil, cada eje de -1 a 1 (y positivo = hacia abajo)
 jumpQueued: false,
 actionQueued: false, // se pulsó E o el botón "Usar" desde el último fotograma
};

export const player = {
 position: new THREE.Vector3(), // pies; la coloca el mundo activo
 velocity: new THREE.Vector3(),
 facing: Math.PI, // hacia dónde mira, en radianes; 0 = norte, π = hacia la cámara
 grounded: true,
 hidden: false, // dentro de la nave
 frozen: false, // no responde a los controles
 shot: null, // tiro en suspensión: en qué punto del gesto va (0-1; ver characters/jumpShot.js), o null
 seated: false, // sentado (en el banco de la casa del árbol): el astronauta se queda en la pose de sentado
 dribble: null, // botando el balón: dónde está (Vector3, en el mundo), para que la mano derecha lo acompañe; o null
 pinned: false, // no anda (sí salta y tira): el concurso de triples
 auto: null, // { x, z }: va solo hasta ahí
 gesture: false, // está haciendo un gesto (acariciar, celebrar…) y no se mueve
 act: null, // (clip, opciones) → promesa; lo instala el modelo del astronauta
 sockets: null, // huesos donde enganchar objetos a sus manos
};

// Woody. Su cerebro (WoodyBrain.js) escribe aquí; la interfaz y otros sistemas leen.
export const woody = {
 position: new THREE.Vector3(),
 facing: Math.PI,
 mode: "follow", // follow | guide | pet
 guideTo: null, // destino de la ruta en curso
 tips: true, // consejos activados
 post: null, // { x, z, look }: sitio donde se le pide esperar y a qué mirar (el fútbol)
};

// Cámara: a quién sigue y desde cuánto de lejos. `focus` nulo = al jugador.
// `bend`: cuánto se ha cerrado el mundo sobre sí mismo (0 = suelo plano, 1 = planeta; ver environment/bend.js).
// `cards`: en vuelo, dónde van los rótulos para no tapar la nave ({ above, below }; ver Ship.jsx y ui3d/WorldUi.jsx).
export const rig = { focus: null, distance: 1, zoom: 1, shake: 0, space: 0, bend: 0, cards: null, intro: 1, introTarget: 1, yaw: 0, lift: 1, viewYaw: 0 };
// El planeta en que se cierra el mundo al subir con la nave (ver
// environment/bend.js). La isla mide unos 50 m del centro a la costa: con 32 m
// de radio la costa cae sobre el ecuador de la esfera, así que desde la órbita
// la tierra llega al borde del disco y el mar es solo la franja de la orilla.
// (En desarrollo, `?radio=34` prueba otro.)
const asked = import.meta.env?.DEV && typeof window !== "undefined" ? Number(new URLSearchParams(window.location.search).get("radio")) : 0;
export const PLANET = { radius: asked >= 20 && asked <= 80 ? asked : 32 };
// La vista desde la órbita: a dónde mira la cámara (el centro del planeta, un
// radio bajo la plataforma), a qué distancia (en veces la del juego) y cuánto
// se pone encima. Queda en `camera`, 20° fuera del eje (de lado se leen los
// árboles y las casas, y al girar se nota que es una esfera) y lo bastante
// lejos para que el planeta, con sus árboles, ocupe unas tres cuartas partes
// del alto. `ship` es dónde queda la nave: en esa misma línea, a 60 m de la
// cámara: se la ve grande, en el centro, con el planeta detrás. (La usan la
// nave, que lleva la cámara hasta ahí, y el cielo de la órbita, que coloca sus
// astros en esa vista.)
function orbitView(radius) {
 const off = (20 * Math.PI) / 180;
 const far = radius * 4 + 24; // m del centro del planeta a la cámara
 // (La cámara del juego: 13,4 m hasta lo que mira, 39° sobre el suelo; ver Player.jsx.)
 const height = 13.4 * Math.sin((39 * Math.PI) / 180), back = 13.4 * Math.cos((39 * Math.PI) / 180);
 const distance = (far * Math.cos(off)) / height;
 return {
  focus: [0, -radius, 0],
  distance,
  tilt: (1 - (far * Math.sin(off)) / (back * distance)) / 0.82,
  camera: [0, far * Math.cos(off) - radius, far * Math.sin(off)],
  ship: [0, (far - 60) * Math.cos(off) - radius, (far - 60) * Math.sin(off)],
  shipAway: 60,
 };
}
export const ORBIT_VIEW = orbitView(PLANET.radius);
// `yaw`: giro de la cámara alrededor de lo que sigue (0 = mira al norte, como siempre);
// `lift`: cuánto de su altura normal toma (1 = la de siempre; menos, más rasante).
// Los usa el fútbol para ponerse a la espalda del balón; el resto no los toca.
// `zoom`: lo que acerca o aleja el usuario con la rueda o el pellizco, entre estos límites.
export const ZOOM = { min: 0.72, max: 1.9 };
export function zoomBy(factor) {
 rig.zoom = Math.min(ZOOM.max, Math.max(ZOOM.min, rig.zoom * factor));
}
// `intro`: 1 mientras se muestra la bienvenida (la cámara está en el islote, de
// noche) y baja a 0 al entrar; `introTarget` es hacia dónde va.

// Dónde está el islote de la bienvenida y cómo se encuadra (ver Welcome.jsx).
//  · centre: la altura media del conjunto (de la punta de roca a la copa);
//  · span: lo que mide de alto y de ancho contando las rocas que flotan.
export const WELCOME = { origin: [0, 150, 78], centre: 1.3, span: [7.9, 7.3], fov: 40 };
const pose = { camera: [0, 0, 0], look: [0, 0, 0] };
// Cámara y punto al que mira, relativos al islote, para una ventana de
// proporción `aspect`. El islote entra siempre entero y lo más grande que
// cabe: en horizontal llena la mitad derecha (el título va a la izquierda); en
// vertical va centrado, entre el título y la indicación de entrada.
export function welcomePose(aspect) {
 const [tall, wide] = WELCOME.span;
 const slope = 2 * Math.tan((WELCOME.fov * Math.PI) / 360);
 let height, x, y;
 if (aspect < 1) {
  // Alto visible: el islote cabe a lo ancho y, a lo alto, en el 58 % central.
  height = Math.max(wide / aspect, tall / 0.58);
  x = 0;
  y = WELCOME.centre - height * 0.005;
 } else {
  // De alto, casi toda la ventana; de ancho, como mucho el 57 % derecho.
  height = Math.max(tall / 0.965, wide / 0.58 / aspect);
  x = -height * aspect * 0.195;
  y = WELCOME.centre;
 }
 const distance = height / slope;
 pose.camera = [x, y + distance * 0.07, distance];
 pose.look = [x, y, 0];
 return pose;
}

// El viaje entre mundos (ver worlds/travel.js y Ship.jsx).
//  · phase: "idle" (no se viaja), "leaving" (la nave se aleja de la órbita y la
//    pantalla se cubre), "loading" (el otro mundo se monta y se compila, tapado)
//    o "arriving" (ya se ve: la nave está en su órbita y va a bajar);
//  · to: a qué mundo; towards: hacia dónde queda en el cielo de la órbita;
//  · canLeave: la nave está en órbita, lista para salir (lo escribe Ship.jsx).
//  · spot(id): dónde está ese mundo en el cielo de la órbita (lo pone worlds/orbit/OrbitSky.jsx).
export const voyage = { phase: "idle", to: null, towards: null, canLeave: false, spot: null };

// Avisos puntuales de la escena a la interfaz: "hint", "toast", "open",
// "score", "flash"…
export const events = new EventTarget();
export const emit = (type, detail) => events.dispatchEvent(new CustomEvent(type, { detail }));

// `minigame`: el minijuego que se está jugando ("football") o null. Mientras
// dura, Woody no suelta bocadillos (ver experience/speech.js).
export const game = { score: 0, minigame: null };

// Lo que la escena muestra como tarjetas 3D (ver experience/ui3d/WorldUi.jsx):
// la indicación de la tecla E, los mensajes, el logro recién conseguido y el
// bocadillo de Woody. No hay versión HTML de nada de esto.
export const ui3d = {
 hint: null, // { text, x, y, z }: la acción disponible, sobre su objeto
 toasts: [], // [{ id, text, at, age }]
 achievement: null, // { name, age }
 speech: null, // { text, age, life }: lo que dice Woody ahora
};

// La cámara del juego (la apunta Player.jsx): la interfaz la usa para saber dónde cae en la pantalla un
// punto del mundo (de dónde sale la carta que se abre al usar algo).
export const view = { camera: null };

// Interfaz: cuántas ventanas (ficha, portfolio…) hay abiertas encima del juego.
// Con alguna abierta, el astronauta no se mueve ni se usa nada.
// `touch`: se maneja con el dedo (lo apunta App.jsx): los avisos no enseñan la tecla E.
export const ui = { open: 0, touch: false };

// ── Cosas con las que se puede interactuar ──────────────────────────────────
// Cada una dice dónde está, a qué distancia se activa, qué texto mostrar y qué
// hacer. La más cercana al jugador se usa con E (o el botón táctil); también se
// puede hacer clic directamente sobre el objeto.
export const interactables = new Set();
// La acción disponible ahora mismo y dónde flota su indicación (o null).
export function setHint(text, at) {
 if (!text) {
  ui3d.hint = null;
  return;
 }
 if (!ui3d.hint) ui3d.hint = { text, x: 0, y: 0, z: 0 };
 ui3d.hint.text = text;
 ui3d.hint.x = at.x;
 ui3d.hint.y = at.y;
 ui3d.hint.z = at.z;
}

export function queueAction() {
 input.actionQueued = true;
}

export function releaseMovement() {
 const { keys, stick } = input;
 keys.forward = keys.back = keys.left = keys.right = keys.run = false;
 stick.x = stick.y = 0;
 input.jumpQueued = false;
 input.actionQueued = false;
}

// Ayuda para depurar desde la consola del navegador; no se incluye en producción.
if (import.meta.env.DEV) {
 window.__world = { input, player, woody, rig, game, interactables, ui3d, voyage, ui };
 import("../dev/probe.js"); // rayos contra la escena, para las pruebas
}

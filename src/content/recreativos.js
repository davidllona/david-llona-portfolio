// Lo que estaba en la casa del árbol de The Twisted Moon («A qué juego»). Las frases de cada saga, vacías, no se enseñan
export const ARCADE = {
 title: "A qué juego",
 intro: "Juego un poco a todo, pero lo que más me gusta son los juegos con historia.",
 sagas: [
  { id: "assassins", name: "Assassin's Creed", why: [] },
  { id: "resident", name: "Resident Evil", why: [] },
  { id: "red-dead", name: "Red Dead Redemption", why: [] },
 ],
 door: "Entrar en los recreativos",
 sign: "Recreativos",
 look: "Mirar",
};

export const HUESOS = {
 title: "Huesos en órbita",
 hint: "Jugar a Huesos en órbita",
 intro: "Woody flota con su casco entre meteoritos. Recoge todos los huesos que puedas en 60 segundos sin que te den tres veces.",
 keys: "Flechas o WASD para moverte.",
 touch: "Mantén el dedo en la pantalla y Woody irá hacia él.",
 play: "Jugar",
 again: "Otra vez",
 top: "Récords",
 back: "Volver",
 leave: "Salir",
 time: "Tiempo",
 bones: "Huesos",
 lives: "Vidas",
 idle: "Aún no has jugado: la máquina grande empieza la partida.",
 result: (score) => (score === 1 ? "1 hueso" : `${score} huesos`),
};

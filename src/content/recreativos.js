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
};

// El marco de las cuatro máquinas jugables
export const MACHINE = {
 hint: (title) => `Jugar a ${title}`,
 press: "Pulsa E para empezar",
 start: "Empezar",
 again: "Otra vez",
 top: "Récords",
 back: "Volver",
 leave: "Salir",
 record: (score) => `Récord: ${score}`,
 result: (score) => (score === 1 ? "1 punto" : `${score} puntos`),
 idle: "Aún no has jugado a esta máquina.",
 pad: "Cruceta",
};

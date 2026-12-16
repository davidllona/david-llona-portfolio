// Lo rellena David. Mientras esté vacío, la pantalla dice «Próximamente» y «Adivina la peli» no aparece
// Película: { title, year, director, why }. Pregunta: { answer, wrong: [otra, otra], clues: [pista, pista, pista] }
export const FILMS = [];
export const QUESTIONS = [];

export const CINE = {
 soon: "Próximamente",
 sign: "Autocine",
 board: "Lo que le gusta a David",
 nominees: "Las nominadas",
 enter: "Subir al coche",
 leave: "Bajar del coche",
 quiz: "Adivina la peli",
 round: (n, total) => `Ronda ${n} de ${total}`,
 right: "¡Correcto!",
 wrong: (title) => `Era «${title}»`,
 result: (hits, total) => `${hits} de ${total}`,
 perfect: "¡Cinéfilo!",
};

import { uniform } from "three/tsl";

// Fuera de la temporada de nieve vale 0 y los materiales que lo usan se ven exactamente igual
export const uSnow = uniform(0);

// Las pistas de juego se dejan barridas: si se nievan, las líneas blancas desaparecen sobre el blanco
export const SWEPT = { snow: 0 };

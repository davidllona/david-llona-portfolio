// El circuito del mundo 3: rótulo, garaje y marcador
export const CIRCUIT = {
 sign: "CIRCUITO",
 hint: "Sacar el deportivo",
 title: "Contrarreloj",
 lap: (lap, laps) => `Vuelta ${lap}/${laps}`,
 best: "Mejor",
 time: "Tiempo",
 speed: "km/h",
 drift: "Derrape",
 go: "¡Ya!",
 finish: "¡Meta!",
 total: (time) => `Tiempo total ${time}`,
 newBest: "¡Vuelta récord!",
 help: "W/S o flechas: acelerar y frenar · A/D: girar · Espacio: freno de mano · R: volver a la pista · Esc: salir",
 touch: { brake: "Freno", throttle: "Gas", handbrake: "Mano", reset: "Pista", exit: "Salir" },
 leave: "Salir",
 again: "Otra vez",
};

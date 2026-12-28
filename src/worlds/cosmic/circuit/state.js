// Lo que comparten el circuito, la conducción (que llega aparte, con Rapier) y el marcador
export const race = {
 driving: false,
 // Se conduce con los mandos táctiles: la cámara, el dibujo y el marcador se ajustan al móvil
 handheld: false,
 paused: false,
 // Segundos desde la salida: los rivales grabados se colocan con él
 clock: 0,
 // En pleno vuelo del salto grande, y si ha cruzado el aro por el aire, que es lo que lo aviva
 leaping: false,
 hoop: false,
 enter: null,
 car: null,
 loose: null,
 hud: { stage: "off", lap: 0, laps: 3, time: 0, lapTime: 0, best: null, speed: 0, grounded: 4, drift: 0, combo: 1, lights: 0 },
 touch: { steer: 0, throttle: false, brake: false, handbrake: false },
};

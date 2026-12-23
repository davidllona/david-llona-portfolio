import { float, min, positionWorld, smoothstep, texture, uniform } from "three/tsl";
import { noiseTexture } from "./noise";

// Fuera de la temporada de nieve vale 0 y los materiales que lo usan se ven exactamente igual
export const uSnow = uniform(0);

// Las pistas de juego se dejan barridas: si se nievan, las líneas blancas desaparecen sobre el blanco
export const SWEPT = { snow: 0 };

// La nieve entra por las bandas con el borde irregular y dentro queda el suelo barrido para jugar.
// Solo vale en materiales de nodos: los de three corrientes comparten programa sin mirar userData y se nievan enteros
export function edgeSnow(rect, reach = 1.2) {
 const { x, z } = positionWorld;
 const fromEdge = min(min(x.sub(rect.x0), float(rect.x1).sub(x)), min(z.sub(rect.z0), float(rect.z1).sub(z)));
 const ragged = texture(noiseTexture, positionWorld.xz.mul(0.8)).r.sub(0.5).mul(reach * 0.75);
 return smoothstep(reach, reach * 0.2, fromEdge.add(ragged)).mul(0.92);
}

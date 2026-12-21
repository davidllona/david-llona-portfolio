import * as THREE from "three";
import { Fn, toneMappingExposure, vec3 } from "three/tsl";

// El mapeo de tonos se aplica al fotograma entero, así que «toneMapped = false» no libra a nadie. Para que un color llegue tal cual
// a la pantalla se le aplica antes la inversa de ACES; por encima de WHITE haría falta una luz enorme y el resplandor la quemaría
const WHITE = 0.86;
const rows = (...values) => {
 const { elements: e } = new THREE.Matrix3().set(...values).invert();
 return [0, 1, 2].map((row) => vec3(e[row], e[row + 3], e[row + 6]));
};
const FROM_OUTPUT = rows(1.60475, -0.53108, -0.07367, -0.10208, 1.10813, -0.00605, -0.00327, -0.07276, 1.07602);
const FROM_INPUT = rows(0.59719, 0.35458, 0.04823, 0.076, 0.90834, 0.01566, 0.0284, 0.13383, 0.83777);
const FIT = { a: 0.0245786, b: 0.000090537, c: 0.983729, d: 0.432951 * 0.983729, e: 0.238081 };
const apply = (matrix, color) => vec3(...matrix.map((row) => row.dot(color)));

export const untoned = Fn(([color]) => {
 const y = apply(FROM_OUTPUT, color.clamp(0, 1).mul(WHITE)).clamp(0, 0.95);
 const square = y.mul(FIT.c).oneMinus(), linear = y.mul(-FIT.d).add(FIT.a), rest = y.mul(FIT.e).add(FIT.b);
 const light = linear.mul(linear).add(square.mul(rest).mul(4)).sqrt().sub(linear).div(square.mul(2));
 return apply(FROM_INPUT, light).mul(0.6).div(toneMappingExposure).max(0);
});

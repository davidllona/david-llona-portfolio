// Las cuentas pequeñas que se repiten en todos los mundos
export const TAU = Math.PI * 2;
export const clamp = (value, low, high) => Math.min(high, Math.max(low, value));
// De 0 a 1 con arranque y llegada suaves mientras «x» va de «a» a «b»
export const smoothstep = (a, b, x) => {
 const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
 return t * t * (3 - 2 * t);
};
// Un ángulo llevado a entre -π y π
export const wrapAngle = (angle) => Math.atan2(Math.sin(angle), Math.cos(angle));

export const TABLE = { x: -2.1, z: -32.7, solid: 0.55 };
// Como en la Puerta del Sol: las agujas suben a las doce, cuatro cuartos rápidos y doce campanadas de tres en tres segundos
export const GRAPES = { count: 12, wind: 3, quarters: [3.6, 4.3, 5.4, 6.1], first: 9, gap: 3, near: 8, call: 90, cheers: 2.5, show: 7, back: 4 };
export const LAST_STRIKE = GRAPES.first + (GRAPES.count - 1) * GRAPES.gap;

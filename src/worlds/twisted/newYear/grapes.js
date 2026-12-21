// En la explanada del cohete, a un lado: se ve nada más llegar y con la torre y su reloj enfrente
export const TABLE = { x: 3.5, z: 7.6, turn: -0.3, solid: 0.75 };
// Como en la Puerta del Sol: baja la bola mientras las agujas suben a las doce, cuatro cuartos y doce campanadas de tres en tres segundos
export const GRAPES = { count: 12, wind: 3, ball: 0.3, quarters: [4, 5.6, 7.2, 8.8], first: 12, gap: 3, near: 8, call: 90, cheers: 2.5, show: 7, back: 4 };
export const LAST_STRIKE = GRAPES.first + (GRAPES.count - 1) * GRAPES.gap;

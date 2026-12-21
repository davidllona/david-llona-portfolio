import { isHalloween } from "../../game/season";

// En Halloween, la torre da una campanada de más
export const TOLLS = isHalloween ? 13 : 12;
export const STRIKE_GAP = 2.4;
export const MIDNIGHT = { wait: 15, wind: 24, strikes: TOLLS * STRIKE_GAP + 1, settle: 3, near: 9, away: 14, rest: 40 };
// toll: cuánto llevan las uvas de Nochevieja las agujas hacia las doce, de 0 a 1
export const midnight = { phase: "idle", t: 0, still: 0, moon: 0, toll: 0 };
export const ease = (k) => k * k * (3 - 2 * k);

export const MIDNIGHT = { wait: 15, wind: 24, strikes: 12 * 2.4 + 1, settle: 3, near: 9, away: 14, rest: 40 };
export const midnight = { phase: "idle", t: 0, still: 0, moon: 0 };
export const ease = (k) => k * k * (3 - 2 * k);

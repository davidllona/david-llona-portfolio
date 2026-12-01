export const TRIPLES = { racks: 5, balls: 5, seconds: 60, countdown: 3, money: 2, max: 30, goal: 20 };

export const triples = { phase: "idle", time: 0, score: 0, rack: 0, ball: 0, game: 0 };

export const CONTEST_SHOT = { window: 0.1, corner: 0.075, inside: 0.78, fall: 0.45 };
const CORNERS = [0, TRIPLES.racks - 1];
export const shotWindow = (rack) => (CORNERS.includes(rack) ? CONTEST_SHOT.corner : CONTEST_SHOT.window);
export function shotChance(timing, rack) {
 const excess = Math.abs(timing) - shotWindow(rack);
 if (excess <= 0) return CONTEST_SHOT.inside;
 return CONTEST_SHOT.inside * Math.max(0, 1 - excess / CONTEST_SHOT.fall) ** 2;
}

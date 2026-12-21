import { PROJECT_CABINS, cabinParts, height } from "../layout.js";

// Junto a cada puerta, del lado que deja libre el escaparate: cuánto a un lado y cuánto por delante de la casa
const BESIDE = [[1.35, 2.85], [1.2, 3.05], [1.3, 2.45], [1.3, 2.65], [1.3, 1.95], [1.3, 2.35]];

export const DOORSTEPS = PROJECT_CABINS.map((cabin, i) => {
 const [side, ahead] = BESIDE[i], { x, z } = cabinParts(cabin).at(-Math.sign(cabin.window.x) * side, ahead);
 return { x, z, y: height(x, z) - 0.04, turn: cabin.turn + Math.sign(cabin.window.x) * 0.25, face: i % 3, scale: 0.95 + (i % 2) * 0.2, lit: 1 };
});

const outside = (cabin, side, ahead, turn) => {
 const { x, z } = cabinParts(cabin).at(-Math.sign(cabin.window.x) * side, ahead);
 return { x, z, y: height(x, z), turn: cabin.turn + turn };
};
export const RESTLESS = {
 chairs: [outside(PROJECT_CABINS[1], 2.5, 2.9, 0.35)],
 brooms: [outside(PROJECT_CABINS[2], 2.4, 3.2, 0.2)],
};

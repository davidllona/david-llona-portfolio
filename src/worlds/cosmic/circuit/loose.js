import { ground } from "../layout.js";
import { TYRE_STACKS } from "./track.js";

// Dónde vuelven las pilas de neumáticos al empezar cada vuelta
export const HOME = {
 stacks: TYRE_STACKS.map((one) => ({ x: one.x, y: ground(one.x, one.z), z: one.z, turn: one.turn })),
};
export const STACK = { radius: 0.37, height: 0.8, mass: 140 };

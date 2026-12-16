import { ground } from "../layout.js";
import { CONES, TYRE_STACKS } from "./track.js";

// Dónde vuelven las pilas de neumáticos y los conos al empezar cada vuelta
export const HOME = {
 stacks: TYRE_STACKS.map((one) => ({ x: one.x, y: ground(one.x, one.z), z: one.z, turn: one.turn })),
 cones: CONES.map((one) => ({ x: one.x, y: ground(one.x, one.z), z: one.z, turn: 0 })),
};
export const STACK = { radius: 0.37, height: 0.8, mass: 140 };
export const CONE = { radius: 0.2, height: 0.72, mass: 3 };

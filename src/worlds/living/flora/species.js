import { BARK, LEAF } from "../../../kit/palette.js";

export const MODELS = {
 frutal: { height: 4.7, trunk: 0.24, crown: 1.84, spread: 1.21 },
 frondoso: { height: 5.6, trunk: 0.26, crown: 2.8, spread: 2.86 },
 redondo: { height: 5.0, trunk: 0.3, crown: 2.55, spread: 2.54 },
 acacia: { height: 3.8, trunk: 0.36, crown: 2.59, spread: 3.09 },
 mata: { height: 1.15, trunk: 0, crown: 0, spread: 1.06 },
};

// En invierno los árboles de hoja caduca se quedan sin copa; el pino la conserva
export const FOLIAGE = { bare: false, evergreen: ["pine"] };

export const SPECIES = {
 oak: { models: ["redondo", "frondoso", "acacia"], leaf: LEAF.oak, bark: BARK.oak },
 maple: { models: ["frutal", "redondo"], leaf: LEAF.maple, bark: BARK.oak },
 poplar: { models: ["frondoso", "frutal"], leaf: LEAF.poplar, bark: BARK.oak },
 pine: { models: ["frondoso", "frutal"], leaf: LEAF.pine, bark: BARK.pine },
 birch: { models: ["redondo", "frutal"], leaf: LEAF.birch, bark: BARK.birch },
 cherry: { models: ["frutal", "redondo"], leaf: LEAF.cherry, bark: BARK.cherry },
 willow: { models: ["acacia"], leaf: LEAF.willow, bark: BARK.oak },
};

export const modelOf = (kind, seed) => {
 const { models } = SPECIES[kind] ?? SPECIES.oak;
 return models[Math.floor(((seed * 389) % 1) * models.length)];
};

export const BUSH_LEAF = [["#3a8a47", "#86c95e"], ["#4a9a4f", "#a3d86a"], ["#357f4b", "#7cc25c"], ["#74b83c", "#c6e866"], ["#d98f4e", "#f6c488"]];

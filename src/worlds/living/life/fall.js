import { MODELS } from "../flora/species";
import { ANCIENT_TREES, SCATTER } from "../layout";

// Las hojas que caen: cuántas hay, qué parte se ve sin viento y de qué color es cada copa. Lo ajusta la estación antes de construir el mundo
export const FALL = {
 count: 900,
 calm: 0.4,
 crowns: {
  oak: { colors: ["#8fcf62", "#a3d86a", "#d6c35a"], share: 1 },
  maple: { colors: ["#f6b24a", "#f08a43", "#f8d25c"], share: 1.6 },
  poplar: { colors: ["#a8dc70", "#b7e27a", "#e2d870"], share: 1 },
  birch: { colors: ["#d6e676", "#e2ec84", "#f0dc6a"], share: 1.2 },
  cherry: { colors: ["#ffc4dc", "#ffd9e8", "#ff9fc4"], share: 2.6, petal: true },
  willow: { colors: ["#b9dc7a", "#9fcf68"], share: 1 },
  old: { top: 6.2, colors: ["#8fcf62", "#b9dc7a", "#d6c35a"], share: 3 },
 },
};

export function leafyTrees() {
 const list = [];
 for (const tree of SCATTER.trees) {
  const crown = FALL.crowns[tree.kind];
  const model = MODELS[tree.model];
  if (crown) list.push({ x: tree.x, z: tree.z, top: model.height * 0.82 * tree.scale, spread: model.spread * 0.6 * tree.scale, crown });
 }
 for (const tree of ANCIENT_TREES) list.push({ x: tree.x, z: tree.z, top: FALL.crowns.old.top * tree.scale, spread: 3.2 * tree.scale, crown: FALL.crowns.old });
 return list;
}

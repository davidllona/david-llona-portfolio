import { useMemo } from "react";
import { Fireflies } from "../../../experience/effects/Fireflies";
import { amount } from "../../../experience/effects/billboards";
import { FERNS, FLOWERS, height } from "../layout";

const GREENISH = [0.75, 2.2, 0.6];

export default function Summer({ quality }) {
 const points = useMemo(() => {
  const roots = [...FERNS, ...FLOWERS];
  return Array.from({ length: amount(260, quality) }, (_, i) => {
   const root = roots[(i * 7) % roots.length], x = root.x + Math.sin(i * 2.4) * 1.2, z = root.z + Math.cos(i * 1.7) * 1.2;
   return [x, height(x, z) + 0.4 + ((i * 0.37) % 1) * 1.9, z, i * 5.3];
  });
 }, [quality]);
 return points.length > 0 && <Fireflies name="luciérnagas verdosas" points={points} color={GREENISH} />;
}

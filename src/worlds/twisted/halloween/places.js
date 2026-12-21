import { LAMPS, LANTERNS, PATHS, PUMPKINS, STOP_PROPS, clearOfProps, height, near } from "../layout.js";

const EVERY = 5.5;
const GAP = { pumpkin: 3.4, lantern: 1.5, lamp: 1.7, resident: 1.8 };
const away = (list, x, z, gap) => list.every((one) => Math.hypot(one.x - x, one.z - z) > gap);

// Una calabaza cada pocos metros de camino, a un lado y a otro, mirando a quien pasa
export const CARVED = (() => {
 const spots = [];
 for (const { width, points } of PATHS) {
  let walked = EVERY * 0.6, side = 1;
  for (let i = 0; i < points.length - 1; i++) {
   const [ax, az] = points[i], [bx, bz] = points[i + 1], step = Math.hypot(bx - ax, bz - az);
   walked += step;
   if (walked < EVERY) continue;
   const out = width / 2 + 0.6, nx = (-(bz - az) / step) * side, nz = ((bx - ax) / step) * side;
   const free = near(ax + nx * out, az + nz * out, 0.3);
   if (!free) continue;
   const [x, z] = free;
   if (Math.hypot(x - ax, z - az) > out + 1 || !clearOfProps({ x, z }) || !away(spots, x, z, GAP.pumpkin) || !away(LANTERNS, x, z, GAP.lantern) || !away(LAMPS, x, z, GAP.lamp) || !away(PUMPKINS, x, z, GAP.resident)) continue;
   walked = 0;
   side = -side;
   const n = spots.length;
   // Entre el camino y la cámara, que mira hacia el norte: así la cara se ve al llegar
   spots.push({ x, z, y: height(x, z) - 0.05, turn: Math.atan2((ax - x) / out, (az - z) / out + 1.1), face: n % 3, scale: 0.78 + ((n * 0.37) % 1) * 0.32, lit: 0 });
  }
 }
 return spots;
})();

export const ROUTES = PATHS.map((path) => path.points);

const spot = (x, z, turn) => {
 const [px, pz] = near(x, z, 0.45) ?? [x, z];
 return { x: px, z: pz, y: height(px, pz), turn };
};
export const RESTLESS = {
 chairs: [spot(-15.2, -5.7, 0.5)],
 brooms: [spot(-5.9, -1.2, 0.4), spot(12.2, -15.6, -0.3)],
 tomes: [{ x: STOP_PROPS.table.x, z: STOP_PROPS.table.z, y: height(STOP_PROPS.table.x, STOP_PROPS.table.z) }],
};

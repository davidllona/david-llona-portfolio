// Escondites del «Truco o trato»: [x, z, hacia dónde mira]. Todos se alcanzan andando desde la salida (tests/escondites.mjs)
export const SPOTS = {
 twisted: [
  [10.8, 4.6, -1.2],
  [-21.5, -1.8, 1.4],
  [5.2, -15.2, 0.3],
  [-21, -9, 1.2],
  [-20.1, -20.1, 2.4],
  [17.2, -5.4, 0.5],
  [18.8, -23.6, 1.9],
  [2.7, -37, 0.4],
  [-13.6, -29.8, 0.5],
 ],
 living: [
  [22.6, -25, 0.9],
  [-34.4, 17.4, 1.2],
 ],
 cosmic: [
  [-16, -31.9, 0.4],
  [3.4, -40.6, 0.9],
 ],
};

export const treatColliders = (world) => SPOTS[world].map(([x, z]) => ({ x, z, r: 0.16 }));

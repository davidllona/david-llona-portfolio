import { clearLine, roomFor } from "./WoodyBrain";

// La punta de la lengua en Woody_DrinkLoop, desde el centro de las patas y ya a la escala del mundo
const TONGUE = { ahead: 0.67, up: 0.07 };
const PAWS = 0.42;
const LEAST_DEPTH = 0.03;
const WET_PAWS = 0.1;
// Lo que se le puede subir o bajar sin que se note que no pisa
const DIP = 0.045;
const RINGS = { from: 1, step: 0.25, count: 24, around: 20, turns: 12 };
const STILL = 7;
const AGAIN = { least: 60, spread: 60 };
const RETRY = 4;
const SIP = { least: 3.4, spread: 2 };
const LAP = 0.5;

export const createThirst = () => ({ wait: 0, ring: 0, sip: 0, lap: 0 });

function drinkFrom(world, x, z, facing) {
 const ax = -Math.sin(facing), az = -Math.cos(facing);
 const front = world.height(x + ax * PAWS, z + az * PAWS), rear = world.height(x - ax * PAWS, z - az * PAWS);
 const slope = Math.atan2(front - rear, PAWS * 2);
 const ahead = TONGUE.ahead * Math.cos(slope) - TONGUE.up * Math.sin(slope);
 const tx = x + ax * ahead, tz = z + az * ahead;
 const surface = world.waterSurface(tx, tz);
 if (surface === null || surface - world.height(tx, tz) < LEAST_DEPTH) return null;
 const paws = Math.max((front + rear) / 2, world.height(x, z));
 const dip = surface - (paws + TONGUE.up * Math.cos(slope) + TONGUE.ahead * Math.sin(slope));
 return Math.abs(dip) < DIP ? { x, z, facing, dip, water: { x: tx, y: surface, z: tz } } : null;
}

function shoreSpot(world, woody, player, radius) {
 let best = null;
 for (let i = 0; i < RINGS.around; i++) {
  const angle = (i / RINGS.around) * Math.PI * 2;
  const x = player.x + Math.cos(angle) * radius, z = player.z + Math.sin(angle) * radius;
  const surface = world.waterSurface(x, z);
  if (surface !== null && surface - world.height(x, z) > WET_PAWS) continue;
  for (let k = 0; k < RINGS.turns; k++) {
   const spot = drinkFrom(world, x, z, (k / RINGS.turns) * Math.PI * 2);
   if (!spot || (best && Math.abs(spot.dip) >= Math.abs(best.dip))) continue;
   if (roomFor(world, x, z, spot.water) && clearLine(world, woody, spot)) best = spot;
  }
 }
 return best;
}

// Busca la orilla de dentro hacia fuera, un anillo por fotograma, para no gastarlo entero en uno
export function lookForWater(thirst, dt, { world, woody, player, playerIdle }) {
 thirst.wait -= dt;
 if (!world.waterSurface || thirst.wait > 0 || playerIdle < STILL) {
  thirst.ring = 0;
  return null;
 }
 const spot = shoreSpot(world, woody, player, RINGS.from + thirst.ring * RINGS.step);
 thirst.ring += 1;
 if (!spot && thirst.ring === RINGS.count) Object.assign(thirst, { ring: 0, wait: RETRY });
 if (spot) Object.assign(thirst, { ring: 0, wait: RETRY });
 return spot;
}

export const drinkSteps = (thirst, onDrink) => [
 { clip: "Woody_DrinkDown", fade: 0.25 },
 {
  clip: "Woody_DrinkLoop",
  fade: 0.05,
  until: () => thirst.sip <= 0,
  begin: () => {
   Object.assign(thirst, { sip: SIP.least + Math.random() * SIP.spread, lap: 0, wait: AGAIN.least + Math.random() * AGAIN.spread });
   onDrink();
  },
 },
 { clip: "Woody_DrinkUp", fade: 0.05 },
];

export function sip(thirst, dt, lapped) {
 thirst.sip -= dt;
 thirst.lap -= dt;
 if (thirst.lap > 0) return;
 thirst.lap = LAP;
 lapped();
}

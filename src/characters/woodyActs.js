import { WOODY_SCALE } from "./looks";

// Lo que se hunden en el suelo los clips de rodar, en metros del modelo y a intervalos iguales: se le levanta eso mismo
const SUNK = {
 Woody_LieDown: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0.006, 0.024, 0.029, 0.028],
 Woody_RollOver: [0.03, 0.038, 0.048, 0.038, 0.067, 0.057, 0.035, 0.054, 0.032, 0.026, 0.026, 0.018, 0.015],
 Woody_BellyUp: [0.018, 0.031, 0.036, 0.037, 0.034, 0.021, 0.018, 0.033, 0.038, 0.039, 0.036, 0.023, 0.018],
 Woody_RollBack: [0.015, 0.022, 0.031, 0.042, 0.078, 0.024, 0.044, 0.08, 0.066, 0.032, 0.04, 0.034, 0.03],
 Woody_Revolcon: [0.03, 0.047, 0.057, 0.038, 0.027, 0.02, 0.041, 0.014, 0.036, 0.045, 0.022, 0.038, 0.038, 0.025, 0.039, 0.035, 0.014, 0.038, 0.028, 0.049, 0.03, 0.073, 0.044, 0.039, 0.03],
};
const LIFT_RATE = 14;
// Entre caricia y caricia: lo que dura el gesto del astronauta y un margen para volver a pulsar
const PATIENCE = 4.6;
const RUB = 4.2;
const AWAY = 2.7;
const ROLL = { still: 24, least: 90, spread: 90, retry: 12 };
const LICK_CHANCE = 0.35;

export const createActs = () => ({ name: null, steps: [], at: 0, lift: 0, stage: 0, patience: 0, rub: 0, roll: ROLL.least * 0.35, lay: null });

export const onFloor = (acts) => acts.name === "belly" || acts.name === "roll";
export const bellyUp = (acts, controller) => acts.name === "belly" && controller.name === "Woody_BellyUp";

// Cada paso: clip, opciones y, si es un bucle, hasta cuándo; «begin» avisa de que ha empezado
export function startAct(acts, name, steps, controller) {
 Object.assign(acts, { name, steps, at: 0 });
 play(acts, controller);
}

function play(acts, controller) {
 const { clip, begin, until, ...options } = acts.steps[acts.at];
 controller.play(clip, { fade: 0.15, ...options, loop: Boolean(until) });
 begin?.();
}

export function stopActs(acts) {
 Object.assign(acts, { name: null, steps: [], stage: 0, patience: 0, rub: 0, lay: null });
}

// Panza arriba no se puede salir andando: se le acorta el bucle y se levanta él
export const hurry = (acts) => (acts.rub = 0);

export function updateActs(acts, dt, { controller, away, playerIdle, onLeft }) {
 acts.rub = Math.max(0, acts.rub - dt);
 if (away > AWAY) hurry(acts);
 if (acts.name) {
  const step = acts.steps[acts.at];
  if (step.until ? step.until() : !controller.busy) {
   acts.at += 1;
   if (acts.at < acts.steps.length) play(acts, controller);
   else acts.name = null;
  }
 }
 if (acts.stage && acts.name !== "belly") {
  acts.patience -= dt;
  if (acts.patience <= 0 || away > AWAY) {
   if (away <= AWAY && (acts.stage > 1 || Math.random() < LICK_CHANCE)) onLeft();
   acts.stage = 0;
  }
 }
 acts.roll -= playerIdle > 0 ? dt : 0;
}

const UP = (begin) => [
 { clip: "Woody_WakeUp", fade: 0.3, speed: 1.7 },
 { clip: "Woody_Shake", fade: 0.12, begin },
];

// Primero se deja, luego se apoya y, si se sigue y hay sitio donde quepa rodando, se tumba panza arriba mientras dure
export function caress(acts, { controller, lying, sitting, settled, tell, room }) {
 acts.patience = PATIENCE;
 if (bellyUp(acts, controller)) {
  acts.rub = RUB;
  tell("belly");
  return;
 }
 if (acts.name === "belly") return;
 acts.stage = settled ? 1 : acts.stage + 1;
 if (acts.stage === 1) return;
 const lay = acts.stage > 2 || lying ? room() : null;
 if (!lay) {
  acts.stage = 2;
  if (!lying) startAct(acts, "lean", [...(sitting ? [{ clip: "Woody_StandUp", speed: 1.5 }] : []), { clip: "Woody_LeanIn", begin: () => tell("lean") }], controller);
  return;
 }
 acts.rub = RUB + 2.6;
 startAct(
  acts,
  "belly",
  [
   ...(lying ? [] : [{ clip: "Woody_LieDown", fade: 0.25, speed: 1.15 }]),
   { clip: "Woody_RollOver", fade: lying ? 0.4 : 0.1 },
   { clip: "Woody_BellyUp", fade: 0.25, until: () => acts.rub <= 0 },
   { clip: "Woody_RollBack", fade: 0.25, begin: () => (acts.stage = 0) },
   ...UP(() => tell("shake")),
  ],
  controller,
 );
 acts.lay = lay;
}

export const wantsRoll = (acts, playerIdle) => !acts.name && !acts.stage && acts.roll <= 0 && playerIdle > ROLL.still;

// Donde no cabe revolcándose lo deja para más tarde
export const putOff = (acts) => (acts.roll = ROLL.retry);

export function rollAbout(acts, { controller, lying, tell }) {
 acts.roll = ROLL.least + Math.random() * ROLL.spread;
 startAct(acts, "roll", [...(lying ? [] : [{ clip: "Woody_LieDown", fade: 0.25 }]), { clip: "Woody_Revolcon", fade: lying ? 0.45 : 0.1, begin: () => tell("roll") }, ...UP(() => tell("shake"))], controller);
}

export function sinkOf(clip, phase) {
 const sunk = SUNK[clip];
 if (!sunk) return 0;
 const at = Math.min(1, phase) * (sunk.length - 1), i = Math.min(sunk.length - 2, Math.floor(at));
 return (sunk[i] + (sunk[i + 1] - sunk[i]) * (at - i)) * WOODY_SCALE;
}

export function liftOf(acts, dt, controller, base = 0) {
 const target = acts.name && SUNK[controller.name] ? sinkOf(controller.name, controller.phase) : base;
 acts.lift += (target - acts.lift) * (1 - Math.exp(-LIFT_RATE * dt));
 return acts.lift;
}

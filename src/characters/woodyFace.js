const BLINK = { least: 3, spread: 4, twice: 0.18, gap: 0.42 };
// Solo jadea al parar de correr o de jugar: cuanto más ha corrido, más segundos, y luego cierra la boca
const BREATH = { from: 3, tired: 4, rest: 5.5, trot: 14, least: 0.35, calm: 2 };
const HAPPY = new Set(["Woody_TailWag_Happy", "Woody_Greet", "Woody_CelebrateGoal", "Woody_CelebrateBasket"]);

const later = ({ least, spread }) => least + Math.random() * spread;

export const createFace = () => ({ blink: later(BLINK), effort: 0, panting: false, soothed: false, holding: false });

export const tire = (face) => (face.effort = 1);

function eyes(face, dt, controller) {
 const clip = controller.name;
 if (face.soothed) return controller.overlay("Woody_EyesClosed", { loop: true, fade: 0.3 });
 if (HAPPY.has(clip)) return controller.overlay("Woody_EyesHappy", { loop: true, fade: 0.2 });
 if (controller.overlaid("eyes") !== "Woody_Blink") controller.clearOverlay("eyes");
 face.blink -= dt;
 if (face.blink > 0) return undefined;
 face.blink = Math.random() < BLINK.twice ? BLINK.gap : later(BLINK);
 return controller.overlay("Woody_Blink", { fade: 0.04 });
}

function mouth(face, dt, controller, speed, asleep) {
 face.effort = Math.max(0, Math.min(1, face.effort + (speed > BREATH.from ? dt / BREATH.tired : -dt / (speed > BREATH.calm ? BREATH.trot : BREATH.rest))));
 if (speed > BREATH.calm || asleep || face.holding || face.effort === 0) face.panting = false;
 else if (face.effort > BREATH.least) face.panting = true;
 const busy = controller.overlaid("mouth");
 if (busy === "Woody_MouthSnap" || busy === "Woody_Lick") return;
 if (face.holding) controller.overlay("Woody_MouthOpen", { loop: true });
 else if (face.panting) controller.overlay("Woody_Pant", { loop: true, fade: 0.3, speed: 0.85 + face.effort * 0.4 });
 else controller.clearOverlay("mouth");
}

export function updateFace(face, dt, { controller, speed }) {
 const asleep = controller.name === "Woody_Sleep" || controller.name === "Woody_SofaSleep";
 if (!controller.moves("eyes")) eyes(face, dt, controller);
 mouth(face, dt, controller, speed, asleep);
}

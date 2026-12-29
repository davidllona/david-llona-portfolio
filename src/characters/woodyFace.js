const BLINK = { least: 3, spread: 4, twice: 0.18, gap: 0.42 };
// Segundos corriendo para acabar sin aliento, y lo que tarda en recuperarlo
const BREATH = { from: 3, tired: 5, rest: 14, start: 0.35, stop: 0.08, calm: 2 };
const LICK = { least: 25, spread: 30 };
const HAPPY = new Set(["Woody_TailWag_Happy", "Woody_Greet", "Woody_CelebrateGoal", "Woody_CelebrateBasket"]);
const OPEN = new Set(["Woody_CelebrateGoal", "Woody_CelebrateBasket"]);

const later = ({ least, spread }) => least + Math.random() * spread;

export const createFace = () => ({ blink: later(BLINK), lick: later(LICK), effort: 0, panting: false, soothed: false, holding: false });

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
 face.effort = Math.max(0, Math.min(1, face.effort + (speed > BREATH.from ? dt / BREATH.tired : -dt / BREATH.rest)));
 if (face.panting ? face.effort < BREATH.stop : face.effort > BREATH.start && speed < BREATH.calm) face.panting = !face.panting;
 if (asleep || face.holding) face.panting = false;
 const busy = controller.overlaid("mouth");
 if (busy === "Woody_MouthSnap" || busy === "Woody_Lick") return;
 if (face.holding || OPEN.has(controller.name)) controller.overlay("Woody_MouthOpen", { loop: true });
 else if (face.panting) controller.overlay("Woody_Pant", { loop: true, fade: 0.3, speed: 0.85 + face.effort * 0.4 });
 else controller.clearOverlay("mouth");
 if (asleep || face.holding || face.panting || speed > BREATH.calm) return;
 face.lick -= dt;
 if (face.lick > 0) return;
 face.lick = later(LICK);
 controller.overlay("Woody_Lick");
}

export function updateFace(face, dt, { controller, speed }) {
 const asleep = controller.name === "Woody_Sleep" || controller.name === "Woody_SofaSleep";
 if (!controller.moves("eyes")) eyes(face, dt, controller);
 mouth(face, dt, controller, speed, asleep);
}

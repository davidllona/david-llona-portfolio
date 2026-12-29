export const ASTRONAUT_SCALE = 1.4;
export const ASTRONAUT_PALETTE = {
 Astro_Visor: { color: "#1b2340", glass: true },
 Astro_Teal: { color: "#1fb3a4", emissive: "#1fb3a4", glow: 0.35 },
 Astro_Yellow: { color: "#ffb21f", emissive: "#ffb21f", glow: 0.3 },
};

export const WOODY_SCALE = 1.25;
export const WOODY_PALETTE = {
 Woody_Fur: { color: "#2c2c34", neutral: 0.85, rim: "#8ea4ff" },
 Woody_FurSoft: { color: "#3b3b45", neutral: 0.85, rim: "#8ea4ff" },
 Woody_FurTip: { color: "#4d4d5a", neutral: 0.85, rim: "#8ea4ff" },
 Woody_Chest: { color: "#f4f2ec", neutral: 0.7 },
 Woody_Nose: { color: "#0d0d10" },
 Woody_Eye: { color: "#6b4a26", glow: 0.5 },
 Woody_Pupil: { color: "#08080a" },
 Woody_EyeGlint: { color: "#ffffff", glow: 1 },
 Woody_Mouth: { color: "#3a1519" },
 Woody_Tongue: { color: "#e07f93" },
 Woody_Tooth: { color: "#f1ece0" },
};

// Capas que se mezclan encima del cuerpo: cada clip solo trae las pistas de sus huesos
export const WOODY_LAYER_BONES = { eyes: /^eyelid_/, mouth: /^(jaw|tongue)/ };
export const WOODY_LAYERS = {
 Woody_Blink: "eyes",
 Woody_EyesClosed: "eyes",
 Woody_EyesHappy: "eyes",
 Woody_MouthOpen: "mouth",
 Woody_MouthSnap: "mouth",
 Woody_Pant: "mouth",
 Woody_Lick: "mouth",
};

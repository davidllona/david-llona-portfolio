import { lazy } from "react";
import { emit, player } from "../experience/state";
import { lockTheme, setPalette, setUnlitPalette, theme } from "../experience/theme";
import { isPreview, override } from "../game/overrides";
import { living } from "./living/layout";

export const WORLDS = { living };
const LAZY = {
 twisted: { data: () => import("./twisted/layout"), scene: () => (LAZY.twisted.asked ??= import("./twisted/Scene")) },
 cosmic: { data: () => import("./cosmic/layout"), scene: () => (LAZY.cosmic.asked ??= import("./cosmic/Scene")) },
};
export const SCENES = {
 living: lazy(() => import("./living/Scene")),
 twisted: lazy(() => LAZY.twisted.scene()),
 cosmic: lazy(() => LAZY.cosmic.scene()),
};
export const WORLD_NAMES = {
 living: { name: "The Living World", motto: "Lo que hago" },
 twisted: { name: "The Twisted Moon", motto: "Quién soy" },
 cosmic: { name: "The Cosmic Lab", motto: "Lo que me apasiona" },
};

const requested = override("world");
const DEFAULT_WORLD = "living";

export let world = WORLDS[requested] ?? WORLDS[DEFAULT_WORLD];

function placePlayer(from) {
 setPalette(world.themes);
 setUnlitPalette(world.unlit ?? null);
 // El mundo 3 empieza de día aunque fuera sea de noche, porque su amanecer lo trae el laboratorio; al irse vuelve la hora del visitante
 if (world.start || from?.start) theme.manual = (!(isPreview() && override("hora")) && world.start) || null;
 lockTheme(world.moment ?? null);
 player.position.set(world.spawn.x, world.height(world.spawn.x, world.spawn.z), world.spawn.z);
 player.velocity.set(0, 0, 0);
}
placePlayer();

if (import.meta.env.DEV) window.__world.world = () => world;

export async function loadWorld(id) {
 if (!WORLDS[id] && LAZY[id]) {
  const [data] = await Promise.all([LAZY[id].data(), LAZY[id].scene()]);
  WORLDS[id] = data.default;
 }
 return WORLDS[id];
}

export function setWorld(id) {
 if (!WORLDS[id] || WORLDS[id] === world) return;
 const from = world;
 world = WORLDS[id];
 placePlayer(from);
 emit("world");
}

export const prepareWorld = () => (requested && LAZY[requested] ? loadWorld(requested).then(() => setWorld(requested)) : null);

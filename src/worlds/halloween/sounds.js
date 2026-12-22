import { player } from "../../experience/state";
import { isReady, loadExtra, playSample } from "../../audio/engine";

const FILES = {
 puerta: "sounds/twisted/puerta-cruje.mp3",
 portazo: "audio/halloween/portazo.mp3",
 mecedora: "audio/halloween/mecedora.mp3",
 fantasma: "sounds/twisted/fantasma.mp3",
 murcielagos: "sounds/twisted/murcielagos.mp3",
};
const FAR = 16;

export function loadHauntSounds() {
 if (!isReady()) return false;
 loadExtra(Object.fromEntries(Object.entries(FILES).map(([name, file]) => [name, { file }])));
 return true;
}

export function haunt(name, { x, z }, { gain = 0.5, rate = 1 } = {}) {
 if (player.hidden || Math.hypot(player.position.x - x, player.position.z - z) > FAR) return;
 playSample(name, { x, z, gain, rate: rate * (0.94 + Math.random() * 0.12) });
}

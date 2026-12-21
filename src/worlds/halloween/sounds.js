import { player } from "../../experience/state";
import { isReady, loadExtra, playSample } from "../../audio/engine";

const FILES = ["puerta", "portazo", "mecedora", "fantasma-1", "fantasma-2"];
const FAR = 16;

export function loadHauntSounds() {
 if (!isReady()) return false;
 loadExtra(Object.fromEntries(FILES.map((name) => [name, { file: `audio/halloween/${name}.mp3` }])));
 return true;
}

export function haunt(name, { x, z }, { gain = 0.5, rate = 1 } = {}) {
 if (player.hidden || Math.hypot(player.position.x - x, player.position.z - z) > FAR) return;
 playSample(name, { x, z, gain, rate: rate * (0.94 + Math.random() * 0.12) });
}

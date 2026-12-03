import { HINT_DONE, HINT_ELSEWHERE, SECRET_HINTS } from "../content/woody";
import { WORLD_NAMES } from "../worlds";
import { isUnlocked } from "./store";

let given = 0;

// Primero los secretos del mundo en el que estás; si allí no queda ninguno, los de los otros
export function nextHint(worldId) {
 const pending = Object.keys(SECRET_HINTS).filter((id) => !isUnlocked(id));
 if (!pending.length) return [HINT_DONE];
 const here = pending.filter((id) => SECRET_HINTS[id].world === worldId);
 const pool = here.length ? here : pending;
 const { world, line } = SECRET_HINTS[pool[given++ % pool.length]];
 return world === worldId ? [line] : [HINT_ELSEWHERE(WORLD_NAMES[world].name), line];
}

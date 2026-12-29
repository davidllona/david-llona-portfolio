import { HINT_DONE, HINT_ELSEWHERE, SECRET_HINTS } from "../content/woody";
import { uniforms } from "../experience/theme";
import { WORLD_NAMES } from "../worlds";
import { isUnlocked } from "./store";

const told = new Set();
let last = null;

// Las que no son de ningún mundo valen en cualquiera
const isHere = (id, worldId) => !SECRET_HINTS[id].world || SECRET_HINTS[id].world === worldId;
const timely = (id) => !SECRET_HINTS[id].night || uniforms.uNight.value > 0.5;

// No repite una pista hasta haber dado las demás que tocan; las que solo valen de noche esperan a que lo sea
export function nextHint(worldId) {
 const pending = Object.keys(SECRET_HINTS).filter((id) => !isUnlocked(id));
 if (!pending.length) return [HINT_DONE];
 const now = pending.filter(timely);
 const here = now.filter((id) => isHere(id, worldId));
 const pool = here.length ? here : now.length ? now : pending;
 if (pool.every((id) => told.has(id))) pool.forEach((id) => told.delete(id));
 const fresh = pool.filter((id) => !told.has(id));
 const id = fresh.find((one) => one !== last) ?? fresh[0];
 told.add(id);
 last = id;
 const { world, line, wait } = SECRET_HINTS[id];
 const text = timely(id) ? line : wait;
 return isHere(id, worldId) ? [text] : [HINT_ELSEWHERE(WORLD_NAMES[world].name), text];
}

import { collect, itemsOf } from "../../achievements/store";
import { isPreview } from "../../game/overrides";

const ACHIEVEMENT = "trece-calabazas";
export const TREATS = 13;

// Con el panel la partida no se toca: se cuentan solo mientras dura la visita
const found = new Set(isPreview() ? [] : itemsOf(ACHIEVEMENT));

export const isFound = (id) => found.has(id);
export function find(id) {
 found.add(id);
 collect(ACHIEVEMENT, id);
 return found.size;
}

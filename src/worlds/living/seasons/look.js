import { setPalette } from "../../../experience/theme";
import { world } from "../../index";
import { LEAF } from "../../../kit/palette";
import { living } from "../layout";

export function relight(themes) {
 for (const [moment, values] of Object.entries(themes)) Object.assign(living.themes[moment], values);
 if (world === living) setPalette(living.themes);
}

// Las listas se cambian en su sitio porque las especies ya apuntan a ellas
export function recolor(leaves) {
 for (const [kind, tones] of Object.entries(leaves)) LEAF[kind].splice(0, LEAF[kind].length, ...tones);
}

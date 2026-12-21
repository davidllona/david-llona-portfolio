import { uniform } from "three/tsl";

// Lo que la estación cambia en las plantas: su módulo lo ajusta al cargarse, antes de construir el planeta
export const FLORA = { open: false, sprouting: false };
export const uVigor = uniform(1);

// «swap» cambia un tinte por otro en las plantas que ya tienen color y se lo pone a las que no
export function retint(list, swap) {
 for (const one of list) one.tint = swap(one.tint);
}

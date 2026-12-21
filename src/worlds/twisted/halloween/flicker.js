import { instanceIndex, sin, smoothstep, step } from "three/tsl";
import { uniforms } from "../../../experience/theme";
import { STILL } from "../../../experience/effects/billboards";
import { isHalloween } from "../../../game/season";
import { LAMPS } from "../layout";

// Las farolas dobladas fallan a ratos: un par de guiños sueltos y siguen. Nunca más de dos por segundo, y ninguno si se ha pedido menos movimiento
const SLOW = 0.9, QUICK = 11, DARK = 0.88;
const failing = isHalloween && !STILL;

// Las cinco primeras copias son las farolas; el charco de luz lleva detrás los de las balizas, que no fallan
export const lampPower = failing
 ? (() => {
    const i = instanceIndex.toFloat();
    const wave = sin(uniforms.uTime.mul(SLOW).add(i.mul(2.4))).mul(sin(uniforms.uTime.mul(QUICK).add(i.mul(4.1))));
    return smoothstep(-0.62, -0.48, wave).oneMinus().mul(DARK).mul(step(i, LAMPS.length - 0.5)).oneMinus();
   })()
 : null;

export function lampPowerAt(i) {
 if (!failing) return 1;
 const time = uniforms.uTime.value;
 const wave = Math.sin(time * SLOW + i * 2.4) * Math.sin(time * QUICK + i * 4.1);
 const k = Math.min(1, Math.max(0, (wave + 0.62) / 0.14));
 return 1 - DARK * (1 - k * k * (3 - 2 * k));
}

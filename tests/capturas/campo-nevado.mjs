// El campo de fútbol en Navidad, desde la banda: node tests/capturas/campo-nevado.mjs carpeta/
import { open } from "../e2e/common.mjs";
import { PITCH } from "../../src/worlds/living/layout.js";

const folder = process.argv.slice(2).find((one) => one.includes("/")) ?? "./";
const t = await open({ query: "?temporada=navidad" });
await t.enter();
for (const [name, x, z] of [["banda", (PITCH.x0 + PITCH.x1) / 2, PITCH.z0 - 1.5], ["esquina", PITCH.x1 + 1, PITCH.z0 - 1], ["porteria", PITCH.x0 + 6, (PITCH.z0 + PITCH.z1) / 2]]) {
 await t.put(x, z, { settle: 2200 });
 await t.page.screenshot({ path: `${folder}campo-${name}.jpg`, type: "jpeg", quality: 80 });
}
await t.done();

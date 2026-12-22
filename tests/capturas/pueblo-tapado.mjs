// El astronauta detrás de las casas y árboles del pueblo: node tests/capturas/pueblo-tapado.mjs carpeta/ [navidad]
import { open, wait } from "../e2e/common.mjs";
import { PROJECT_CABINS } from "../../src/worlds/living/layout.js";

const folder = process.argv.slice(2).find((one) => one.includes("/")) ?? "./";
const christmas = process.argv.includes("navidad");
const t = await open({ query: christmas ? "?temporada=navidad" : "" });
await t.enter();
const spots = [...PROJECT_CABINS.map((cabin) => [cabin.x, cabin.z - 4.2]), [-9, -9], [-31, -4], [-18, -16], [-36.2, -14.3], [-27.5, -16.9], [-11.4, 4.1]];
for (const [i, [x, z]] of spots.entries()) {
 await t.put(x, z, { settle: 2200 });
 await t.page.screenshot({ path: `${folder}pueblo-${i}${christmas ? "-navidad" : ""}.jpg`, type: "jpeg", quality: 80 });
}
await wait(100);
await t.done();

// Cómo se ve The Cosmic Lab con la cámara de siempre al llegar y desde la órbita: node tests/capturas/mundo3-orbita.mjs carpeta/ [movil] [amanecer]
import { open, wait } from "../e2e/common.mjs";
import { PAD, SPAWN } from "../../src/worlds/cosmic/layout.js";

const folder = process.argv.slice(2).find((one) => one.includes("/")) ?? "./";
const mobile = process.argv.includes("movil");
const dawn = process.argv.includes("amanecer");
const tag = `${dawn ? "-amanecer" : ""}${mobile ? "-movil" : ""}`;
const t = await open({ mobile, query: "?world=cosmic" });
if (mobile) await t.page.tap(".overlay__enter").catch(() => {});
await t.enter().catch(() => {});
if (dawn) {
 await t.put(0, -14, { settle: 300 });
 await t.evaluate(() => window.__world.lab.ready.forEach((id) => window.__world.lab.quest.switchOn(id)));
 await t.page.waitForFunction(() => window.__world.lab.quest.flag("lit") && window.__world.lab.finale === null, { timeout: 40000 });
}
await t.put(SPAWN.x, SPAWN.z, { settle: 2500 });
await t.page.screenshot({ path: `${folder}camara-llegada${tag}.jpg`, type: "jpeg", quality: 84 });
await t.put(PAD.x - 3, PAD.z, { withWoody: false, settle: 1000 });
// Recién llegado, la presentación del planeta no deja subir a la nave hasta que termina
for (let tries = 0; tries < 12 && (await t.evaluate(() => window.__world.ship?.flight.phase)) === "idle"; tries++) {
 await t.page.keyboard.press("KeyE");
 await wait(1000);
}
await t.page.waitForFunction(() => window.__world.ship?.flight.phase === "orbit", { timeout: 30000 });
await wait(3500);
await t.page.screenshot({ path: `${folder}orbita${tag}.jpg`, type: "jpeg", quality: 84 });
await t.done();

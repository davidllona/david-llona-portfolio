// El mirador de la casa del árbol: se sube por la escalera, la cámara pasa a la plataforma, se mira alrededor y se baja al mismo sitio
// node tests/e2e/mirador.mjs [movil]
import { check, open, wait } from "./common.mjs";
import { PLATEAU, TREEHOUSE } from "../../src/worlds/living/layout.js";

const touch = process.argv.includes("movil");
const t = await open({ mobile: touch, query: "?world=living" });
if (touch) await t.page.tap(".overlay__enter");
await t.enter().catch(() => {});
await wait(1200);

const use = async () => {
 if (!touch) return t.page.keyboard.press("KeyE");
 await t.page.waitForSelector(".touch__action", { timeout: 5000 });
 await t.page.tap(".touch__action");
};
const state = () =>
 t.evaluate(() => {
  const { camera, player, ui3d, woody } = window.__world;
  const ahead = camera.getWorldDirection(camera.position.clone().set(0, 0, 0));
  return { hint: ui3d.hint?.text ?? null, frozen: player.frozen, seated: player.seated, y: player.position.y, eye: camera.position.toArray(), yaw: Math.atan2(ahead.x, ahead.z), fov: camera.fov, post: !!woody.post };
 });

const foot = { x: TREEHOUSE.x + 0.97, z: TREEHOUSE.z + 1.9 };
await t.put(foot.x, foot.z, { settle: 1600 });
const before = await state();
check(before.hint === "Subir al mirador", `al pie de la escalera el aviso es «Subir al mirador» (${before.hint})`);

await use();
await wait(2400);
const up = await state();
check(up.frozen && up.seated && up.y > PLATEAU.height + 3, `el astronauta queda arriba, en la plataforma (y ${up.y.toFixed(2)})`);
check(up.eye[1] > PLATEAU.height + 5 && Math.abs(up.eye[0] - foot.x) < 0.5, `la cámara está en la plataforma (${up.eye.map((v) => v.toFixed(1)).join(", ")})`);
check(Math.abs(up.yaw) < 0.4, `mira hacia el sur, a la isla (${up.yaw.toFixed(2)} rad)`);
check(up.hint === "Bajar del mirador", `arriba el aviso es «Bajar del mirador» (${up.hint})`);
check(up.post, "Woody espera al pie de la escalera");

const drag = async (dx) => {
 const middle = [t.page.viewport().width / 2, t.page.viewport().height / 2];
 if (touch) {
  await t.page.touchscreen.touchStart(...middle);
  for (let i = 1; i <= 6; i++) await t.page.touchscreen.touchMove(middle[0] + (dx * i) / 6, middle[1]);
 } else {
  await t.page.mouse.move(...middle);
  await t.page.mouse.down();
  await t.page.mouse.move(middle[0] + dx, middle[1], { steps: 6 });
 }
 await wait(700);
 const turned = await state();
 if (touch) await t.page.touchscreen.touchEnd();
 else await t.page.mouse.up();
 return turned;
};
const turned = await drag(-120);
check(Math.abs(turned.yaw - up.yaw) > 0.15, `arrastrando se mira alrededor (${(turned.yaw - up.yaw).toFixed(2)} rad)`);
check(turned.hint === "Bajar del mirador", "el aviso sigue a la vista al girar");
await wait(900);

await use();
await wait(2000);
const down = await state();
const at = await t.pos();
check(!down.frozen && !down.seated, "al bajar vuelve a poder andar");
check(Math.abs(at.y - PLATEAU.height) < 0.1 && Math.hypot(at.x - foot.x, at.z - foot.z) < 0.8, `queda al pie de la escalera (${at.x.toFixed(1)}, ${at.y.toFixed(1)}, ${at.z.toFixed(1)})`);
check(Math.abs(down.fov - 40) < 0.5 && down.eye[2] > at.z + 4, "la cámara vuelve a su plano de siempre");
check(!down.post, "Woody deja de esperar");

await use();
await wait(1500);
await t.page.keyboard.down("KeyS");
await wait(300);
await t.page.keyboard.up("KeyS");
await wait(1800);
const walked = await state();
if (!touch) check(!walked.frozen && walked.y < PLATEAU.height + 0.2, "con una tecla de andar también se baja");

await t.done();

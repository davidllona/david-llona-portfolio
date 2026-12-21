// La cámara del asiento del autocine: entrar y salir sin saltos, pantalla entera en el encuadre, mirar alrededor y vuelta exacta al plano del jugador
// node tests/e2e/asiento.mjs [movil|vertical] [coche]
import { check, open, wait } from "./common.mjs";
import { CARS, SCREEN, ahead, ground } from "../../src/worlds/cosmic/layout.js";

const mode = process.argv.find((one) => ["movil", "vertical"].includes(one)) ?? "ancho";
const car = CARS[Number(process.argv.find((one) => /^\d$/.test(one)) ?? 1)];
const vertical = { width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true };
const t = await open({ mobile: mode !== "ancho", viewport: mode === "vertical" ? vertical : undefined, query: "?world=cosmic" });
const touch = mode !== "ancho";
if (touch) await t.page.tap(".overlay__enter");
await t.enter().catch(() => {});

const use = async () => {
 if (!touch) return t.page.keyboard.press("KeyE");
 await t.page.waitForSelector(".touch__action", { timeout: 5000 });
 await t.page.tap(".touch__action");
};
const pose = () => t.evaluate(() => {
 const { camera } = window.__world;
 return { position: camera.position.toArray(), quaternion: camera.quaternion.toArray(), fov: camera.fov, near: camera.near };
});
const apart = (a, b) => Math.hypot(...a.position.map((one, i) => one - b.position[i]));
const angle = (a, b) => (2 * Math.acos(Math.min(1, Math.abs(a.quaternion.reduce((sum, one, i) => sum + one * b.quaternion[i], 0)))) * 180) / Math.PI;
const record = (ms) => t.evaluate((ms) => new Promise((resolve) => {
 const { camera } = window.__world, began = performance.now(), track = [];
 const tick = () => {
  const now = performance.now() - began;
  track.push([now, ...camera.position.toArray()]);
  if (now < ms) requestAnimationFrame(tick);
  else resolve(track);
 };
 tick();
}), ms);
// El mayor paso entre fotogramas frente al recorrido total: un salto se lo come casi entero de una vez
const jump = (track) => {
 const steps = track.slice(1).map((one, i) => Math.hypot(...[1, 2, 3].map((k) => one[k] - track[i][k])) / Math.max(1, (one[0] - track[i][0]) / 16.7));
 return Math.max(...steps) / steps.reduce((sum, one) => sum + one, 0);
};

// El primer paso acaba con el plano de llegada, que no es el del jugador
await t.evaluate(() => (window.__world.input.keys.forward = true));
await wait(300);
await t.evaluate(() => (window.__world.input.keys.forward = false));
await wait(1200);
await t.put(car.use.x, car.use.z, { settle: 6000 });
const before = await pose();
const going = record(1500);
await use();
const entry = await going;
check(jump(entry) < 0.12, `la cámara entra sin saltos (mayor paso, ${(jump(entry) * 100).toFixed(1)} % del recorrido)`);
await wait(600);
const seated = await pose();
check(seated.near < 0.1, `plano próximo corto dentro del coche (${seated.near.toFixed(2)})`);
await t.shot(`asiento-${mode}-${car.i}`);

const corners = await Promise.all([-1, 1].flatMap((side) => [0, 1].map((up) => {
 const at = ahead(SCREEN, SCREEN.turn, 0, (side * SCREEN.width) / 2);
 return t.screen(at.x, ground(SCREEN.x, SCREEN.z) + SCREEN.lift + up * SCREEN.height, at.z);
})));
const size = t.page.viewport(), xs = corners.map(([x]) => x / size.width), ys = corners.map(([, y]) => y / size.height);
check([...xs, ...ys].every((one) => one > 0 && one < 1), `la pantalla cabe entera (${(100 * (Math.max(...xs) - Math.min(...xs))).toFixed(0)} % del ancho, ${(100 * (Math.max(...ys) - Math.min(...ys))).toFixed(0)} % del alto, FOV ${seated.fov.toFixed(0)}°)`);

await t.evaluate(() => window.dispatchEvent(new WheelEvent("wheel", { deltaY: 400 })));
await wait(500);
check(angle(seated, await pose()) < 0.1 && apart(seated, await pose()) < 0.01, "quieto: ni la rueda ni la cámara del jugador lo mueven");

const middle = [size.width / 2, size.height / 2];
const drag = async (dx, dy) => {
 if (touch) {
  await t.page.touchscreen.touchStart(...middle);
  await t.page.touchscreen.touchMove(middle[0] + dx, middle[1] + dy);
 } else {
  await t.page.mouse.move(...middle);
  await t.page.mouse.down();
  await t.page.mouse.move(middle[0] + dx, middle[1] + dy, { steps: 4 });
 }
 await wait(900);
 const turned = await pose();
 if (touch) await t.page.touchscreen.touchEnd();
 else await t.page.mouse.up();
 return turned;
};
const side = await drag(-size.width * 0.49, 0);
await t.shot(`asiento-${mode}-${car.i}-lado`);
check(angle(seated, side) > 20 && angle(seated, side) < 26, `arrastrando se mira hasta ${angle(seated, side).toFixed(1)}° al lado`);
await wait(1800);
check(angle(seated, await pose()) < 0.5, "al soltar vuelve sola al centro");
const up = await drag(0, size.height * 0.45);
check(angle(seated, up) > 7 && angle(seated, up) < 10.5, `y ${angle(seated, up).toFixed(1)}° en vertical`);
await wait(1500);

const leaving = record(1500);
if (touch) await t.page.tap(".cinema__button--leave");
else await use();
const exit = await leaving;
check(jump(exit) < 0.12, `sale sin saltos (${(jump(exit) * 100).toFixed(1)} %)`);
await wait(900);
const after = await pose();
check(apart(before, after) < 0.02 && angle(before, after) < 0.1 && after.fov === before.fov && after.near === before.near, `vuelve al plano exacto del jugador (${(apart(before, after) * 100).toFixed(1)} cm, ${angle(before, after).toFixed(2)}°, FOV ${after.fov})`);
await t.done();

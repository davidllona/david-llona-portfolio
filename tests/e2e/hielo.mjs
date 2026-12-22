// En invierno, los cristales de hielo grandes de The Cosmic Lab no se atraviesan y los pequeños quedan por debajo de la rodilla
// node tests/e2e/hielo.mjs
import { check, open, wait } from "./common.mjs";

const t = await open({ query: "?world=cosmic&estacion=invierno" });
await t.enter();
await t.page.waitForFunction(() => window.__world.scene.getObjectByName("cristal de hielo"), { timeout: 30000 });
const ice = await t.evaluate(() => {
 const mesh = window.__world.scene.getObjectByName("cristal de hielo"), sizes = [], spots = [];
 for (let i = 0; i < mesh.count; i++) {
  sizes.push(Math.hypot(mesh.instanceMatrix.array[i * 16], mesh.instanceMatrix.array[i * 16 + 1], mesh.instanceMatrix.array[i * 16 + 2]));
  spots.push({ x: mesh.instanceMatrix.array[i * 16 + 12], z: mesh.instanceMatrix.array[i * 16 + 14] });
 }
 return { sizes, spots };
});
const TALL = 1.13, tall = ice.sizes.map((size) => size * TALL), big = tall.filter((one) => one > 0.6), small = tall.filter((one) => one <= 0.6);
check(big.length > 5 && small.length > big.length, `hay cristales grandes (${big.length}) y pequeños (${small.length})`);
check(Math.max(...small) < 0.45, `los pequeños quedan por debajo de la rodilla (el mayor, ${Math.max(...small).toFixed(2)} m)`);
const at = ice.sizes.findIndex((size) => size * TALL > 0.6), spot = ice.spots[at];
await t.put(spot.x - 1.2, spot.z, { settle: 600 });
await t.page.keyboard.down("KeyD");
await wait(1500);
await t.page.keyboard.up("KeyD");
const stopped = await t.evaluate(() => ({ x: window.__world.player.position.x, z: window.__world.player.position.z }));
check(Math.hypot(stopped.x - spot.x, stopped.z - spot.z) > 0.3, `un cristal grande no se atraviesa (el astronauta se queda a ${Math.hypot(stopped.x - spot.x, stopped.z - spot.z).toFixed(2)} m de su centro)`);
const errors = t.pageErrors.filter((one) => !/ResizeObserver/.test(one));
check(!errors.length, `sin errores en la página${errors.length ? `: ${errors[0]}` : ""}`);
await t.done();

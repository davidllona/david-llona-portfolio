// Capturas del mundo 3 para revisar a ojo: node tests/e2e/mundo3-vistas.mjs [movil] [carpeta] [vista…]
import { open, wait } from "./common.mjs";

const mobile = process.argv.includes("movil");
const args = process.argv.slice(2).filter((one) => one !== "movil");
const folder = args[0]?.includes("/") ? args.shift() : "capturas/55-cosmic/";
const query = process.env.VISTAS_QUERY ?? "";
const VIEWS = {
 llegada: { at: [4.2, 7.8], arrival: true },
 arriba: { at: [0, -12], focus: [-2, 0, -14], distance: 5.6, lift: 3.4 },
 autocine: { at: [-8, -3.5], focus: [-15, 2, -9.5], distance: 1.6 },
 recreativos: { at: [9, -7.6], focus: [15, 2, -9], distance: 1.5 },
 laboratorio: { at: [0, -15], focus: [0, 1.5, -25], distance: 2.2 },
 antena: { at: [0, -29.5], focus: [0, 3, -37], distance: 1.8 },
};
const wanted = args.length ? args : Object.keys(VIEWS);
const t = await open({ mobile, query: `?world=cosmic${query}` });
await t.enter();
for (const name of wanted) {
 const view = VIEWS[name];
 if (!view.arrival) await t.put(...view.at, { settle: 1500 });
 if (view.arrival) {
  await wait(2600);
  await t.page.screenshot({ path: `${folder}${name}${mobile ? "-movil" : ""}.jpg`, type: "jpeg", quality: 86 });
  continue;
 }
 await t.evaluate((view) => {
  const w = window.__world;
  w.rig.focus = view.focus ? { x: view.focus[0], y: view.focus[1], z: view.focus[2] } : null;
  w.rig.distance = view.distance ?? 1;
  w.rig.lift = view.lift ?? 1;
 }, view);
 await wait(2200);
 await t.page.screenshot({ path: `${folder}${name}${mobile ? "-movil" : ""}.jpg`, type: "jpeg", quality: 86 });
}
console.log(t.pageErrors.join("\n") || "sin errores de página", "\n", t.logs.slice(0, 5).join("\n"));
await t.browser.close();
process.exit(0);

// Capturas del mundo 3 para revisar a ojo: node tests/capturas/mundo3-vistas.mjs [movil] [amanecer] [carpeta/] [vista…]
// Con «amanecer» se encienden las cuatro máquinas antes de las capturas
import { open, wait } from "../e2e/common.mjs";
import { ANTENNA, BOOTH, CARS, CORE, DOME, MACHINES, OFFICE, OFFICE_PROPS, POPCORN, SCREEN, ahead, ground } from "../../src/worlds/cosmic/layout.js";

const mobile = process.argv.includes("movil");
const dawn = process.argv.includes("amanecer");
const args = process.argv.slice(2).filter((one) => one !== "movil" && one !== "amanecer");
const folder = args[0]?.includes("/") ? args.shift() : "capturas/55-cosmic/";
const query = process.env.VISTAS_QUERY ?? "";
const middle = ahead(DOME, DOME.turn, -3);
const inside = ahead(DOME, DOME.turn, 1.6);
const desk = OFFICE_PROPS.desk;
const guest = ahead(OFFICE, OFFICE.turn, 0.8);
const lookFrom = (eye, at) => Math.atan2(eye.x - at.x, eye.z - at.z);
const rows = ahead(SCREEN, SCREEN.turn, 11.3);
const rowsFrom = ahead(rows, SCREEN.turn + 1.1, 7);
// De cerca y desde el lado de la plaza
function close(at, height, distance) {
 const toward = Math.atan2(-at.x, -6 - at.z);
 const stand = ahead(at, toward, 2.5);
 return { at: [stand.x, stand.z], focus: [at.x, ground(at.x, at.z) + height, at.z], distance, yaw: toward };
}
const VIEWS = {
 llegada: { arrival: true },
 arriba: { at: [0, -12], focus: [-2, 0, -14], distance: 5.6, lift: 3.4 },
 autocine: { car: 1 },
 coches: { at: [rowsFrom.x, rowsFrom.z], focus: [rows.x, ground(rows.x, rows.z) + 0.6, rows.z], distance: 1.25, yaw: lookFrom(rowsFrom, rows) },
 recreativos: { at: [9, -7.6], focus: [15, 2, -9], distance: 1.5 },
 "recreativos-dentro": { at: [inside.x, inside.z], focus: [middle.x, ground(middle.x, middle.z) + 1.2, middle.z], distance: 0.75, yaw: lookFrom(inside, middle) },
 oficina: { at: [guest.x, guest.z], focus: [desk.x, ground(desk.x, desk.z) + 1, desk.z], distance: 0.6, yaw: lookFrom(DOME, desk) },
 "oficina-fuera": { at: [ahead(OFFICE, OFFICE.turn, -1, 5).x, ahead(OFFICE, OFFICE.turn, -1, 5).z], focus: [OFFICE.x, 1.2, OFFICE.z], distance: 1.2, yaw: lookFrom(ahead(OFFICE, OFFICE.turn, 1, 6), OFFICE) },
 "recreativos-puerta": { at: [DOME.entry.x, DOME.entry.z], focus: [DOME.x, 2.4, DOME.z], distance: 1.5, yaw: lookFrom(ahead(DOME, DOME.turn, 10), DOME) },
 laboratorio: { at: [0, -15], focus: [CORE.x, 1.5, CORE.z - 1], distance: 2.2 },
 antena: { at: [0, -29.5], focus: [ANTENNA.x, 3, ANTENNA.z + 0.5], distance: 1.8 },
 palomitas: { at: [ahead(POPCORN, lookFrom(POPCORN, BOOTH), 2.2).x, ahead(POPCORN, lookFrom(POPCORN, BOOTH), 2.2).z], focus: [POPCORN.x, ground(POPCORN.x, POPCORN.z) + 0.9, POPCORN.z], distance: 0.4, yaw: lookFrom(POPCORN, BOOTH) },
 taquilla: close(BOOTH, 1.6, 0.9),
 alfombra: close({ x: -1.1, z: 0.6 }, 0.7, 1.1),
 yunque: close(MACHINES.epidos, 1.4, 0.75),
 caseta: close(MACHINES.chuchometro, 1.8, 0.75),
 recreativa: close(ahead(DOME, DOME.turn, -1.5), 1.2, 0.6),
 proyector: { at: [ahead(BOOTH, BOOTH.turn, 4.5).x, ahead(BOOTH, BOOTH.turn, 4.5).z], focus: [BOOTH.x, ground(BOOTH.x, BOOTH.z) + 1.8, BOOTH.z], distance: 1.1, yaw: BOOTH.turn + 0.5 },
 ...Object.fromEntries(CARS.map((car) => [`coche-${car.i + 1}`, { car: car.i }])),
};
const wanted = args.length ? args : Object.keys(VIEWS);
const viewport = mobile ? { width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true } : { width: 1440, height: 900 };
const t = await open({ mobile, viewport, query: `?world=cosmic${query}` });
if (mobile) await t.page.tap(".overlay__enter").catch(() => {});
await t.enter().catch(() => {});
setTimeout(() => {
 console.log("atascado");
 process.exit(2);
}, 240000);
const shot = (name) => t.page.screenshot({ path: `${folder}${name}${dawn ? "-amanecer" : "-noche"}${mobile ? "-movil" : ""}.jpg`, type: "jpeg", quality: 86 });
const use = async () => {
 if (!mobile) return t.page.keyboard.press("KeyE");
 await t.page.waitForSelector(".touch__action", { timeout: 4000 }).catch(() => {});
 const at = await t.center(".touch__action");
 if (at) await t.page.touchscreen.tap(...at);
};

if (dawn) {
 await t.put(0, -14, { settle: 300 });
 await t.evaluate(() => window.__world.lab.ready.forEach((id) => window.__world.lab.quest.switchOn(id)));
 await t.page.waitForFunction(() => window.__world.lab.quest.flag("lit") && window.__world.lab.finale === null, { timeout: 40000 });
 await wait(1500);
}
for (const name of wanted) {
 const view = VIEWS[name];
 if (view.arrival) {
  if (dawn) await t.put(4.2, 7.8, { settle: 2600 });
  else await wait(2600);
  await shot(name);
  continue;
 }
 if (view.car !== undefined) {
  const car = CARS[view.car];
  await t.put(car.use.x, car.use.z, { settle: 1200 });
  await use();
  await wait(2800);
  await shot(name);
  await t.evaluate(() => window.__world.cinema.leave?.());
  await wait(1800);
  continue;
 }
 await t.put(...view.at, { settle: 1500 });
 await t.evaluate((view) => {
  const w = window.__world;
  w.rig.focus = { x: view.focus[0], y: view.focus[1], z: view.focus[2] };
  w.rig.distance = view.distance ?? 1;
  w.rig.lift = view.lift ?? 1;
  w.rig.yaw = view.yaw ?? 0;
 }, view);
 await wait(2200);
 await shot(name);
 await t.evaluate(() => Object.assign(window.__world.rig, { focus: null, distance: 1, lift: 1, yaw: 0 }));
}
console.log(t.pageErrors.join("\n") || "sin errores de página", "\n", t.logs.slice(0, 5).join("\n"));
await t.browser.close();
process.exit(0);

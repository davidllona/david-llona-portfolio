import { open, check, wait } from "./common.mjs";
import { ANTENNA, ARENA, CARS, FIELD, OFFICE, ahead } from "../../src/worlds/cosmic/layout.js";
import { OFFICE_TEXT } from "../../src/content/guinos.js";

// Un recorrido por los guiños del mundo 3 (el sofá y el teseracto van en sofa.mjs); con «movil» se hace con la pantalla táctil
const VIEWS = {
 ancho: { viewport: { width: 1440, height: 900 } },
 movil: { mobile: true, viewport: { width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true } },
};
const name = process.argv[2] ?? "ancho";
const view = VIEWS[name];
const only = process.argv[3];
const t = await open({ ...view, query: "?world=cosmic" });
if (view.mobile) await t.page.tap(".overlay__enter").catch(() => {});
await t.enter().catch(() => {});
await wait(3500);
const shot = (what) => t.shot(`guinos-${name}-${what}`);
const use = async () => {
 if (!view.mobile) return t.page.keyboard.press("KeyE");
 await t.page.waitForSelector(".touch__action", { timeout: 4000 }).catch(() => {});
 const at = await t.center(".touch__action");
 if (at) await t.page.touchscreen.tap(...at);
};
const press = async (selector) => {
 const at = await t.center(selector);
 if (!at) return false;
 if (view.mobile) await t.page.touchscreen.tap(...at);
 else await t.page.mouse.click(...at);
 return true;
};
const unlocked = (id) => t.evaluate((id) => Boolean(JSON.parse(localStorage.getItem("planeta-logros") ?? "{}").unlocked?.[id]), id);
const until = async (test, seconds) => {
 for (let i = 0; i < seconds * 5; i++) {
  if (await test()) return true;
  await wait(200);
 }
 return false;
};
const run = (id) => !only || only === id;
const loop = (name) => t.evaluate((name) => window.__world.audio.extraLoops()[name]?.set ?? 0, name);

if (run("donut")) {
 await t.put(ANTENNA.x, ANTENNA.z + 3.6, { settle: 600 });
 const seen = await until(() => unlocked("mmm-donut"), 9);
 await shot("donut");
 check(seen, "mirando la luna donut desde la antena se consigue «Mmm, donut»");
 check((await t.speech()) === "Mmm…" || seen, `Woody se relame: «${await t.speech()}»`);
}

if (run("vaso")) {
 const car = CARS[2];
 await t.put(car.use.x, car.use.z, { settle: 1200 });
 await use();
 await wait(2200);
 check(await t.evaluate(() => window.__world.cinema.car === 2), "sube al coche burbuja más cercano al géiser");
 await t.evaluate(() => (window.__world.geysers[0].idle = 0));
 await wait(700);
 await shot("vaso");
 check(await until(() => unlocked("algo-se-acerca"), 4), "el géiser revienta, el vaso tiembla y se consigue «Algo se acerca»");
 await press(".cinema__button--leave");
 await wait(1800);
 check(await t.evaluate(() => window.__world.cinema.car === null), "baja del coche");
}

if (run("trigo")) {
 const edge = ahead(FIELD, FIELD.turn, 0, -FIELD.width / 2 - 0.6);
 await t.put(edge.x, edge.z, { settle: 900 });
 await t.evaluate((turn) => (window.__world.rig.yaw = 0, turn), FIELD.turn);
 await t.page.keyboard.down("KeyD");
 await wait(1600);
 const inside = await t.evaluate(() => ({ distance: window.__world.rig.distance }));
 const rustle = await loop("trigo");
 await t.evaluate(() => document.querySelector(".sound-toggle")?.click());
 await wait(400);
 const silent = await t.evaluate(() => window.__world.audio.master());
 await t.evaluate(() => document.querySelector(".sound-toggle")?.click());
 await shot("trigo");
 await t.page.keyboard.up("KeyD");
 check(inside.distance < 0.95, `andando entre las espigas la cámara se acerca (${inside.distance.toFixed(2)})`);
 check(rustle > 0.02, `y suena el roce del trigo (${rustle})`);
 check(silent < 0.001, `con el sonido quitado no se oye (salida ${silent.toFixed(3)})`);
 await wait(1500);
 check((await loop("trigo")) === 0, "parado, el trigo deja de sonar");
 await t.put(ARENA.x + 2, ARENA.z, { settle: 800 });
 await t.put(ARENA.x, ARENA.z, { settle: 1200 });
 await shot("arena");
 check(await unlocked("campo-de-trigo"), "en el centro de la arena se consigue «Campo de trigo»");
}

if (run("despacho")) {
 const bowl = ahead(OFFICE, OFFICE.turn, -0.35 + 0.75, 0.55 + 0.35);
 await t.put(bowl.x, bowl.z, { settle: 1200 });
 check((await t.hint()) === OFFICE_TEXT.bowl, `junto al frutero: «${await t.hint()}»`);
 const before = await t.evaluate(() => [...window.__world.scene.getObjectByName("naranjas").instanceMatrix.array.slice(12, 15)]);
 await use();
 await wait(1500);
 const after = await t.evaluate(() => [...window.__world.scene.getObjectByName("naranjas").instanceMatrix.array.slice(12, 15)]);
 await shot("naranjas");
 check(Math.hypot(after[0] - before[0], after[2] - before[2]) > 0.2, "las naranjas ruedan por la mesa");
}

if (!only) {
 await t.evaluate(() => document.querySelector(".quick__trophy")?.click());
 await wait(800);
 const section = await t.text(".achievements__season--winks");
 await t.evaluate(() => document.querySelector(".achievements__season--winks")?.scrollIntoView({ block: "start" }));
 await wait(400);
 await shot("panel");
 check(/3\/5/.test(section ?? ""), `en el panel, la sección «Guiños» cuenta los tres de este recorrido: ${section}`);
}

await t.done();

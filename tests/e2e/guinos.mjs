import { open, check, wait } from "./common.mjs";
import { ANTENNA, ARENA, BOOTH, CARS, FIELD, OFFICE, OFFICE_PROPS, POCKET, RIFT, SOFA, ahead, ground } from "../../src/worlds/cosmic/layout.js";
import { OFFICE_TEXT, RIFT_TEXT, SOFA_TEXT, ESCAPE } from "../../src/content/guinos.js";

// Un recorrido por los guiños del mundo 3; con «movil» se hace con la pantalla táctil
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
 const guest = OFFICE_PROPS.guest;
 await t.put(guest.x, guest.z, { settle: 1400 });
 check((await t.hint()) === OFFICE_TEXT.talk, `en el despacho: «${await t.hint()}»`);
 await shot("despacho");
 await use();
 await wait(900);
 check((await t.text(".modal__card")).includes(OFFICE_TEXT.deal), "el alien ofrece el trato con sus palabras");
 await press(".modal__link");
 await t.page.waitForSelector(".bones", { timeout: 4000 }).catch(() => {});
 await wait(700);
 await press(".bones__actions .modal__link");
 check(await until(() => t.evaluate(() => Boolean(window.__world.bones)), 3), "empieza la partida de «Huesos en órbita»");
 await wait(4200);
 await t.evaluate(() => (window.__world.bones.time = 0));
 check(await until(() => unlocked("un-trato-justo"), 4), "al acabar la partida se consigue «Un trato justo»");
 await t.page.keyboard.press("Escape");
 await wait(800);
 check(await t.evaluate(() => Boolean(window.__world.scene.getObjectByName("hueso del trato"))), "Woody lleva el hueso en la escafandra");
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

if (run("tunel")) {
 const poster = ahead(BOOTH, BOOTH.turn, -0.35, 2.0);
 await t.put(poster.x, poster.z, { withWoody: false, settle: 1200 });
 check((await t.hint()) === ESCAPE.poster, `en la caseta: «${await t.hint()}»`);
 await use();
 await wait(700);
 check((await t.hint()) === ESCAPE.crawl, "al quitar el póster aparece el agujero");
 await shot("poster");
 await use();
 await wait(4000);
 const muffled = await loop("tormenta");
 await shot("tunel");
 check(await t.evaluate(() => window.__world.scene.getObjectByName("túnel").visible && window.__world.player.pose?.name === "Astro_CrouchIdle"), "a gatas por el túnel");
 await wait(5500);
 const open = await loop("tormenta");
 await shot("lluvia");
 check(muffled > 0.01 && open > muffled * 1.5, `la tormenta suena apagada en el túnel y entera al salir (${muffled} → ${open})`);
 check(await until(() => unlocked("libre"), 10), "bajo la lluvia junto a la piscina se consigue «Libre»");
 await wait(1800);
 check((await loop("tormenta")) === 0, "y se calla al acabar");
}

if (run("teseracto")) {
 await t.put(RIFT.x, RIFT.z, { withWoody: false, settle: 400 });
 await t.evaluate((y) => {
  const w = window.__world;
  w.player.position.y = y;
  w.player.velocity.y = 0;
 }, ground(RIFT.x, RIFT.z) + RIFT.lift - 1);
 check(await until(() => t.evaluate((p) => window.__world.world().height(p.x, p.z) === p.y, POCKET), 6), "saltar al agujero lleva al teseracto");
 await wait(2500);
 await shot("teseracto");
 const books = { x: POCKET.x + 2.6, z: POCKET.z - 6.3 + 1.0 };
 await t.put(books.x, books.z, { withWoody: false, settle: 1500 });
 check((await t.hint()) === RIFT_TEXT.push, `junto a la estantería: «${await t.hint()}»`);
 for (let i = 0; i < 5; i++) {
  await use();
  await wait(700);
 }
 await shot("david");
 check(await unlocked("mas-alla-del-tiempo"), "cinco empujones escriben DAVID en binario: «Más allá del tiempo»");
 const door = { x: POCKET.x - 3.6, z: POCKET.z + 3.2 };
 await t.put(door.x + 0.6, door.z + 0.6, { withWoody: false, settle: 1500 });
 check((await t.hint()) === RIFT_TEXT.leave, "la salida del teseracto");
 await use();
 await wait(2600);
 const back = await t.pos();
 await shot("vuelta");
 check(Math.hypot(back.x - RIFT.x, back.z - RIFT.z) < 4, "de vuelta en la colina");
 check((await t.speech()) === RIFT_TEXT.back, `Woody espera con un bocadillo: «${await t.speech()}»`);
}

if (run("sofa")) {
 const spot = ahead(SOFA, SOFA.turn, 1.2);
 const gags = [];
 const sit = async (label) => {
  await t.put(spot.x, spot.z, { settle: 1200 });
  check((await t.hint()) === SOFA_TEXT.sit, `delante del sofá: «${await t.hint()}»`);
  await use();
  if (label === 2) {
   const tv = { on: 0, hum: 0 };
   await until(async () => Object.assign(tv, await t.evaluate(() => ({ on: window.__world.audio.played["muestra:tele-encender"] ?? 0, hum: window.__world.audio.extraLoops()["tele-zumbido"]?.set ?? 0 }))).hum > 0.01, 6);
   check(tv.on > 0 && tv.hum > 0.01, `la tele suena al encenderse y luego zumba (${tv.on}, ${tv.hum})`);
  } else await wait(2600);
  await shot(`sofa-${label}`);
  await until(() => t.evaluate(() => !window.__world.player.frozen || window.__world.ui3d.hint?.text === "Levantarse"), 10);
  gags.push(await t.evaluate(() => JSON.parse(localStorage.getItem("planeta-logros")).sets["gag-de-sofa"]?.length ?? 0));
  if ((await t.hint()) === SOFA_TEXT.stand) {
   await use();
   await wait(1600);
  }
 };
 for (let i = 1; i <= 5; i++) await sit(i);
 check(gags.join() === "1,2,3,4,5", `cada vez un gag distinto, en orden (${gags.join()})`);
 await t.evaluate(() => localStorage.setItem("sofa-veces", "9"));
 await sit(6);
 check(await unlocked("gag-de-sofa"), "a la décima vez la cámara se aleja hasta la galaxia: «Gag de sofá»");
}

if (!only) {
 await t.evaluate(() => document.querySelector(".quick__trophy")?.click());
 await wait(800);
 const section = await t.text(".achievements__season--winks");
 await t.evaluate(() => document.querySelector(".achievements__season--winks")?.scrollIntoView({ block: "start" }));
 await wait(400);
 await shot("panel");
 check(/7\/7/.test(section ?? ""), `en el panel, la sección «Guiños» cuenta ${section}`);
}

await t.done();

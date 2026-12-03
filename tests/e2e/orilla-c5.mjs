import { open, check, wait } from "./common.mjs";
import { PROJECT_CABINS, SCATTER, SEA, WATER_LEVEL, WELL, cabinFront, groundHeight } from "../../src/worlds/living/layout.js";

const VIEWS = {
 ancho: { viewport: { width: 1920, height: 800 } },
 movil: { mobile: true, viewport: { width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true } },
};
const [name = "ancho", only] = process.argv.slice(2);
const view = VIEWS[name];
const shot = (t, what) => t.shot(`c5-${name}-${what}`);

async function start(keep = false) {
 const t = await open({ ...view, prepare: keep ? (page) => page.evaluateOnNewDocument(() => sessionStorage.setItem("e2e-conservar", "1")) : undefined });
 if (view.mobile) await t.page.tap(".overlay__enter");
 else await t.page.click(".overlay__enter");
 await t.page.waitForFunction(() => window.__world.rig.intro === 0, { timeout: 20000 });
 await wait(1500);
 return t;
}
const use = async (t) => {
 if (!view.mobile) return t.page.keyboard.press("KeyE");
 await t.page.waitForSelector(".touch__action", { timeout: 4000 }).catch(() => {});
 const at = await t.center(".touch__action");
 if (at) await t.page.touchscreen.tap(...at);
};
const unlocked = (t, id) => t.evaluate((id) => Boolean(JSON.parse(localStorage.getItem("planeta-logros") ?? "{}").unlocked?.[id]), id);
const wet = (angle, out = 0.9) => {
 let r = 30;
 while (groundHeight(Math.cos(angle) * r, Math.sin(angle) * r) > WATER_LEVEL) r += 0.05;
 return { x: Math.cos(angle) * (r + out), z: Math.sin(angle) * (r + out) };
};
const focus = (t, at, { distance = 0.5, tilt = 0.3, lift = 1, yaw = 0 } = {}) => t.evaluate((at, distance, tilt, lift, yaw) => Object.assign(window.__world.rig, { focus: { x: at.x, y: at.y ?? 0.5, z: at.z }, distance, tilt, lift, yaw }), at, distance, tilt, lift, yaw);
const release = (t) => t.evaluate(() => (window.__world.rig.focus = null));

async function well() {
 const t = await start();
 await t.put(WELL.x + 0.5, WELL.z + 3.6, { withWoody: false, settle: 5500 });
 await shot(t, "pozo");
 await t.done();
}

async function beach() {
 const t = await start();
 const middle = wet((SEA.beach.from + SEA.beach.to) / 2, -1.5);
 await t.put(middle.x, middle.z, { withWoody: true, settle: 1000 });
 await t.evaluate(() => (window.__world.rig.zoom = 1.9));
 await t.moment("day");
 await shot(t, "playa-dia");
 const sea = { x: (middle.x + SEA.lighthouse.x) / 2, y: 2, z: middle.z - 12 };
 await focus(t, sea, { distance: view.mobile ? 0.6 : 1.3, tilt: -0.35, lift: 0.5 });
 await wait(2500);
 await shot(t, "playa-dia-mar");
 await release(t);
 await t.moment("night", 4000);
 await shot(t, "playa-noche");
 await focus(t, sea, { distance: view.mobile ? 0.6 : 1.3, tilt: -0.35, lift: 0.5 });
 await wait(2500);
 await shot(t, "playa-noche-mar");
 await focus(t, { x: SEA.lighthouse.x, y: 4, z: SEA.lighthouse.z + 6 }, { distance: view.mobile ? 1.3 : 1, tilt: 0.1 });
 await wait(2500);
 await shot(t, "faro-noche");
 await release(t);
 await t.evaluate(() => (window.__world.rig.zoom = 1));
 await t.moment("day");
 await t.done();
}

async function secret() {
 const t = await start(true);
 const { from, to, stretches } = SEA.beach;
 const hidden = await t.evaluate(() => window.__world.shoreWalk.phase);
 check(hidden === "hidden", `antes del paseo el cofre no está (${hidden})`);
 for (let i = stretches - 1; i >= 0; i--) {
  const spot = wet(from + ((i + 0.5) / stretches) * (to - from));
  await t.put(spot.x, spot.z, { withWoody: true, settle: 500 });
 }
 const walk = await t.evaluate(() => ({ phase: window.__world.shoreWalk.phase, stretches: window.__world.shoreWalk.stretches.size }));
 check(walk.phase === "revealed", `recorrer los ${stretches} tramos por el agua, en cualquier orden, destapa el secreto (${walk.stretches} tramos, ${walk.phase})`);
 await t.put(SEA.chest.x + 4.5, SEA.chest.z - 1.5, { withWoody: true, settle: 1200 });
 await wait(400);
 await shot(t, "marea-baja");
 await wait(3500);
 await shot(t, "rastro-y-cofre");
 await t.put(SEA.chest.x + 1.4, SEA.chest.z + 0.4, { withWoody: true, settle: 600 });
 await use(t);
 await wait(450);
 await shot(t, "cofre-abierto");
 await wait(900);
 check(await unlocked(t, "paseo-por-la-orilla"), "con la E (o el botón en móvil) se abre el cofre y da «Paseo por la orilla»");
 await wait(3500);
 const tide = await t.evaluate(() => window.__world.shoreWalk.phase);
 await shot(t, "logro");
 await t.page.reload({ waitUntil: "load" });
 await t.page.waitForFunction(() => !document.querySelector("#loader") && !document.querySelector(".overlay__enter")?.disabled, { timeout: 40000 });
 await wait(400);
 if (view.mobile) await t.page.tap(".overlay__enter");
 else await t.page.click(".overlay__enter");
 await t.page.waitForFunction(() => window.__world.rig.intro === 0, { timeout: 20000 });
 await wait(1200);
 const after = await t.evaluate(() => window.__world.shoreWalk.phase);
 check(tide === "open" && after === "open", `al volver, el cofre sigue abierto (${after})`);
 await t.done();
}

async function lamp() {
 const t = await start();
 const sign = cabinFront(PROJECT_CABINS[0]);
 const { x, z } = SCATTER.lanterns.reduce((best, one) => (Math.hypot(one.x - sign.x, one.z - sign.z) < Math.hypot(best.x - sign.x, best.z - sign.z) ? one : best));
 await t.put(x + 1.5, z + 1.2, { withWoody: false, settle: 400 });
 await t.evaluate((x, z) => {
  const w = window.__world;
  w.woody.position.set(x + 0.5, w.world().height(x + 0.5, z), z + 0.2);
  w.woody.post = { x: x + 0.5, z: z + 0.2, look: { x: x + 3, y: 0, z: z + 1 } };
 }, x, z);
 await wait(2500);
 await focus(t, { x, y: 0.6, z }, { distance: view.mobile ? 0.5 : 0.35, tilt: 0.3, yaw: 1.1 });
 await wait(1800);
 await shot(t, "woody-farola");
 await t.done();
}

const PARTS = { well, beach, secret, lamp };
for (const [part, run] of Object.entries(PARTS)) if (!only || only === part) await run();

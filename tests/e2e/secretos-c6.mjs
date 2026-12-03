import { open, check, wait } from "./common.mjs";
import { GARDEN, PROJECT_CABINS, PLAZA, SCATTER, SEA, SIGNPOSTS, WELL, cabinParts } from "../../src/worlds/living/layout.js";

const VIEWS = {
 ancho: { viewport: { width: 1920, height: 800 } },
 movil: { mobile: true, viewport: { width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true } },
};
const [name = "ancho", only] = process.argv.slice(2);
const view = VIEWS[name];
const shot = (t, what) => t.shot(`c6-${name}-${what}`);

async function start({ keep = false, query = "" } = {}) {
 const t = await open({ ...view, query, prepare: keep ? (page) => page.evaluateOnNewDocument(() => sessionStorage.setItem("e2e-conservar", "1")) : undefined });
 await enter(t);
 return t;
}
async function enter(t) {
 if (view.mobile) await t.page.tap(".overlay__enter");
 else await t.page.click(".overlay__enter");
 await t.page.waitForFunction(() => window.__world.rig.intro === 0, { timeout: 20000 });
 await wait(1500);
}
const use = async (t) => {
 if (!view.mobile) return t.page.keyboard.press("KeyE");
 await t.page.waitForSelector(".touch__action", { timeout: 4000 }).catch(() => {});
 const at = await t.center(".touch__action");
 if (at) await t.page.touchscreen.tap(...at);
};
const unlocked = (t, id) => t.evaluate((id) => Boolean(JSON.parse(localStorage.getItem("planeta-logros") ?? "{}").unlocked?.[id]), id);
const focus = (t, at, { distance = 0.5, tilt = 0.3, lift = 1, yaw = 0 } = {}) => t.evaluate((at, distance, tilt, lift, yaw) => Object.assign(window.__world.rig, { focus: { x: at.x, y: at.y ?? 0.5, z: at.z }, distance, tilt, lift, yaw }), at, distance, tilt, lift, yaw);
const release = (t) => t.evaluate(() => (window.__world.rig.focus = null));
const near = (list, spot) => list.reduce((best, one) => (Math.hypot(one.x - spot.x, one.z - spot.z) < Math.hypot(best.x - spot.x, best.z - spot.z) ? one : best));

async function well() {
 const t = await start();
 await t.put(WELL.x + 0.5, WELL.z + 3.6, { withWoody: false, settle: 5500 });
 await shot(t, "pozo");
 await focus(t, { x: WELL.x, y: 1.2, z: WELL.z }, { distance: view.mobile ? 0.7 : 0.5, tilt: 0, lift: 0.45, yaw: 0 });
 await wait(2200);
 await shot(t, "pozo-de-frente");
 await t.done();
}

async function stones() {
 const t = await start();
 await t.put(-19.4, -38.5, { withWoody: false, settle: 1500 });
 await focus(t, { x: -19.4, y: 0, z: -41.2 }, { distance: view.mobile ? 0.6 : 0.45, tilt: 0.25 });
 await wait(2500);
 await shot(t, "piedras-orilla");
 await t.put(12.8, 41, { withWoody: false, settle: 1500 });
 await focus(t, { x: 12.8, y: 0, z: 43.5 }, { distance: view.mobile ? 0.6 : 0.45, tilt: 0.25, yaw: Math.PI });
 await wait(2500);
 await shot(t, "piedras-playa");
 await t.done();
}

// Woody esperando junto a cada tipo de farola, poste y cartel, con los colisionadores pintados
async function colliders() {
 const living = [
  ["farola", near(SCATTER.lanterns, { x: -12, z: -3 })],
  ["farola-plaza", { x: PLAZA.x + PLAZA.r + 0.9, z: 2.2 }],
  ["poste", { x: SIGNPOSTS[0].x, z: SIGNPOSTS[0].z }],
  ["cartel-staging", cabinParts(PROJECT_CABINS[1]).stand],
  ["farol-japones", { x: GARDEN.lamps[0][0], z: GARDEN.lamps[0][1] }],
 ];
 for (const [world, list] of [["living", living], ["twisted", null]]) {
  const t = await start({ query: `?debug=colisiones${world === "living" ? "" : `&world=${world}`}` });
  const spots = list ?? (await t.evaluate(() => {
   const w = window.__world, out = {};
   for (const one of w.probe.meshes()) {
    const label = one.label.split("/").pop();
    if (!/^(farola doblada|farolillo|baliza)$/.test(label) || out[label]) continue;
    const mesh = w.scene.getObjectById(one.id), m = new mesh.matrixWorld.constructor(), p = new mesh.position.constructor();
    if (mesh.isInstancedMesh) mesh.getMatrixAt(0, m);
    p.setFromMatrixPosition(mesh.isInstancedMesh ? m.premultiply(mesh.matrixWorld) : mesh.matrixWorld);
    out[label] = { x: p.x, z: p.z };
   }
   return Object.entries(out).map(([label, spot]) => [label.replace(/ /g, "-"), spot]);
  }));
  for (const [kind, spot] of spots) {
   await t.evaluate((spot) => {
    const w = window.__world, world = w.world(), away = Math.atan2(world.spawn.z - spot.z, world.spawn.x - spot.x);
    const px = spot.x + Math.cos(away) * 2.6, pz = spot.z + Math.sin(away) * 2.6;
    w.player.position.set(px, world.height(px, pz), pz);
    w.woody.position.set(spot.x + Math.cos(away) * 0.6, world.height(spot.x, spot.z), spot.z + Math.sin(away) * 0.6);
    w.woody.post = { x: spot.x, z: spot.z, look: { x: px, y: 0, z: pz } };
   }, spot);
   await focus(t, { x: spot.x, y: 0.6, z: spot.z }, { distance: view.mobile ? 0.75 : 0.6, tilt: 0.5 });
   await wait(4500);
   await shot(t, `colisiones-${kind}`);
   await t.evaluate(() => (window.__world.woody.post = null));
  }
  await release(t);
  await t.done();
 }
}

async function shore() {
 const t = await start({ keep: true });
 const phase = () => t.evaluate(() => window.__world.shoreWalk.phase);
 check((await phase()) === "hidden", "antes de tocar las estrellas el cofre no está");
 const first = SEA.stars[0];
 await t.put(first.x + 1.2, first.z + 1.6, { withWoody: true, settle: 1500 });
 await shot(t, "estrella-varada");
 for (const [i, star] of [...SEA.stars.entries()].reverse()) {
  await t.put(star.x + 0.9, star.z + 0.9, { withWoody: true, settle: 900 });
  await use(t);
  await wait(i === 0 ? 300 : 1400);
  if (i === 0) await shot(t, "estrella-al-mar");
 }
 await wait(1500);
 check((await phase()) === "revealed", "al devolver las tres estrellas al mar, en cualquier orden, baja la marea y sale el cofre");
 await t.put(SEA.chest.x + 4.5, SEA.chest.z - 1.5, { withWoody: true, settle: 1200 });
 await shot(t, "marea-baja");
 await wait(3500);
 await shot(t, "cofre");
 await t.put(SEA.chest.x + 1.4, SEA.chest.z + 0.4, { withWoody: true, settle: 600 });
 await use(t);
 await wait(450);
 await shot(t, "cofre-abierto");
 await wait(900);
 check(await unlocked(t, "paseo-por-la-orilla"), "con la E (o el botón en móvil) se abre el cofre y da «Paseo por la orilla»");
 await shot(t, "logro-orilla");
 await t.page.reload({ waitUntil: "load" });
 await t.page.waitForFunction(() => !document.querySelector("#loader") && !document.querySelector(".overlay__enter")?.disabled, { timeout: 40000 });
 await wait(400);
 await enter(t);
 check((await phase()) === "open", "al volver, el cofre sigue abierto");
 await t.done();
}

async function bench() {
 const t = await start();
 const at = await t.evaluate(() => window.__world.bench.at);
 await t.put(at.x + 0.6, at.z + 1.2, { withWoody: true, settle: 1500 });
 await t.evaluate(() => window.__world.bench.sit());
 await wait(1500);
 const playing = await t.evaluate(() => window.__world.bench.jukebox.playing);
 check(Boolean(playing), `al sentarse suena la gramola (${playing})`);
 await wait(7500);
 await shot(t, "banco");
 const posture = await t.evaluate(() => window.__world.woodyBrain.posture);
 check(posture === "sit", `Woody se sienta delante del banco (${posture})`);
 await t.evaluate(() => window.__world.bench.stand());
 await wait(1500);
 check(!(await t.evaluate(() => window.__world.bench.jukebox.playing)), "al levantarse la gramola se para");
 await t.evaluate(() => window.__world.bench.sit());
 await wait(1200);
 const next = await t.evaluate(() => window.__world.bench.jukebox.playing);
 check(next && next !== playing, `al volver a sentarse suena la pista siguiente (${next})`);
 await t.evaluate(() => window.__world.bench.stand());
 await wait(1200);
 await t.done();
}

async function garden() {
 const t = await start({ keep: true });
 await t.moment("night", 4000);
 const lamps = GARDEN.lamps.map(([x, z]) => ({ x, z }));
 await t.put(GARDEN.x - 3.5, GARDEN.z + 6, { withWoody: true, settle: 1200 });
 await focus(t, { x: GARDEN.pond.x, y: 0.5, z: GARDEN.pond.z }, { distance: view.mobile ? 0.9 : 0.62, tilt: 0.4 });
 await wait(2500);
 await shot(t, "jardin-noche-apagado");
 check((await t.evaluate(() => window.__world.gardenLanterns.lit.size)) === 0, "de noche los faroles del jardín están apagados");
 await release(t);
 for (const lamp of lamps) {
  const side = Math.atan2(lamp.z - GARDEN.pond.z, lamp.x - GARDEN.pond.x);
  await t.put(lamp.x + Math.cos(side) * 1.1, lamp.z + Math.sin(side) * 1.1, { withWoody: false, settle: 700 });
  await use(t);
  await wait(500);
 }
 check((await t.evaluate(() => window.__world.gardenLanterns.lit.size)) === lamps.length, "con la E se encienden uno a uno");
 await t.put(GARDEN.x - 3.5, GARDEN.z + 6, { withWoody: true, settle: 300 });
 await focus(t, { x: GARDEN.pond.x, y: 0.5, z: GARDEN.pond.z }, { distance: view.mobile ? 0.9 : 0.62, tilt: 0.4 });
 await wait(3200);
 await shot(t, "jardin-noche-encendido");
 check(await unlocked(t, "el-ultimo-farol"), "al encender el último se gana «El último farol»");
 await t.moment("day", 4000);
 check((await t.evaluate(() => window.__world.gardenLanterns.lit.size)) === 0 && (await unlocked(t, "el-ultimo-farol")), "de día se apagan, pero el logro queda");
 await t.done();
}

const PARTS = { well, stones, colliders, shore, bench, garden };
for (const [part, run] of Object.entries(PARTS)) if (!only || only === part) await run();

import { open, check, wait } from "./common.mjs";
import { ACHIEVEMENTS } from "../../src/achievements/list.js";
import { GARDEN, PAD } from "../../src/worlds/living/layout.js";
import { TREE } from "../../src/worlds/living/christmas/places.js";
import { HALF_WIDTH, LENGTH, SLED_HALF, trackAt } from "../../src/worlds/living/christmas/track.js";

const FESTIVE = /\/models\/living\/navidad\/|\/audio\/navidad\/|\/christmas\/|\/musica\/navidad\.mp3/;
const watch = (list) => (page) => page.on("request", (request) => list.push(request.url()));
const enterTouch = async (t) => {
 await t.page.tap(".overlay__enter");
 await t.page.waitForFunction(() => window.__world.rig.intro === 0, { timeout: 15000 });
 await wait(900);
};
const sledState = (t) =>
 t.evaluate(() => {
  const w = window.__world, ride = w.sled.ride;
  return { phase: ride.phase, along: ride.along, offset: ride.offset, y: w.player.position.y, seated: w.player.seated, hint: w.ui3d.hint?.text ?? null, button: document.querySelector(".touch__action")?.textContent.trim() ?? null };
 });
const santaState = (t) =>
 t.evaluate(() => {
  const w = window.__world;
  const santa = w.scene.getObjectByName("Papá Noel"), trail = w.scene.getObjectByName("estela de Papá Noel");
  return { visible: santa.visible, at: santa.position.toArray(), sparks: trail.count, phase: w.ship.flight.phase, active: w.santa.flight.active };
 });

async function rideDown(t, { steer, shots = "" }) {
 const samples = [];
 for (let i = 0; i < 70; i++) {
  await wait(200);
  const now = await sledState(t);
  samples.push(now);
  if (i === 8) await steer?.();
  if (shots && [3, 14, 26].includes(i)) await t.shot(`${shots}-${i}`);
  if (now.phase !== "riding") break;
 }
 return samples;
}

const requests = [];
let t = await open({ query: "?temporada=navidad", prepare: watch(requests) });
await t.enter();

const world = await t.evaluate(async () => {
 const { uSnow } = await import("/src/experience/environment/snowCover.js");
 const w = window.__world;
 return { snow: w.scene.getObjectByName("nieve que cae")?.visible, cover: uSnow.value, ground: w.world().surface(0, 10), tree: !!w.scene.getObjectByName("árbol de Navidad") };
});
check(world.snow && world.cover === 1, "nieva y el manto blanco está puesto");
check(world.ground === "snow", `los pasos suenan a nieve sobre el suelo (${world.ground})`);
check(world.tree, "el árbol de Navidad está junto a la plataforma del cohete");
const lights = await t.evaluate(() => {
 const group = window.__world.scene.getObjectByName("luces de Navidad");
 let corners = 0;
 group?.traverse((one) => one.name.startsWith("bombillas") && (corners += one.geometry.attributes.position.count));
 return { bulbs: corners / 60, wires: Boolean(group?.getObjectByName("cables de las luces")) };
});
check(lights.bulbs > 700 && lights.wires, `hay luces de colores en farolas, guirnaldas y carteles (${lights.bulbs} bombillas)`);
await t.shot("dia-pueblo");

const tune = () => t.evaluate(() => ({ christmas: window.__world.audio.extraLoops().musica?.set ?? 0, garden: window.__world.audio.extraLoops().japan?.set ?? 0 }));
await t.page.waitForFunction(() => window.__world.audio.extraLoops().musica?.set > 0.1, { timeout: 20000 }).catch(() => {});
const music = await tune();
check(music.christmas > 0.1 && requests.some((url) => url.includes("/musica/navidad.mp3")), `suena la música de Navidad por el pueblo (volumen ${music.christmas})`);
await t.put(GARDEN.x - 3, GARDEN.z, { settle: 4500 });
const garden = await tune();
check(garden.christmas < 0.02 && garden.garden > 0.1, `en el jardín japonés se apaga y deja sonar la suya (Navidad ${garden.christmas}, jardín ${garden.garden})`);

await t.put(TREE.x, TREE.z + 2.4, { settle: 1200 });
await t.hold("KeyW", 1600);
const fromTree = await t.evaluate((tree) => Math.hypot(window.__world.player.position.x - tree.x, window.__world.player.position.z - tree.z), TREE);
check(fromTree >= TREE.solid, `el árbol choca: al andar contra él se queda a ${fromTree.toFixed(2)} m del tronco (radio ${TREE.solid})`);

await t.moment("night", 3000);
await t.put(TREE.x - 0.2, TREE.z + 4.6, { settle: 1500 });
const night = await t.evaluate(async () => {
 const { uniforms } = await import("/src/experience/theme.js");
 return { glow: uniforms.uGlow.value, lights: window.__world.scene.getObjectByName("luces del árbol")?.material.emissiveNode != null };
});
check(night.glow > 0.9 && night.lights, "de noche las luces del árbol brillan");
await t.shot("noche-arbol");
await t.put(-22, 1, { settle: 1500 });
await t.shot("noche-luces-plaza");
await t.moment("day", 3000);

const parked = await t.evaluate(() => window.__world.sled.parked);
await t.put(parked.x + 1.3, parked.z, { settle: 1500 });
check((await t.hint()) === "Bajar en trineo", `junto al trineo aparcado: «${await t.hint()}»`);
const counter = await t.text(".quick__trophy span");
await t.shot("trineo-inicio");
await t.page.keyboard.press("KeyE");
const ride = await rideDown(t, {
 steer: async () => {
  await t.page.keyboard.down("KeyD");
  await wait(700);
  await t.page.keyboard.up("KeyD");
 },
 shots: "trineo-bajada",
});
const riding = ride.filter((one) => one.phase === "riding");
const room = HALF_WIDTH - SLED_HALF;
check(riding.length > 10 && riding.every((one) => one.seated), `baja sentado todo el rato (${riding.length} muestras)`);
const lowest = Math.min(...riding.map((one) => one.y));
check(riding[0].y - lowest > 1.4 && riding.at(-1).y > lowest, `y baja la ladera y frena cuesta arriba: de ${riding[0].y.toFixed(2)} m a ${lowest.toFixed(2)} m, acaba a ${riding.at(-1).y.toFixed(2)} m`);
check(riding.some((one) => one.offset > 0.3) && riding.every((one) => Math.abs(one.offset) <= room + 1e-3), `gira con D sin salirse de los caballones (máximo ${Math.max(...riding.map((one) => one.offset)).toFixed(2)} de ${room.toFixed(2)})`);
check(riding.every((one) => one.hint === null), "mientras baja no se ofrece ninguna otra acción");
check(ride.at(-1).phase === "arrived" && riding.at(-1).along > LENGTH - 0.5, `llega al final de la pista (${riding.at(-1).along.toFixed(1)} de ${LENGTH.toFixed(1)} m)`);
await wait(3400);
const below = await t.evaluate(() => {
 const w = window.__world, p = w.player.position;
 return { x: p.x, z: p.z, seated: w.player.seated, frozen: w.player.frozen, woody: Math.hypot(w.woody.position.x - p.x, w.woody.position.z - p.z), phase: w.sled.ride.phase, unlocked: JSON.parse(localStorage.getItem("planeta-logros") ?? "{}").unlocked ?? {} };
});
const end = trackAt(LENGTH);
check(!below.seated && !below.frozen && Math.hypot(below.x - end.x, below.z - end.z) < 2.5, "abajo se baja solo y queda libre para andar");
check(below.woody < 4, `Woody le alcanza abajo (a ${below.woody.toFixed(1)} m)`);
check(below.phase === "parked", "y el trineo vuelve a su sitio arriba");
check(!!below.unlocked["cuesta-abajo"], "consigue «Cuesta abajo»");
check((await t.text(".quick__trophy span")) === counter && counter.endsWith(`/${ACHIEVEMENTS.length}`), `el logro de temporada no cuenta en el total (${counter})`);
await t.shot("trineo-llegada");

await t.page.click(".quick__trophy");
await wait(600);
const season = await t.evaluate(() => {
 const section = document.querySelector('section[aria-label="Navidad"]');
 const entry = section?.querySelector(".achievement");
 section?.scrollIntoView({ block: "center" });
 return { title: section?.querySelector("h2")?.textContent, name: entry?.querySelector(".achievement__name")?.textContent, done: entry?.classList.contains("achievement--unlocked") };
});
check(season.title === "Navidad" && season.name === "Cuesta abajo" && season.done, "el panel de logros tiene la sección «Navidad» con «Cuesta abajo» conseguido");
await wait(300);
await t.shot("logros-navidad");
await t.page.keyboard.press("Escape");
await wait(400);

await t.put(PAD.x, PAD.z + 5.6, { withWoody: false, settle: 1200 });
await t.page.keyboard.press("KeyE");
const flight = [];
for (let i = 0; i < 34; i++) {
 await wait(280);
 const now = await santaState(t);
 const [sx, sy] = await t.screen(...now.at);
 flight.push({ ...now, sx, sy });
 if ([10, 14, 18].includes(i)) await t.shot(`papa-noel-${i}`);
}
const seen = flight.filter((one) => one.visible);
const across = seen.filter((one) => one.sx > 0 && one.sx < 1440);
check(seen.length > 8 && across.length > 4, `Papá Noel cruza la pantalla al despegar (${across.length} muestras a la vista)`);
check(seen.every((one, i) => i === 0 || one.sx > seen[i - 1].sx), "de izquierda a derecha, sin volver atrás");
check(seen.some((one) => one.sparks > 10), "dejando una estela de chispas");
check(flight.filter((one) => one.phase === "orbit").every((one) => !one.visible), "y se ha ido antes de que salgan los planetas");
const again = await t.evaluate(async () => {
 const { emit } = await import("/src/experience/state.js");
 emit("ship", { phase: "launch" });
 await new Promise((resolve) => setTimeout(resolve, 3000));
 return window.__world.santa.flight.active || window.__world.scene.getObjectByName("Papá Noel").visible;
});
check(!again, "solo pasa una vez por visita");
for (const name of ["viento", "campanas", "deslizamiento", "pasos-nieve"]) check(requests.some((url) => url.includes(`/audio/navidad/${name}.mp3`)), `suena ${name}.mp3`);
await t.done();

const plain = [];
t = await open({ query: "?temporada=ninguna", prepare: watch(plain) });
await t.enter();
await t.put(parked.x + 1.3, parked.z, { settle: 1500 });
const off = await t.evaluate(async () => {
 const { uSnow } = await import("/src/experience/environment/snowCover.js");
 const w = window.__world;
 return { snow: !!w.scene.getObjectByName("nieve que cae"), tree: !!w.scene.getObjectByName("árbol de Navidad"), sled: !!w.sled, cover: uSnow.value, ground: w.world().surface(0, 10) };
});
check(!off.snow && !off.tree && !off.sled && off.cover === 0 && off.ground !== "snow", "con ?temporada=ninguna el mundo queda como siempre: sin nieve, árbol ni trineo");
check(!plain.some((url) => FESTIVE.test(url)), `y no se descarga nada de Navidad (${plain.filter((url) => FESTIVE.test(url)).length} peticiones)`);
await t.page.click(".quick__trophy");
await wait(600);
check(!(await t.evaluate(() => !!document.querySelector('section[aria-label="Navidad"]'))), "ni sale la sección «Navidad» en los logros");
await t.page.keyboard.press("Escape");
await t.shot("sin-navidad");
await t.done();

t = await open({ query: "?temporada=navidad", mobile: true });
await enterTouch(t);
await t.put(parked.x + 1.3, parked.z, { settle: 1500 });
const label = () => t.evaluate(() => document.querySelector(".touch__action")?.textContent.trim() ?? null);
check((await label()) === "Bajar en trineo", `en móvil el botón dice «${await label()}»`);
await t.shot("movil-trineo-inicio");
await t.page.tap(".touch__action");
const stick = await t.evaluate(() => {
 const box = document.querySelector(".touch__stick").getBoundingClientRect();
 return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
});
const touchRide = await rideDown(t, {
 steer: async () => {
  await t.page.touchscreen.touchStart(stick.x, stick.y);
  for (let i = 1; i <= 6; i++) {
   await t.page.touchscreen.touchMove(stick.x + i * 9, stick.y);
   await wait(50);
  }
  await wait(500);
  await t.page.touchscreen.touchEnd();
 },
 shots: "movil-trineo-bajada",
});
check(touchRide.filter((one) => one.phase === "riding").some((one) => one.offset > 0.3), "el joystick gira el trineo");
check(touchRide.at(-1).phase === "arrived", "y llega abajo");
check(touchRide.filter((one) => one.phase === "riding").every((one) => one.button === null), "mientras baja el botón de acción no sale");
await wait(2600);
await t.shot("movil-trineo-llegada");
await t.put(PAD.x, PAD.z + 5.6, { withWoody: false, settle: 1200 });
await t.page.tap(".touch__action");
let crossed = 0;
for (let i = 0; i < 24; i++) {
 await wait(280);
 const now = await santaState(t);
 if (now.visible) crossed += 1;
 if (i === 12) await t.shot("movil-papa-noel");
}
check(crossed > 8, "en móvil Papá Noel también cruza al despegar");
await t.done();

// Los créditos finales: con los tres mundos completados, al sentarse en el autocine se proyectan una vez con el piano y dan «Fin»
// node tests/e2e/creditos.mjs [carpeta/] [movil]
import { check, open, wait } from "./common.mjs";
import { CARS } from "../../src/worlds/cosmic/layout.js";

const folder = process.argv.slice(2).find((one) => one.endsWith("/"));
const mobile = process.argv.includes("movil");
const DONE = ["explorador", "relojero", "energia-cosmica"];
const prepare = (page) =>
 page.evaluateOnNewDocument((done) => {
  if (sessionStorage.getItem("e2e-conservar")) return;
  const unlocked = Object.fromEntries(done.map((id) => [id, Date.now()]));
  localStorage.setItem("planeta-logros", JSON.stringify({ version: 1, unlocked, counts: {}, sets: {} }));
 }, DONE);

const t = await open({ mobile, query: "?world=cosmic", prepare });
if (mobile) await t.page.tap(".overlay__enter").catch(() => {});
await t.enter().catch(() => {});
const use = async () => {
 if (!mobile) return t.page.keyboard.press("KeyE");
 const at = await t.center(".touch__action");
 if (at) await t.page.touchscreen.tap(...at);
};
const state = () => t.evaluate(() => ({ ...window.__world.cinema, seen: null, leave: null, piano: window.__world.audio.extraLoops().piano?.set ?? 0 }));
const unlocked = (id) => t.evaluate((id) => Boolean(JSON.parse(localStorage.getItem("planeta-logros") ?? "{}").unlocked?.[id]), id);
const sit = async () => {
 await use();
 await t.page.waitForFunction(() => window.__world.cinema.car !== null, { timeout: 5000 });
};
const stand = async () => {
 if (mobile) await t.page.tap(".cinema__button--leave");
 else await use();
 await t.page.waitForFunction(() => window.__world.cinema.car === null && !window.__world.player.seated, { timeout: 8000 });
 await wait(800);
};

const car = CARS[1];
await t.put(car.use.x, car.use.z, { settle: 1200 });
await sit();
await wait(2500);
let now = await state();
check(now.credits !== null && now.credits > 1.5, `al sentarse con los tres mundos completados empiezan los créditos (${now.credits?.toFixed(1)} s)`);
check(now.piano > 0.2, `suena el piano del autocine (${now.piano.toFixed(2)})`);
check(now.time === 0, "los cortos esperan mientras salen los créditos");
const material = () => t.evaluate(() => window.__world.scene.getObjectByName("pantalla del autocine").material.uuid);
const credits = await material();

for (const second of [4, 10, 16, 24, 32, 42]) {
 await t.evaluate((second) => (window.__world.cinema.credits = second), second);
 await wait(600);
 if (folder) await t.page.screenshot({ path: `${folder}creditos-${second}${mobile ? "-movil" : ""}.jpg`, type: "jpeg", quality: 88 });
}
now = await state();
check(now.credits > 42 && now.credits < 45, `a los 42 s siguen en pantalla: duran 45 s (${now.credits.toFixed(1)} s)`);
check(!(await unlocked("fin")), "«Fin» no se da antes de acabar");

await t.evaluate(() => (window.__world.cinema.credits = 44.6));
await wait(1500);
now = await state();
check(now.credits === null, "al acabar, la pantalla vuelve a los cortos");
check(now.time > 0.3 && now.whole, `el corto empieza desde el principio (${now.time.toFixed(1)} s)`);
check(await unlocked("fin"), "consigue el logro «Fin»");
check((await material()) !== credits, "la pantalla deja de usar el material de los créditos");

await stand();
await sit();
await wait(1200);
now = await state();
check(now.credits === null, "la siguiente vez que se sienta ya solo hay cortos");
await stand();

// Con «Fin» conseguido, el panel de logros los vuelve a pedir: en el mundo 3, sentado en el coche más cercano
const replay = async (page) => {
 await page.click(".quick__trophy");
 await page.waitForSelector(".achievements__credits button", { timeout: 4000 });
 await page.click(".achievements__credits button");
};
await t.put(car.use.x + 3, car.use.z + 2, { settle: 900 });
await replay(t.page);
await wait(1500);
now = await state();
check(now.car !== null && now.credits !== null, `«Ver créditos» lo sienta en un coche y vuelven a proyectarse (${now.credits?.toFixed(1)} s)`);
await stand();
await t.done();

// En otro mundo salen encima de la escena, con el mismo piano, y se cierran con Esc
const other = await open({ mobile, prepare: (page) => page.evaluateOnNewDocument(() => {
 if (sessionStorage.getItem("e2e-conservar")) return;
 const unlocked = Object.fromEntries(["explorador", "relojero", "energia-cosmica", "fin"].map((id) => [id, Date.now()]));
 localStorage.setItem("planeta-logros", JSON.stringify({ version: 1, unlocked, counts: {}, sets: {} }));
}) });
if (mobile) await other.page.tap(".overlay__enter").catch(() => {});
await other.enter().catch(() => {});
await wait(1500);
await replay(other.page);
await other.page.waitForSelector(".credits", { timeout: 3000 });
const text = await other.text(".credits");
check(["David Llona", "Woody", "como él mismo", "el alien", "Fin"].every((one) => text.includes(one)), "en The Living World salen encima de la escena");
check(!/Inspiración|folio-2025|Envato|Modelos|Letras/.test(text), "solo nombran a David, a Woody y al alien");
await wait(9000);
const reel = await other.evaluate(() => ({
 moved: new DOMMatrix(getComputedStyle(document.querySelector(".credits__roll")).transform).m42,
 piano: window.__world.audio.extraLoops()["piano-creditos"]?.set ?? 0,
 open: window.__world.ui.open,
}));
check(reel.moved < -100, `el rollo sube (${reel.moved.toFixed(0)} px)`);
check(reel.piano > 0.2, `suena el piano del autocine (${reel.piano.toFixed(2)})`);
check(reel.open > 0, "mientras tanto el astronauta no se mueve");
if (folder) await other.page.screenshot({ path: `${folder}creditos-encima${mobile ? "-movil" : ""}.jpg`, type: "jpeg", quality: 88 });
if (mobile) await other.page.tap(".credits__close");
else await other.page.keyboard.press("Escape");
await wait(600);
check(!(await other.page.$(".credits")) && (await other.evaluate(() => window.__world.ui.open)) === 0, `${mobile ? "«Cerrar»" : "Esc"} los cierra y devuelve el control`);
check(Boolean(await other.page.$(".quick__trophy")), "sin abrir la pausa");
await other.done();
process.exit();

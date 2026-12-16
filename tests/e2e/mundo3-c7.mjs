import { open, check, wait } from "./common.mjs";
import { GEYSERS, VISITOR } from "../../src/worlds/cosmic/layout.js";
import { VISITOR as TEXT } from "../../src/content/cosmic.js";

const VIEWS = {
 ancho: { viewport: { width: 1440, height: 900 } },
 movil: { mobile: true, viewport: { width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true } },
};
const name = process.argv[2] ?? "ancho";
const view = VIEWS[name];
const t = await open({ ...view, query: "?world=cosmic" });
if (view.mobile) await t.page.tap(".overlay__enter").catch(() => {});
await t.enter().catch(() => {});
const shot = (what) => t.shot(`mundo3-${name}-${what}`);
const use = async () => {
 if (!view.mobile) return t.page.keyboard.press("KeyE");
 await t.page.waitForSelector(".touch__action", { timeout: 4000 }).catch(() => {});
 const at = await t.center(".touch__action");
 if (at) await t.page.touchscreen.tap(...at);
};
const unlocked = (id) => t.evaluate((id) => Boolean(JSON.parse(localStorage.getItem("planeta-logros") ?? "{}").unlocked?.[id]), id);

// El piano de los cortos también vive en /musica/, pero no es música de fondo
const PIANO = "piano-cine-mudo.mp3";
await t.page.waitForFunction(() => performance.getEntriesByType("resource").some((entry) => /\/musica\//.test(entry.name)), { timeout: 20000 }).catch(() => {});
const music = await t.evaluate((piano) => ({ track: window.__world.cosmicSounds.track, files: performance.getEntriesByType("resource").map((entry) => entry.name).filter((name) => /\/musica\//.test(name)).map((name) => name.split("/").pop()).filter((name) => name !== piano) }), PIANO);
const COSMIC_MUSIC = ["conduccion-nocturna.mp3", "noche-galactica.mp3"];
check(music.files.join() === COSMIC_MUSIC[music.track - 1], `de fondo suena su pista synthwave, solo esa (${music.files.join(", ")})`);

const alien = await t.evaluate(() => {
 let meshes = 0;
 window.__world.scene.getObjectByName("alien")?.traverse((node) => node.isMesh && (meshes += 1));
 return meshes;
});
check(alien === 15, `el alien está en la plaza con sus piezas y el brazo suelto para saludar (${alien})`);

await t.put(VISITOR.x, VISITOR.z, { withWoody: false, settle: 600 });
const pushed = await t.pos();
check(Math.hypot(pushed.x - VISITOR.x, pushed.z - VISITOR.z) > VISITOR.solid, `el alien no se atraviesa (${Math.hypot(pushed.x - VISITOR.x, pushed.z - VISITOR.z).toFixed(2)} m)`);

await t.put(VISITOR.x + 2.3, VISITOR.z + 0.3, { settle: 1400 });
check((await t.hint()) === TEXT.hint, `junto a él: «${await t.hint()}»`);
await use();
await wait(400);
check((await t.speech()) === TEXT.welcome[0], `vuelve a explicar: «${await t.speech()}»`);
check(!(await t.evaluate(() => window.__world.player.frozen)), "ya no te levanta por los aires");

const vent = GEYSERS[0];
await t.put(vent.x, vent.z + 2, { settle: 900 });
const before = (await t.pos()).y;
await t.put(vent.x, vent.z, { settle: 0 });
let high = before;
for (let i = 0; i < 8; i++) {
 await wait(200);
 high = Math.max(high, (await t.pos()).y);
}
check(high - before > 6, `pisar un géiser lanza por los aires (${(high - before).toFixed(1)} m)`);
check(GEYSERS.length === 3 && (await t.evaluate(() => window.__world.geysers.length)) === 3, "hay tres géiseres repartidos por el llano");
await t.page.waitForFunction(() => window.__world.player.grounded, { timeout: 8000 }).catch(() => {});
await shot("geiser");
await t.done();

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

await t.page.waitForFunction(() => performance.getEntriesByType("resource").some((entry) => /\/musica\//.test(entry.name)), { timeout: 20000 }).catch(() => {});
const music = await t.evaluate(() => ({ track: window.__world.cosmicSounds.track, files: performance.getEntriesByType("resource").map((entry) => entry.name).filter((name) => /\/musica\//.test(name)).map((name) => name.split("/").pop()) }));
const COSMIC_MUSIC = ["conduccion-nocturna.mp3", "noche-galactica.mp3"];
check(music.files.join() === COSMIC_MUSIC[music.track - 1], `de fondo suena su pista synthwave, solo esa (${music.files.join(", ")})`);

const alien = await t.evaluate(() => {
 let meshes = 0;
 window.__world.scene.getObjectByName("alien")?.traverse((node) => node.isMesh && node.name !== "rayo del alien" && (meshes += 1));
 return meshes;
});
check(alien === 14, `el alien está en el llano con sus 14 piezas (${alien})`);

await t.put(VISITOR.x, VISITOR.z, { withWoody: false, settle: 600 });
const pushed = await t.pos();
check(Math.hypot(pushed.x - VISITOR.x, pushed.z - VISITOR.z) > VISITOR.solid, `el alien no se atraviesa (${Math.hypot(pushed.x - VISITOR.x, pushed.z - VISITOR.z).toFixed(2)} m)`);

await t.put(VISITOR.x + 2.3, VISITOR.z + 0.3, { settle: 1400 });
check((await t.hint()) === TEXT.hint, `junto a él: «${await t.hint()}»`);
const ground = (await t.pos()).y;
await use();
await wait(400);
check((await t.toasts()).includes(TEXT.greetings[0]), `saluda: «${TEXT.greetings[0]}»`);
let top = ground, beam = false;
for (let i = 0; i < 14; i++) {
 await wait(250);
 const now = await t.evaluate(() => ({ y: window.__world.player.position.y, beam: window.__world.scene.getObjectByName("rayo del alien").visible }));
 top = Math.max(top, now.y);
 beam ||= now.beam;
 if (i === 9) await shot("abduccion");
}
check(top - ground > 3 && beam, `con un rayo le levanta por los aires (${(top - ground).toFixed(1)} m)`);
await t.page.waitForFunction(() => window.__world.visitor.phase === "idle", { timeout: 8000 }).catch(() => {});
const landed = await t.evaluate(() => ({ grounded: window.__world.player.grounded, frozen: window.__world.player.frozen }));
check(landed.grounded && !landed.frozen, "y le deja bajar despacito, con el control de vuelta");
await wait(300);
check((await t.toasts()).includes(TEXT.landed) && (await unlocked("encuentro-cercano")), `al aterrizar: «${TEXT.landed}» y el logro «Encuentro cercano»`);
await t.page.waitForFunction((hint) => window.__world.ui3d.hint?.text === hint, { timeout: 4000 }, TEXT.hint).catch(() => {});
await use();
await wait(400);
check((await t.toasts()).includes(TEXT.greetings[1]), `la segunda vez dice otra cosa: «${TEXT.greetings[1]}»`);
await t.page.waitForFunction(() => window.__world.visitor.phase === "idle", { timeout: 9000 }).catch(() => {});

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

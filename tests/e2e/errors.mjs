import { open, check, wait, out } from "./common.mjs";

const only = process.argv[2];
const modes = [
 { headful: false, tag: "sin-ventana" },
 { headful: true, tag: "con-ventana" },
].filter((mode) => mode.tag === (only ?? "sin-ventana"));

const drawn = (t) =>
 t.evaluate(
  () =>
   new Promise((resolve) =>
    requestAnimationFrame(() => {
     const source = document.querySelector("canvas");
     const canvas = document.createElement("canvas");
     canvas.width = 64;
     canvas.height = 40;
     const ctx = canvas.getContext("2d", { willReadFrequently: true });
     ctx.drawImage(source, 0, 0, 64, 40);
     const { data } = ctx.getImageData(0, 0, 64, 40);
     const gray = [];
     for (let i = 0; i < data.length; i += 4) gray.push(Math.round((data[i] * 2 + data[i + 1] * 5 + data[i + 2]) / 8));
     resolve({ tones: new Set(gray).size, contrast: Math.max(...gray) - Math.min(...gray) });
    }),
   ),
 );
const seen = ({ tones, contrast }) => tones >= 24 && contrast >= 40;
const say = ({ tones, contrast }) => `${tones} tonos, contraste ${contrast} sobre 255`;

for (const { headful, tag } of modes) {
 console.log(`── Chrome ${tag.replace("-", " ")}`);
 const t = await open({ headful });
 const { page } = t;
 const info = await t.evaluate(async () => {
  const adapter = await navigator.gpu?.requestAdapter();
  return { backend: window.__world.backend, gpu: adapter ? `${adapter.info?.vendor ?? "?"} ${adapter.info?.architecture ?? ""}`.trim() : "sin WebGPU" };
 });
 console.log(`     backend ${info.backend} · GPU ${info.gpu}`);

 const loaded = await t.evaluate(() => window.__world.skipped?.length ?? 0);
 check(t.pageErrors.length === 0, `la carga termina sin excepciones (${t.pageErrors.length})`);
 const welcome = await drawn(t);
 check(seen(welcome), `la bienvenida se dibuja (${say(welcome)})`);
 await t.shot(`errores-bienvenida-${tag}`);

 const before = await t.evaluate(() => window.__world.shooting.count);
 const star = await page.waitForFunction((count) => window.__world.shooting.count > count && window.__world.shooting.active > 0, { timeout: 15000, polling: "raf" }, before).then(() => true, () => false);
 await wait(250);
 const withStar = await drawn(t);
 check(star && seen(withStar) && t.pageErrors.length === 0, `pasa una estrella fugaz y la escena se sigue dibujando (${say(withStar)})`);
 await t.shot(`errores-estrella-${tag}`);

 await t.enter();
 await t.hold("KeyW", 900);
 const world = await drawn(t);
 check(seen(world), `tras aterrizar, el mundo se dibuja (${say(world)})`);
 const a = await t.pos();
 await t.hold("KeyD", 900);
 const b = await t.pos();
 check(Math.hypot(b.x - a.x, b.z - a.z) > 0.5 && seen(await drawn(t)), `y sigue dibujándose al andar (${Math.hypot(b.x - a.x, b.z - a.z).toFixed(1)} m)`);
 await t.shot(`errores-mundo-${tag}`);
 await wait(1500);
 const late = await t.evaluate((from) => {
  const w = window.__world;
  const frame = w.renderer.info.frame;
  const name = (object) => { const path = []; for (let o = object; o && path.length < 3; o = o.parent) path.push(o.name || o.type); return path.join(" < "); };
  const after = (w.skipped ?? []).slice(from);
  return { during: from, after: after.map((one) => `${name(one.object)} (${one.material.type}${one.target ? `, ${one.target}` : ""}), fotograma ${one.frame}`), still: after.filter((one) => frame - one.frame < 30).length, sync: w.syncPipelines ?? [] };
 }, loaded);
 console.log(`     dibujados aplazados durante la carga (lienzo oculto): ${late.during}`);
 check(late.still === 0, `tras entrar, nada se queda sin dibujar (aplazados después de la carga: ${late.after.length}; en el último medio segundo: ${late.still})`);
 for (const one of [...new Set(late.after)].slice(0, 20)) console.log(`       · ${one}`);
 check(late.sync.length === 0, `ningún pipeline creado en síncrono (${late.sync.length}${late.sync.length ? `: ${[...new Set(late.sync)].join(", ")}` : ""})`);
 await t.done();
}
console.log(`     capturas en ${out}errores-*.jpg`);

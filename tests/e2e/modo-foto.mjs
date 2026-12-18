// Modo foto: P o el menú de Woody, sin interfaz, cámara libre, foto a 1920×1080 con marco y logro. node tests/e2e/modo-foto.mjs [carpeta/] [movil]
import fs from "node:fs";
import { check, open, wait } from "./common.mjs";

const folder = process.argv.slice(2).find((one) => one.includes("/"));
const mobile = process.argv.includes("movil");
const tag = mobile ? "-movil" : "";
const t = await open({ mobile });
if (mobile) {
 await t.page.tap(".overlay__enter");
 await t.page.waitForFunction(() => window.__world.rig.intro === 0, { timeout: 15000 });
 await wait(900);
} else await t.enter();
await t.page.waitForSelector(".woody-menu__button", { timeout: 20000 });

const hud = () => t.evaluate(() => [".woody-menu", ".quick", ".sound-toggle", ".theme-toggle", ".touch"].filter((selector) => document.querySelector(selector)).length);
const orbit = () =>
 t.evaluate(() => {
  const { camera, player } = window.__world;
  const p = player.position;
  return { far: Math.hypot(camera.position.x - p.x, camera.position.y - p.y - 1, camera.position.z - p.z), x: camera.position.x, z: camera.position.z };
 });

const before = await hud();
if (mobile) {
 await t.page.tap(".woody-menu__button");
 await t.page.waitForSelector(".woody-menu__list");
 const entry = await t.page.$$eval(".woody-menu__list button", (buttons) => buttons.findIndex((one) => one.textContent.startsWith("Modo foto")));
 check(entry >= 0, "el menú de Woody tiene «Modo foto»");
 await (await t.page.$$(".woody-menu__list button"))[entry].tap();
} else await t.page.keyboard.press("KeyP");
await t.page.waitForSelector(".photo", { timeout: 5000 });
await wait(600);
check(before > 0 && (await hud()) === 0, `al entrar desaparece la interfaz (${before} piezas antes, ninguna ahora)`);

const start = await orbit();
const box = { x: mobile ? 420 : 720, y: mobile ? 180 : 420 };
if (mobile) {
 const session = await t.page.target().createCDPSession();
 await session.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x: box.x, y: box.y }] });
 for (let i = 1; i <= 10; i++) await session.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x: box.x + i * 22, y: box.y }] });
 await session.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
} else {
 await t.page.mouse.move(box.x, box.y);
 await t.page.mouse.down();
 await t.page.mouse.move(box.x + 260, box.y + 40, { steps: 12 });
 await t.page.mouse.up();
}
await wait(900);
const turned = await orbit();
check(Math.hypot(turned.x - start.x, turned.z - start.z) > 2, `arrastrar gira la cámara alrededor del astronauta (se mueve ${Math.hypot(turned.x - start.x, turned.z - start.z).toFixed(1)} m)`);
if (!mobile) {
 await t.page.mouse.wheel({ deltaY: -400 });
 await wait(900);
 const closer = await orbit();
 check(closer.far < turned.far - 1, `la rueda acerca (de ${turned.far.toFixed(1)} a ${closer.far.toFixed(1)} m)`);
 await t.page.keyboard.press("KeyE");
 await wait(300);
 check((await t.text(".photo")) !== null, "en el modo foto E no hace nada y el modo sigue abierto");
}

if (mobile) await t.page.tap(".photo__button--main");
else await t.page.click(".photo__button--main");
await t.page.waitForSelector(".photo__preview img", { timeout: 8000 });
await wait(400);
const shot = await t.evaluate(async () => {
 const img = document.querySelector(".photo__preview img");
 await img.decode();
 const blob = await (await fetch(img.src)).blob();
 const bytes = new Uint8Array(await blob.arrayBuffer());
 let text = "";
 for (let i = 0; i < bytes.length; i += 0x8000) text += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
 const probe = document.createElement("canvas");
 probe.width = img.naturalWidth;
 probe.height = img.naturalHeight;
 const context = probe.getContext("2d");
 context.drawImage(img, 0, 0);
 const centre = context.getImageData(probe.width / 2 - 40, probe.height / 2 - 40, 80, 80).data;
 let lit = 0;
 for (let i = 0; i < centre.length; i += 4) lit += centre[i] + centre[i + 1] + centre[i + 2];
 return { width: img.naturalWidth, height: img.naturalHeight, type: blob.type, size: blob.size, base64: btoa(text), lit: lit / (centre.length / 4) / 3 };
});
check(shot.width === 1920 && shot.height === 1080, `la foto sale a ${shot.width}×${shot.height}`);
check(shot.type === "image/jpeg" && shot.lit > 12, `es un JPEG con el mundo dentro (${Math.round(shot.size / 1024)} KB, brillo medio ${shot.lit.toFixed(0)})`);
check((await t.evaluate(() => JSON.parse(localStorage.getItem("planeta-logros"))?.unlocked?.fotografo)) !== undefined, "consigue «Fotógrafo»");
const labels = await t.page.$$eval(".photo__preview button", (buttons) => buttons.map((one) => one.textContent));
check(["Descargar", "Compartir", "Otra foto"].every((label) => labels.includes(label)), `se puede descargar, compartir o hacer otra (${labels.join(", ")})`);
if (folder) {
 fs.writeFileSync(`${folder}foto${tag}.jpg`, Buffer.from(shot.base64, "base64"));
 await t.page.screenshot({ path: `${folder}modo-foto${tag}.jpg`, type: "jpeg", quality: 80 });
}

if (!mobile) {
 await t.page.keyboard.press("Escape");
 await wait(300);
 check((await t.evaluate(() => !!document.querySelector(".photo__bar") && !document.querySelector(".photo__preview"))) === true, "Esc cierra la vista previa y deja seguir haciendo fotos");
 await t.page.keyboard.press("Escape");
 await wait(500);
 check((await t.evaluate(() => !document.querySelector(".photo") && !document.querySelector(".overlay:not(.overlay--hidden)"))) === true, "otro Esc sale del modo foto sin abrir la pausa");
} else {
 await t.page.tap(".photo__preview button:last-child");
 await wait(300);
 await t.page.tap(".photo__bar .photo__button:not(.photo__button--main)");
 await wait(500);
}
check((await hud()) === before, "al salir vuelve la interfaz");
check((await t.evaluate(() => window.__world.ui.open)) === 0, "y nada se queda bloqueado");
await t.done();

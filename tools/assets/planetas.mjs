// Fotos de cada mundo visto desde su órbita, recortadas en círculo, para los planetas del cielo de la órbita.
// Con el servidor de desarrollo en marcha (npx vite --port 5199): node tools/assets/planetas.mjs
import { writeFile, mkdir } from "node:fs/promises";
import { open, wait } from "../../tests/e2e/common.mjs";

const OUT = new URL("../../public/images/planetas/", import.meta.url);
const SIZE = 512;
// Se fotografía con mucho margen y luego se mide el borde de verdad en la imagen: la torre y los árboles sobresalen del radio del mundo
const MARGIN = 1.7;
const KEEP = 1.06;
const SHOTS = [
 { file: "living", query: "?hora=12:00" },
 { file: "living-nieve", query: "?hora=12:00&temporada=navidad" },
 { file: "twisted", query: "?world=twisted" },
 { file: "cosmic", query: "?world=cosmic" },
];

async function toOrbit(t) {
 await t.enter();
 const pad = await t.evaluate(() => window.__world.world().ship);
 await t.put(pad.x, pad.z + 5.6, { withWoody: false, settle: 1200 });
 await t.page.keyboard.press("KeyE");
 await t.page.waitForFunction(() => window.__world.ship.flight.phase === "orbit", { timeout: 40000, polling: 200 });
 await wait(3500);
}

// Fuera la nave, los rótulos, la luna, los otros planetas, las estrellas y el HTML: solo queda el planeta
const strip = () => {
 const w = window.__world;
 w.ship.body.traverse((one) => one.layers.set(5));
 w.scene.traverse((one) => (one.renderOrder === 1000 || one.name === "estrellas de la órbita") && one.layers.set(5));
 w.space.sky.visible = false;
 const canvas = document.querySelector("canvas");
 for (const element of document.querySelectorAll("body *")) if (!element.contains(canvas)) element.style.visibility = "hidden";
};

async function frame(t) {
 const radius = await t.evaluate(() => window.__world.space.radius);
 const [x, y] = await t.screen(0, -radius, 0);
 const [rx, ry] = await t.screen(radius, -radius, 0);
 const half = Math.round(Math.hypot(rx - x, ry - y) * MARGIN);
 return { x: Math.round(x) - half, y: Math.round(y) - half, width: half * 2, height: half * 2 };
}

// Desde el centro hacia fuera, en 360 direcciones, hasta el último píxel que no es el negro del espacio; la mediana es el borde del planeta
function edgeOf(ctx, size) {
 const { data } = ctx.getImageData(0, 0, size, size);
 const lit = (px, py) => {
  const i = (py * size + px) * 4;
  return data[i] + data[i + 1] + data[i + 2] > 36;
 };
 const reach = [];
 for (let a = 0; a < 360; a++) {
  const dx = Math.cos((a * Math.PI) / 180), dy = Math.sin((a * Math.PI) / 180);
  let last = 0;
  for (let r = 0; r < size / 2; r++) if (lit(Math.round(size / 2 + dx * r), Math.round(size / 2 + dy * r))) last = r;
  reach.push(last);
 }
 return reach.sort((a, b) => a - b)[180];
}

const cut = (png, size, keep, edgeSource) =>
 new Promise((resolve) => {
  const image = new Image();
  image.onload = () => {
   const probe = Object.assign(document.createElement("canvas"), { width: image.width, height: image.height });
   probe.getContext("2d").drawImage(image, 0, 0);
   const edge = new Function(`return ${edgeSource}`)()(probe.getContext("2d"), image.width);
   const half = edge * keep;
   const canvas = Object.assign(document.createElement("canvas"), { width: size, height: size });
   const ctx = canvas.getContext("2d");
   ctx.drawImage(image, image.width / 2 - half, image.height / 2 - half, half * 2, half * 2, 0, 0, size, size);
   const fade = ctx.createRadialGradient(size / 2, size / 2, (size / 2) * (0.96 / keep), size / 2, size / 2, size / 2);
   fade.addColorStop(0, "rgba(0,0,0,1)");
   fade.addColorStop(1, "rgba(0,0,0,0)");
   ctx.globalCompositeOperation = "destination-in";
   ctx.fillStyle = fade;
   ctx.fillRect(0, 0, size, size);
   resolve(canvas.toDataURL("image/webp", 0.86));
  };
  image.src = `data:image/png;base64,${png}`;
 });

await mkdir(OUT, { recursive: true });
for (const shot of SHOTS) {
 const t = await open({ query: shot.query, viewport: { width: 1600, height: 1000 } });
 await toOrbit(t);
 await t.evaluate(strip);
 await wait(500);
 const clip = await frame(t);
 const png = await t.page.screenshot({ clip, encoding: "base64" });
 const webp = await t.evaluate(cut, png, SIZE, KEEP, edgeOf.toString());
 await writeFile(new URL(`${shot.file}.webp`, OUT), Buffer.from(webp.split(",")[1], "base64"));
 console.log(`${shot.file}.webp`);
 await t.browser.close();
}
process.exit(0);

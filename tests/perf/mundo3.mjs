// Fotogramas por segundo (sin límite) y llamadas de dibujo del mundo 3 en los mismos puntos, para comparar antes y después.
// node tests/perf/mundo3.mjs [movil]
import { open } from "../e2e/common.mjs";

const POINTS = [["llegada", 0, 6.5], ["plaza", 0, -9], ["izquierda", -13, -10], ["derecha", 13, -10], ["fondo", 0, -24], ["antena", 0, -33]];
const mobile = process.argv.includes("movil");
const r = await open({ mobile, uncapped: true, query: "?world=cosmic" });
await r.enter();
const rows = [];
for (const [name, x, z] of POINTS) {
 await r.put(x, z, { settle: 2400 });
 const fps = await r.fps(3);
 const { drawCalls, triangles } = await r.evaluate(async () => {
  await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
  return window.__world.renderer.info.render;
 });
 rows.push(`${name}: ${fps} fps, ${drawCalls} llamadas, ${Math.round(triangles / 1000)} k triángulos`);
}
console.log(`mundo 3 (${mobile ? "móvil 844 × 390 ×2" : "1440 × 900"}, sin límite)\n` + rows.join("\n"));
await r.browser.close();
process.exit(0);

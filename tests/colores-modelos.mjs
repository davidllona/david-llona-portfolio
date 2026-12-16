// Los modelos que convierte tools/assets/cosmic.py van sin texturas: todo su color está en los vértices.
// Si un modelo sale de un solo tono es que el conversor ha perdido los materiales por el camino.
import { readdir } from "node:fs/promises";
import { NodeIO } from "@gltf-transform/core";

const FOLDER = new URL("../public/models/cosmic/", import.meta.url);
const TEXTURED = new Set(["alien.glb"]);
const io = new NodeIO();
let failures = 0;
for (const file of (await readdir(FOLDER)).filter((one) => one.endsWith(".glb") && !TEXTURED.has(one)).sort()) {
 const document = await io.read(new URL(file, FOLDER).pathname);
 const tones = new Set();
 for (const mesh of document.getRoot().listMeshes()) {
  for (const primitive of mesh.listPrimitives()) {
   const colors = primitive.getAttribute("COLOR_0");
   const value = [];
   for (let i = 0; colors && i < colors.getCount(); i++) tones.add(colors.getElement(i, value).slice(0, 3).map((c) => c.toFixed(2)).join());
  }
 }
 const ok = tones.size > 1;
 if (!ok) failures += 1;
 console.log(`${ok ? "OK   " : "FALLO"} ${file}: ${tones.size} ${tones.size === 1 ? "tono" : "tonos"}`);
}
if (failures) process.exitCode = 1;

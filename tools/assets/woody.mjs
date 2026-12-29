// node tools/assets/woody.mjs tools/assets/fuentes/woody.glb tools/assets/fuentes/woody-clips.glb public/models/characters/woody.glb
// Woody va en una sola malla y un solo material: el color y el tratamiento de cada pieza de la paleta viajan en los vértices
import { stat } from "node:fs/promises";
import * as THREE from "three";
import { joinPrimitives, weld } from "@gltf-transform/functions";
import { WOODY_LAYERS, WOODY_LAYER_BONES, WOODY_PALETTE } from "../../src/characters/looks.js";
import { compress, io } from "./comprimir.mjs";

const FACE = /^(eyelid_|brow|jaw|tongue)/;
const STILL = 1e-4;
const linear = new THREE.Color();

function paint(document) {
 const rims = new Set(Object.values(WOODY_PALETTE).map((spec) => spec.rim).filter(Boolean));
 if (rims.size > 1) throw new Error("el material único admite un solo color de borde");
 const buffer = document.getRoot().listBuffers()[0];
 const material = document.createMaterial("Woody").setBaseColorFactor([1, 1, 1, 1]).setRoughnessFactor(1).setMetallicFactor(0);
 for (const mesh of document.getRoot().listMeshes()) {
  const primitives = mesh.listPrimitives();
  for (const primitive of primitives) {
   const name = primitive.getMaterial()?.getName();
   const spec = WOODY_PALETTE[name];
   if (!spec) throw new Error(`falta ${name} en WOODY_PALETTE`);
   linear.set(spec.color);
   const count = primitive.getAttribute("POSITION").getCount();
   const color = new Float32Array(count * 3), tone = new Float32Array(count * 3);
   for (let i = 0; i < count; i++) {
    color.set([linear.r, linear.g, linear.b], i * 3);
    tone.set([spec.neutral ?? 0, spec.glow ?? 0, spec.rim ? 1 : 0], i * 3);
   }
   primitive.getAttribute("NORMAL")?.dispose();
   primitive.setAttribute("COLOR_0", document.createAccessor().setType("VEC3").setArray(color).setBuffer(buffer));
   primitive.setAttribute("_TONE", document.createAccessor().setType("VEC3").setArray(tone).setBuffer(buffer));
   primitive.setMaterial(material);
  }
  const joined = joinPrimitives(primitives);
  primitives.forEach((primitive) => primitive.dispose());
  mesh.addPrimitive(joined);
 }
}

const channelOf = (animation, like) => animation.listChannels().find((one) => one.getTargetNode().getName() === like.getTargetNode().getName() && one.getTargetPath() === like.getTargetPath());

// Al reexportar, los clips antiguos salieron a 24 fps y desde el fotograma 1: el bucle no cierra y cada zancada pierde 42 ms.
// Se toman los de 30 fps de la exportación anterior; del modelo nuevo solo queda en ellos la cara
function restoreClips(document, source) {
 const buffer = document.getRoot().listBuffers()[0];
 const accessor = (like, array = like.getArray()) => document.createAccessor().setType(like.getType()).setArray(array.slice()).setBuffer(buffer);
 for (const original of source.getRoot().listAnimations()) {
  const animation = document.getRoot().listAnimations().find((one) => one.getName() === original.getName());
  const start = Math.min(...animation.listChannels().map((channel) => channel.getSampler().getInput().getScalar(0)));
  const inputs = new Map();
  for (const channel of animation.listChannels()) {
   const input = channel.getSampler().getInput();
   if (!inputs.has(input)) inputs.set(input, accessor(input, input.getArray().map((t) => t - start)));
   channel.getSampler().setInput(inputs.get(input));
  }
  for (const channel of original.listChannels()) {
   const sampler = channel.getSampler();
   channelOf(animation, channel).getSampler().setInput(accessor(sampler.getInput())).setOutput(accessor(sampler.getOutput())).setInterpolation(sampler.getInterpolation());
  }
 }
}

const restOf = (node, path) => ({ rotation: node.getRotation(), translation: node.getTranslation(), scale: node.getScale() })[path];

function stays(channel) {
 const output = channel.getSampler().getOutput();
 const rest = restOf(channel.getTargetNode(), channel.getTargetPath());
 const value = [];
 for (let i = 0; i < output.getCount(); i++) {
  output.getElement(i, value);
  if (!value.every((v, k) => Math.abs(v - rest[k]) < STILL)) return false;
 }
 return true;
}

// Las capas se quedan solo con sus huesos; el resto de clips suelta los de la cara cuando no los mueve, para no pisar a la capa
function trim(document) {
 for (const animation of document.getRoot().listAnimations()) {
  const layer = WOODY_LAYER_BONES[WOODY_LAYERS[animation.getName()]];
  for (const channel of animation.listChannels()) {
   const bone = channel.getTargetNode().getName();
   const drop = layer ? !layer.test(bone) : FACE.test(bone) && stays(channel);
   if (!drop) continue;
   channel.getSampler().dispose();
   channel.dispose();
  }
 }
}

const [from, clips, to] = process.argv.slice(2);
const before = (await stat(from)).size;
const document = await io.read(from);
restoreClips(document, await io.read(clips));
paint(document);
trim(document);
await document.transform(weld());
await compress(document, { quantizeColor: 12 });
await io.write(to, document);
const after = (await stat(to)).size;
console.log(`${from}: ${(before / 1024).toFixed(0)} KB → ${(after / 1024).toFixed(0)} KB`);

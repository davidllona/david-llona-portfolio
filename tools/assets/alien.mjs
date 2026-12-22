import path from "node:path";
import { fileURLToPath } from "node:url";
import { NodeIO } from "@gltf-transform/core";
import { EXTMeshoptCompression, KHRMeshQuantization } from "@gltf-transform/extensions";
import { dedup, meshopt, prune, quantize, simplify, weld } from "@gltf-transform/functions";
import { MeshoptDecoder, MeshoptEncoder, MeshoptSimplifier } from "meshoptimizer";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const SOURCE = path.join(root, "originales/alien/25 Alien.glb");
const TARGET = path.join(root, "public/models/cosmic/alien.glb");

await Promise.all([MeshoptDecoder.ready, MeshoptEncoder.ready, MeshoptSimplifier.ready]);
const io = new NodeIO().registerExtensions([EXTMeshoptCompression, KHRMeshQuantization]).registerDependencies({ "meshopt.decoder": MeshoptDecoder, "meshopt.encoder": MeshoptEncoder });

const document = await io.read(SOURCE);
await document.transform(weld(), simplify({ simplifier: MeshoptSimplifier, ratio: 0.2, error: 0.005 }), dedup(), prune(), quantize(), meshopt({ encoder: MeshoptEncoder, level: "medium" }));
await io.write(TARGET, document);

let triangles = 0;
for (const mesh of document.getRoot().listMeshes()) for (const primitive of mesh.listPrimitives()) triangles += primitive.getIndices().getCount() / 3;
console.log(`alien.glb: ${Math.round(triangles)} triángulos`);

import { useEffect } from "react";
import * as THREE from "three";
import { Discard, Fn, If, float, mix, normalView, positionGeometry, positionLocal, smoothstep, uniform, varying, vec3 } from "three/tsl";
import { MeshLambertNodeMaterial } from "three/webgpu";
import { createSheet, eyesOf } from "./sheet";

const FLOOR = -0.625;
const HOLE = { radius: 0.07, skull: new THREE.Vector3(0, 0.4, 0.52) };

function createCloth(eyes) {
 const material = new MeshLambertNodeMaterial({ side: THREE.DoubleSide });
 const rest = varying(positionGeometry);
 // Cada agujero sale recto desde el ojo hacia fuera, así que da igual lo separada que quede la tela
 const away = eyes
  .map((eye) => {
   const from = uniform(eye), out = uniform(eye.clone().sub(HOLE.skull).normalize());
   const reach = rest.sub(from), along = reach.dot(out);
   return along.greaterThan(-0.03).select(reach.sub(out.mul(along)).length(), float(1));
  })
  .reduce((a, b) => a.min(b));
 material.colorNode = Fn(() => {
  If(away.lessThan(HOLE.radius), () => {
   Discard();
  });
  return mix(vec3(0.16, 0.15, 0.2), vec3(0.86, 0.88, 0.95), smoothstep(HOLE.radius, HOLE.radius * 1.25, away));
 })();
 // Un hilo de luz fría en los bordes para que se recorte de noche
 material.emissiveNode = vec3(0.4, 0.48, 0.75).mul(normalView.z.abs().oneMinus().pow(2).mul(0.22).add(0.035));
 // Al sentarse o tumbarse, lo que le sobra a la tela se extiende por el suelo
 const under = float(FLOOR).sub(positionLocal.y).max(0);
 material.positionNode = vec3(positionLocal.x.mul(under.mul(0.6).add(1)), positionLocal.y.max(FLOOR), positionLocal.z.mul(under.mul(0.3).add(1)));
 return material;
}

// El disfraz de Halloween: una sábana hecha a la medida de su malla y movida por sus mismos huesos
export default function GhostSheet({ body }) {
 useEffect(() => {
  const meshes = [];
  body.traverse((node) => node.isSkinnedMesh && meshes.push(node));
  const eyes = meshes.find((node) => node.material.name === "Woody_Eye");
  const geometry = createSheet(meshes), material = createCloth(eyesOf(eyes));
  const sheet = new THREE.SkinnedMesh(geometry, material);
  sheet.name = "sábana de fantasma";
  sheet.castShadow = sheet.receiveShadow = true;
  sheet.frustumCulled = false;
  sheet.bind(meshes[0].skeleton, meshes[0].bindMatrix);
  meshes[0].parent.add(sheet);
  return () => {
   sheet.removeFromParent();
   geometry.dispose();
   material.dispose();
  };
 }, [body]);
 return null;
}

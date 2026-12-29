import { useEffect, useMemo } from "react";
import * as THREE from "three";
import { useGLTF } from "@react-three/drei";
import { attribute, color as tslColor, float, mix, normalView, output, saturation, smoothstep, uniform, vec3, vec4 } from "three/tsl";
import { MeshBasicNodeMaterial, MeshLambertNodeMaterial } from "three/webgpu";
import { uniforms } from "../experience/theme";
import { AnimationController } from "./AnimationController";

function createGlass(color) {
 const material = new MeshBasicNodeMaterial();
 const n = normalView.normalize();
 const rim = n.z.abs().oneMinus().pow(1.6);
 const sky = mix(uniforms.uSkyHorizon, uniforms.uSkyTop, n.y.mul(0.5).add(0.5)).mul(uniforms.uNight.mul(0.45).oneMinus()).add(vec3(0.05, 0.07, 0.16));
 const body = mix(tslColor(color), sky, n.y.mul(0.5).add(0.5).mul(0.42).add(rim.mul(0.5)).clamp(0, 0.9));
 const glint = smoothstep(0.9, 0.97, n.dot(vec3(-0.42, 0.52, 0.74).normalize()));
 const streak = smoothstep(0.8, 0.9, n.dot(vec3(0.5, -0.3, 0.81).normalize())).mul(0.16);
 material.colorNode = body.add(vec3(1, 0.98, 0.94).mul(glint.mul(0.85).add(streak)));
 return material;
}

export const moonlight = uniform(0);

// Las piezas de Woody van fundidas en una malla: color, gris, brillo y borde de cada una salen de sus vértices.
// La luz de cada mundo (cálida de día, rosa en el laboratorio) teñía de marrón el pelo negro: se le quita casi todo el color a lo que sale, y un borde frío muy flojo lo recorta del fondo de noche
export function createDressed(palette) {
 const { rim } = Object.values(palette).find((spec) => spec.rim);
 const material = new MeshLambertNodeMaterial({ vertexColors: true, flatShading: true });
 const tone = attribute("_tone", "vec3");
 const n = normalView.normalize(), side = n.z.abs().oneMinus();
 const edge = tslColor(rim).mul(side.pow(3).mul(0.12)).mul(tone.z);
 // El filo frío del farolillo es solo para lo que no es pelo: el pelo ya trae su borde
 const bare = tone.x.lessThan(0.01).select(float(1), float(0));
 const moon = vec3(0.3, 0.46, 0.95).mul(side.pow(2).mul(n.y.mul(0.5).add(0.75).clamp(0, 1))).mul(0.85).mul(moonlight).mul(bare);
 material.emissiveNode = attribute("color", "vec3").mul(tone.y).add(edge).add(moon);
 material.outputNode = vec4(saturation(output.rgb, tone.x.oneMinus()), output.a);
 return material;
}

export function useRiggedModel(url, { palette = {}, aliases, events, onEvent, sockets = [], clips = [], layers, layerBones }) {
 const { scene, animations } = useGLTF(url);

 const model = useMemo(() => {
  if (!scene.userData.materials) {
   const materials = new Map();
   const convert = (original) => {
    if (!materials.has(original.name)) {
     const spec = palette[original.name] ?? {};
     const material = spec.glass ? createGlass(spec.color) : new THREE.MeshLambertMaterial({
      color: spec.color ?? original.color,
      emissive: spec.emissive ?? "#000000",
      emissiveIntensity: spec.glow ?? 0,
      flatShading: true,
     });
     material.name = original.name;
     materials.set(original.name, material);
    }
    return materials.get(original.name);
   };
   scene.traverse((node) => {
    if (!node.isMesh) return;
    node.castShadow = true;
    node.frustumCulled = false;
    if (node.geometry.hasAttribute("_tone")) {
     if (!materials.has("dressed")) materials.set("dressed", Object.assign(createDressed(palette), { name: node.material.name }));
     node.material = materials.get("dressed");
    } else node.material = Array.isArray(node.material) ? node.material.map(convert) : convert(node.material);
   });
   scene.userData.materials = materials;
  }

  const found = Object.fromEntries(sockets.map((name) => [name, scene.getObjectByName(name)]));
  // Los que se calculan del esqueleto parten de su reposo: una sola vez, antes de que nada lo mueva
  const added = (scene.userData.clips ??= typeof clips === "function" ? clips(scene, animations) : clips);
  const controller = new AnimationController(scene, [...animations.filter((one) => !added.some((own) => own.name === one.name)), ...added], { aliases, events, onEvent, layers, layerBones });
  return { scene, controller, sockets: found };
  // eslint-disable-next-line react-hooks/exhaustive-deps
 }, [scene, animations]);

 useEffect(() => () => model.controller.dispose(), [model]);

 return model;
}

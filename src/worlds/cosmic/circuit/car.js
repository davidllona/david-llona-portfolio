import { useEffect, useMemo } from "react";
import * as THREE from "three";
import { useGLTF } from "@react-three/drei";
import { lambert } from "../../../experience/materials";
import { MODEL_URL } from "../useLabModel";

// El modelo mide 2,04 m: a esta escala queda en unos 3,6 m, un deportivo pequeño
export const CAR_SCALE = 1.75;
export const WHEELS = ["rueda-di", "rueda-dd", "rueda-ti", "rueda-td"];
useGLTF.preload(MODEL_URL("deportivo"));

const copyGeometry = (source) => {
 const made = new THREE.BufferGeometry();
 made.setAttribute("position", source.attributes.position);
 const from = source.attributes.color, colors = new Float32Array(from.count * 3);
 for (let i = 0; i < from.count; i++) colors.set([from.getX(i), from.getY(i), from.getZ(i)], i * 3);
 made.setAttribute("color", new THREE.BufferAttribute(colors, 3));
 if (source.index) made.setIndex(source.index);
 made.computeVertexNormals();
 return made;
};

// La carrocería y cada rueda por separado, con el pivote de la rueda en su eje para que gire y se oriente sola
export function useSportsCar() {
 const { scene } = useGLTF(MODEL_URL("deportivo"));
 const parts = useMemo(() => {
  const found = {};
  scene.traverse((node) => node.isMesh && (found[node.name] = node));
  return {
   body: copyGeometry(found.carroceria.geometry),
   wheels: WHEELS.map((name) => ({ name, geometry: copyGeometry(found[name].geometry), at: found[name].position.toArray().map((one) => one * CAR_SCALE) })),
  };
 }, [scene]);
 const material = useMemo(() => lambert(), []);
 useEffect(
  () => () => {
   [parts.body, ...parts.wheels.map((one) => one.geometry), material].forEach((one) => one.dispose());
  },
  [parts, material],
 );
 return { ...parts, material };
}

import { useEffect, useMemo } from "react";
import * as THREE from "three";
import { useGLTF } from "@react-three/drei";
import { float, mix, normalView, positionViewDirection, reflectVector, smoothstep, uniform, uv, vec3 } from "three/tsl";
import { lambert, unlit } from "../../../experience/materials";
import { uniforms } from "../../../experience/theme";
import { MODEL_URL } from "../useLabModel";

// El modelo mide 2,04 m: a esta escala queda en unos 3,6 m, un deportivo pequeño
export const CAR_SCALE = 1.75;
const WHEELS = ["rueda-di", "rueda-dd", "rueda-ti", "rueda-td"];
useGLTF.preload(MODEL_URL("deportivo"));

// En el móvil el coche se ve pequeño y de un solo tono: la pintura refleja el cielo y el sol, y una sombra pegada al suelo lo asienta.
// Con «gloss» a cero queda el coche de siempre
export const gloss = uniform(0);
// La sombra se suelta cuando el coche despega: va colgada de él y en el aire flotaría a su lado
export const contact = uniform(1);
const PAINT = { rim: 0.45, base: 0.035, sun: 0.7, tight: 48, neon: 0.14 };
const SHADE = { width: 2.7, length: 4.7, core: 0.5, dark: 0.72, lift: 0.03 };

function createPaint() {
 const material = lambert();
 const up = reflectVector.y;
 const sky = mix(uniforms.uSkyHorizon, uniforms.uSkyTop, smoothstep(0, 0.8, up));
 const mirror = mix(vec3(0.04, 0.03, 0.08), sky, smoothstep(-0.06, 0.06, up));
 const rim = float(1).sub(normalView.dot(positionViewDirection).saturate()).pow(3);
 const sun = reflectVector.dot(uniforms.uSunDirection).saturate().pow(PAINT.tight).mul(uniforms.uSunColor).mul(PAINT.sun);
 material.emissiveNode = mirror.mul(rim.mul(PAINT.rim).add(PAINT.base)).add(sun).add(vec3(0.25, 0.95, 0.85).mul(rim).mul(PAINT.neon)).mul(gloss);
 return material;
}

function createShade() {
 const material = unlit({ color: "#05030c", transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
 const edge = uv().sub(0.5).abs().mul(2).sub(SHADE.core).max(0).div(1 - SHADE.core).length();
 material.opacityNode = float(1).sub(edge.saturate()).pow(2).mul(SHADE.dark).mul(gloss).mul(contact);
 return material;
}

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
 const paint = useMemo(createPaint, []);
 const shade = useMemo(() => {
  const wheel = parts.wheels[0];
  wheel.geometry.computeBoundingBox();
  const geometry = new THREE.PlaneGeometry(SHADE.width, SHADE.length).rotateX(-Math.PI / 2);
  return { geometry, material: createShade(), y: wheel.at[1] + wheel.geometry.boundingBox.min.y * CAR_SCALE + SHADE.lift };
 }, [parts]);
 useEffect(
  () => () => {
   [parts.body, ...parts.wheels.map((one) => one.geometry), material, paint, shade.geometry, shade.material].forEach((one) => one.dispose());
  },
  [parts, material, paint, shade],
 );
 return { ...parts, material, paint, shade };
}

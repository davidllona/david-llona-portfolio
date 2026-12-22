import { useEffect, useMemo } from "react";
import * as THREE from "three";
import { attribute, float, mix, sin, uv } from "three/tsl";
import { withSeeThrough } from "../../../experience/environment/seeThrough";
import { lambert } from "../../../experience/materials";
import { uniforms } from "../../../experience/theme";
import { merge, piece, tube } from "../../../kit/geometry";
import { BULB_COLORS, lightStrings } from "./lightStrings";

const BULB = { radius: 0.06, stretch: 1.3 };
const WIRE = { color: "#2c5234", radius: 0.006 };

function createBulbs(strings) {
 const shape = new THREE.IcosahedronGeometry(BULB.radius, 0).scale(1, BULB.stretch, 1).toNonIndexed();
 const corners = shape.attributes.position;
 const all = strings.flatMap((string, s) => string.bulbs.map((at, i) => ({ at, color: BULB_COLORS[(i + s) % BULB_COLORS.length], phase: i / 7 + s * 0.37 })));
 const positions = new Float32Array(all.length * corners.count * 3);
 const colors = new Float32Array(positions.length);
 const phases = new Float32Array(all.length * corners.count * 2);
 const color = new THREE.Color();
 all.forEach(({ at, phase, ...bulb }, b) => {
  color.set(bulb.color);
  for (let v = 0; v < corners.count; v++) {
   const i = b * corners.count + v;
   positions.set([at[0] + corners.getX(v), at[1] + corners.getY(v), at[2] + corners.getZ(v)], i * 3);
   colors.set([color.r, color.g, color.b], i * 3);
   phases[i * 2] = phase;
  }
 });
 shape.dispose();
 const geometry = new THREE.BufferGeometry();
 geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
 geometry.setAttribute("color", new THREE.BufferAttribute(colors, 3));
 geometry.setAttribute("uv", new THREE.BufferAttribute(phases, 2));
 return geometry;
}

const createWires = (strings) =>
 merge(strings.filter((string) => string.wire).map((string) => piece(tube(string.wire, () => WIRE.radius, { sides: 4, segments: string.wire.length * 2 }), { color: WIRE.color })));

// De día son cuentas de colores; de noche se encienden y van parpadeando en cadena a lo largo de cada tira
function createBulbMaterial() {
 const material = withSeeThrough(lambert());
 material.userData.snow = 0;
 const wave = sin(uniforms.uTime.mul(1.8).sub(uv().x.mul(Math.PI * 2))).mul(0.5).add(0.5);
 material.emissiveNode = attribute("color", "vec3").mul(float(0.35).add(uniforms.uGlow.mul(mix(1, 3.2, wave.mul(wave)))));
 return material;
}

export function ChristmasLights() {
 const strings = useMemo(() => lightStrings(), []);
 const geometry = useMemo(() => ({ bulbs: createBulbs(strings), wires: createWires(strings) }), [strings]);
 const materials = useMemo(() => {
  const wires = withSeeThrough(lambert());
  wires.userData.snow = 0;
  return { bulbs: createBulbMaterial(), wires };
 }, []);
 useEffect(
  () => () => {
   Object.values(geometry).forEach((one) => one.dispose());
   Object.values(materials).forEach((one) => one.dispose());
  },
  [geometry, materials],
 );
 return (
  <group name="luces de Navidad">
   <mesh name="bombillas" geometry={geometry.bulbs} material={materials.bulbs} />
   <mesh name="cables de las luces" geometry={geometry.wires} material={materials.wires} />
  </group>
 );
}

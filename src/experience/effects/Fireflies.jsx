import { useEffect, useMemo } from "react";
import * as THREE from "three";
import { attribute, cameraPosition, cos, float, fract, positionGeometry, sin, smoothstep, uv, vec3 } from "three/tsl";
import { MeshBasicNodeMaterial } from "three/webgpu";
import { bendWorld } from "../environment/bend";
import { createGlowTexture } from "../textures";
import { uniforms } from "../theme";
import { billboards, useCameraBasis } from "./billboards";

const NEAR = 3;
// Cada punto es [x, y, z, fase]; con «shown» (un uniform) se encienden y se apagan todas a la vez
export function Fireflies({ points, name = "luciérnagas", color = [2.0, 1.6, 0.5], shown = 1 }) {
 const glow = useMemo(() => createGlowTexture(), []);
 const basis = useCameraBasis();
 const geometry = useMemo(
  () =>
   billboards(points.length, [
    ["origin", 3, points.flatMap(([x, y, z]) => [x, y, z])],
    ["phase", 1, points.map(([, , , phase]) => phase)],
   ]),
  [points],
 );
 const material = useMemo(() => {
  const one = new MeshBasicNodeMaterial({ map: glow, color: new THREE.Color(...color), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false });
  one.userData.flat = true;
  const t = uniforms.uTime.mul(0.35).add(attribute("phase", "float"));
  const wander = vec3(sin(t.mul(1.3)).mul(0.9).add(sin(t.mul(0.47)).mul(0.6)), sin(t.mul(0.9)).mul(0.35), cos(t.mul(1.1)).mul(0.8).add(cos(t.mul(0.33)).mul(0.6)));
  const blink = fract(t.mul(0.21));
  const on = float(1).sub(blink.sub(0.82).max(0).mul(9).min(1)).mul(0.6).add(sin(t.mul(7)).mul(0.1)).add(0.3);
  const size = float(0.17);
  const centre = bendWorld(attribute("origin", "vec3").add(wander));
  one.positionNode = centre.add(basis.right.mul(positionGeometry.x.mul(size))).add(basis.up.mul(positionGeometry.y.mul(size)));
  const core = smoothstep(0.46, 0.1, uv().sub(0.5).length());
  one.opacityNode = on.mul(core).mul(smoothstep(NEAR, NEAR + 2, centre.distance(cameraPosition))).mul(shown);
  return one;
 }, [glow, basis, color, shown]);
 useEffect(
  () => () => {
   glow.dispose();
   geometry.dispose();
   material.dispose();
  },
  [glow, geometry, material],
 );
 return <mesh name={name} geometry={geometry} material={material} frustumCulled={false} renderOrder={5} />;
}

import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { useFrame, useThree } from "@react-three/fiber";
import { cameraPosition, color, densityFogFactor, float, mix, output, positionLocal, positionWorld, reference, renderGroup, smoothstep, texture, uniform, vec2, vec3, vec4 } from "three/tsl";
import { noiseTexture } from "../../experience/environment/noise";
import { unlit } from "../../experience/materials";
import { rig } from "../../experience/state";
import { uniforms } from "../../experience/theme";
import { midnight } from "./midnightClock";

const MIST_TOP = 0.9;
const MIST_TINT = "#56608f";
function createFog(scene) {
 const tint = reference("color", "color", scene.fog).setGroup(renderGroup);
 const density = reference("density", "float", scene.fog).setGroup(renderGroup);
 const { uTime, uSpace } = uniforms;
 const drift = vec2(uTime.mul(0.006), uTime.mul(0.0035));
 const banks = texture(noiseTexture, positionWorld.xz.mul(0.021).add(drift)).r.add(texture(noiseTexture, positionWorld.xz.mul(0.052).sub(drift.mul(1.6))).g.mul(0.5));
 const top = float(MIST_TOP).add(banks.sub(0.75).mul(2.6));
 const depth = top.sub(positionWorld.y).max(0);
 const through = depth.mul(positionWorld.distance(cameraPosition)).div(cameraPosition.y.sub(positionWorld.y).max(0.7));
 const low = through.mul(-0.05).exp().oneMinus().mul(0.62).mul(uSpace.oneMinus());
 return vec4(mix(mix(output.rgb, color(MIST_TINT), low), tint, densityFogFactor(density)), output.a);
}

const MOON_FAR = 2600;
const MOON_RADIUS = 262;
const MOON_AT = new THREE.Vector3(0.2, 0.235, -0.95).normalize();
const MOON_LIT = new THREE.Vector2(0.93, -0.185).normalize();
const BITE = { radius: 0.92, away: 0.36 };
const HORN = (() => {
 const along = (BITE.radius ** 2 - 1 - BITE.away ** 2) / (2 * BITE.away), side = Math.sqrt(1 - along * along);
 return { along, side, tips: [1, -1].map((s) => [MOON_LIT.x * along - MOON_LIT.y * side * s, MOON_LIT.y * along + MOON_LIT.x * side * s]) };
})();
const HALO_REACH = 3.6;
const CRATERS = [[-0.1, 0.78, 0.085], [0.42, 0.86, 0.05], [-0.55, 0.8, 0.065], [0.9, 0.9, 0.04], [-1.0, 0.9, 0.035], [0.14, 0.62, 0.04], [-0.3, 0.93, 0.03], [0.62, 0.72, 0.03]].map(([turn, away, r]) => {
 const angle = Math.atan2(MOON_LIT.y, MOON_LIT.x) + turn;
 return [Math.cos(angle) * away, Math.sin(angle) * away, r];
});
function crescent(p) {
 const bite = p.sub(vec2(-MOON_LIT.x * BITE.away, -MOON_LIT.y * BITE.away)).length();
 return { disc: smoothstep(1.0, 0.985, p.length()), open: smoothstep(BITE.radius - 0.012, BITE.radius + 0.012, bite), bite };
}
export function Night() {
 const scene = useThree((state) => state.scene);
 const group = useRef(null);
 const halo = useRef(null);
 const plane = useMemo(() => new THREE.PlaneGeometry(2.1, 2.1), []);
 const shown = useMemo(() => uniform(1), []);
 const material = useMemo(() => {
  const one = unlit({ transparent: true, fog: false, toneMapped: false, depthWrite: false });
  one.userData.flat = true;
  const p = positionLocal.xy;
  const { disc, open, bite } = crescent(p);
  let shade = texture(noiseTexture, p.mul(0.33).add(vec2(0.31, 0.62))).r.sub(0.5).mul(0.3).add(texture(noiseTexture, p.mul(0.9).add(vec2(0.7, 0.15))).g.sub(0.5).mul(0.08)).add(1);
  for (const [x, y, r] of CRATERS) {
   const d = p.sub(vec2(x, y)).length().div(r);
   shade = shade.sub(smoothstep(1.0, 0.7, d).mul(0.13)).add(smoothstep(0.26, 0.0, d.sub(1.02).abs()).mul(0.05));
  }
  const round = mix(float(0.9), float(1.03), smoothstep(0.0, 0.42, bite.sub(BITE.radius)));
  one.colorNode = vec3(0.95, 0.96, 1.0).mul(1.1).mul(shade).mul(round);
  one.opacityNode = disc.mul(open).mul(shown);
  return one;
 }, [shown]);
 const haloMaterial = useMemo(() => {
  const one = unlit({ transparent: true, fog: false, toneMapped: false, depthWrite: false, blending: THREE.AdditiveBlending });
  one.userData.flat = true;
  const p = positionLocal.xy.mul(HALO_REACH / 1.05);
  const { bite } = crescent(p);
  const lit = vec2(MOON_LIT.x, MOON_LIT.y), centre0 = vec2(-MOON_LIT.x * BITE.away, -MOON_LIT.y * BITE.away);
  const tip = p.sub(vec2(...HORN.tips[0])).length().min(p.sub(vec2(...HORN.tips[1])).length());
  const outer = p.normalize().dot(lit).greaterThan(HORN.along).select(p.length().sub(1).abs(), tip);
  const inner = p.sub(centre0).normalize().dot(lit).greaterThan((HORN.along + BITE.away) / BITE.radius).select(bite.sub(BITE.radius).abs(), tip);
  const away = outer.min(inner);
  const centre = p.sub(vec2(MOON_LIT.x * 0.55, MOON_LIT.y * 0.55)).length();
  const near = away.mul(-7).exp().mul(0.34), wide = centre.mul(centre).mul(-0.34).exp().mul(0.25);
  one.colorNode = vec3(0.56, 0.66, 1.0).mul(near.add(wide)).mul(smoothstep(HALO_REACH, HALO_REACH * 0.55, p.length())).mul(shown);
  return one;
 }, [shown]);
 useEffect(() => {
  scene.fogNode = createFog(scene);
  return () => {
   scene.fogNode = null;
   plane.dispose();
   material.dispose();
   haloMaterial.dispose();
  };
 }, [scene, plane, material, haloMaterial]);
 useFrame(({ camera }) => {
  group.current.position.copy(camera.position).addScaledVector(MOON_AT, MOON_FAR);
  group.current.quaternion.copy(camera.quaternion);
  halo.current.quaternion.copy(camera.quaternion);
  halo.current.position.copy(group.current.position);
  const seen = Math.min(1, Math.max(0, (0.85 - rig.space) / 0.3));
  shown.value = seen;
  group.current.visible = halo.current.visible = seen > 0.01;
  group.current.scale.setScalar(MOON_RADIUS * (1 + midnight.moon * 0.35));
  halo.current.scale.setScalar(((MOON_RADIUS * HALO_REACH) / 1.05) * (1 + midnight.moon * 0.35));
  if (import.meta.env.DEV) window.__world.bigMoon = group.current;
 });
 return (
  <>
   <mesh ref={halo} name="halo de la luna" geometry={plane} material={haloMaterial} scale={(MOON_RADIUS * HALO_REACH) / 1.05} renderOrder={-9} frustumCulled={false} />
   <mesh ref={group} name="luna" geometry={plane} material={material} scale={MOON_RADIUS} renderOrder={-8} frustumCulled={false} />
  </>
 );
}

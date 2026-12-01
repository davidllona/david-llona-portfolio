import { useEffect, useLayoutEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import { attribute, hash, instanceIndex, mix, positionLocal, sin, smoothstep, uniform, uv, vec3 } from "three/tsl";
import { unlit } from "./materials";
import { createGlowTexture } from "./textures";
import { rig } from "./state";
import { world } from "../worlds";
import { current, registerGlow, sunDirection, theme, uniforms } from "./theme";

const FLAT = { flat: true };
const welcomeFade = uniform(1);

function seeded(seed) {
 let state = seed;
 return () => ((state = (state * 16807) % 2147483647) / 2147483647);
}

function Stars({ count }) {
 const mesh = useRef(null);
 const { material, shown } = useMemo(() => {
  const shown = uniform(0);
  const material = unlit({ transparent: true, depthWrite: false, fog: false });
  material.userData.flat = true;
  const seed = hash(instanceIndex);
  const twinkle = sin(uniforms.uTime.mul(seed.mul(1.7).add(0.5)).add(seed.mul(60))).mul(0.3).add(0.7);
  material.colorNode = vec3(0.86, 0.9, 1.0);
  material.opacityNode = shown.mul(twinkle).mul(welcomeFade.oneMinus());
  return { material, shown };
 }, []);
 useEffect(() => {
  const random = seeded(4242);
  const helper = new THREE.Object3D();
  for (let i = 0; i < count; i++) {
   const angle = random() * Math.PI * 2;
   const up = 0.04 + random() * 0.96;
   const flat = Math.sqrt(1 - up * up);
   helper.position.set(Math.cos(angle) * flat, up, Math.sin(angle) * flat).multiplyScalar(3100);
   helper.lookAt(0, 0, 0);
   helper.scale.setScalar((0.7 + random() ** 3 * 2.6) * 5);
   helper.updateMatrix();
   mesh.current.setMatrixAt(i, helper.matrix);
  }
  mesh.current.instanceMatrix.needsUpdate = true;
  const stop = registerGlow(shown, 0, 1, "value", { by: "night" });
  return () => {
   stop();
   material.dispose();
  };
 }, [count, material, shown]);
 return (
  <instancedMesh ref={mesh} args={[undefined, material, count]} frustumCulled={false}>
   <planeGeometry args={[1, 1]} />
  </instancedMesh>
 );
}

function welcomeStarMaterial() {
 const material = unlit({ transparent: true, depthWrite: false, fog: false, toneMapped: false });
 material.userData.flat = true;
 const offset = uv().sub(0.5).mul(2).abs();
 const radius = offset.length();
 const core = smoothstep(0.06, 0.48, radius).oneMinus();
 const halo = smoothstep(0.18, 1, radius).oneMinus().pow(2).mul(0.15);
 const rayWidth = smoothstep(0, 0.14, offset.x.min(offset.y)).oneMinus();
 const rayLength = smoothstep(0.18, 1, offset.x.max(offset.y)).oneMinus();
 const rays = rayWidth.mul(rayLength);
 const profile = attribute("starProfile", "vec3");
 const shimmer = sin(uniforms.uTime.mul(0.8).add(profile.z)).mul(0.1).add(0.9);
 material.colorNode = attribute("starTint", "vec3");
 material.opacityNode = core.add(halo.mul(profile.y)).add(rays.mul(profile.y).mul(0.24)).mul(profile.x).mul(shimmer).mul(welcomeFade).min(1);
 return material;
}

function WelcomeStars({ count }) {
 const mesh = useRef(null);
 const material = useMemo(welcomeStarMaterial, []);
 const geometry = useMemo(() => new THREE.PlaneGeometry(), []);

 useLayoutEffect(() => {
  const random = seeded(6309);
  const helper = new THREE.Object3D();
  const profile = new THREE.InstancedBufferAttribute(new Float32Array(count * 3), 3);
  const tint = new THREE.InstancedBufferAttribute(new Float32Array(count * 3), 3);
  for (let i = 0; i < count; i++) {
   const x = (random() - 0.5) * 2.25;
   const band = -0.025 - x * 0.18 + Math.sin(x * 4 + 0.9) * 0.065;
   const scatter = random() + random() + random() - 1.5;
   const clustered = random() < 0.38;
   const y = clustered ? band + scatter * 0.18 : (random() - 0.5) * 1.02 - 0.05;
   const bright = !clustered && random() < 0.045;
   const depth = 2900 + random() * 350;
   const size = bright ? 12 + random() * 9 : 4.6 + random() ** 2 * 4.5;
   const opacity = bright ? 0.75 + random() * 0.2 : 0.33 + random() ** 2 * 0.49;
   const colour = random();
   helper.position.set(x, y, -1).normalize().multiplyScalar(depth);
   helper.lookAt(0, 0, 0);
   helper.scale.setScalar(size);
   helper.updateMatrix();
   mesh.current.setMatrixAt(i, helper.matrix);
   profile.setXYZ(i, opacity, Number(bright), random() * Math.PI * 2);
   if (colour < 0.15) tint.setXYZ(i, 1, 0.76, 0.53);
   else if (colour < 0.56) tint.setXYZ(i, 0.55, 0.73, 1);
   else tint.setXYZ(i, 0.86, 0.92, 1);
  }
  mesh.current.instanceMatrix.needsUpdate = true;
  geometry.setAttribute("starProfile", profile);
  geometry.setAttribute("starTint", tint);
 }, [count, geometry]);

 useEffect(() => () => {
  geometry.dispose();
  material.dispose();
 }, [geometry, material]);

 useFrame(() => {
  mesh.current.visible = rig.intro > 0;
 });

 return <instancedMesh ref={mesh} args={[geometry, material, count]} frustumCulled={false} />;
}

export function Sky({ stars = 3000 }) {
 const group = useRef(null);
 const orb = useRef(null);
 const halo = useRef(null);
 const glow = useMemo(() => createGlowTexture(), []);
 const dome = useMemo(() => {
  const material = unlit({ side: THREE.BackSide, depthWrite: false, fog: false });
  material.userData.flat = true;
  material.colorNode = mix(uniforms.uSkyHorizon, uniforms.uSkyTop, smoothstep(-0.05, 0.55, positionLocal.normalize().y));
  return material;
 }, []);
 useEffect(
  () => () => {
   glow.dispose();
   dome.dispose();
  },
  [glow, dome],
 );

 useFrame(({ camera }) => {
  group.current.position.copy(camera.position);
  welcomeFade.value = rig.intro * rig.intro * (3 - 2 * rig.intro);
  orb.current.position.copy(sunDirection).multiplyScalar(2800);
  halo.current.position.copy(orb.current.position);
  orb.current.quaternion.copy(camera.quaternion);
  halo.current.quaternion.copy(camera.quaternion);
  const night = theme.mix, dusk = theme.dusk;
  orb.current.material.color.setRGB(2.4 - night * 0.9 + dusk * 0.5, 2.1 - night * 0.3 - dusk * 0.9, 1.5 + night * 0.9 - dusk * 1.0);
  halo.current.material.color.copy(current.sun);
  halo.current.material.opacity = 0.5 - night * 0.15 + dusk * 0.3;
  orb.current.scale.setScalar((30 - night * 8 + dusk * 12) * 5);
  group.current.rotation.y = rig.space > 0 ? rig.viewYaw : 0;
  orb.current.visible = halo.current.visible = rig.intro < 1 && !world.ownMoon;
 });

 return (
  <group ref={group} renderOrder={-10}>
   <mesh material={dome}>
    <sphereGeometry args={[3500, 24, 12]} />
   </mesh>
   <Stars count={stars} />
   <WelcomeStars count={Math.min(760, Math.round(stars / 3))} />
   <mesh ref={orb}>
    <circleGeometry args={[1, 20]} />
    <meshBasicMaterial toneMapped={false} fog={false} depthWrite={false} userData={FLAT} />
   </mesh>
   <mesh ref={halo} scale={950}>
    <planeGeometry />
    <meshBasicMaterial map={glow} transparent depthWrite={false} fog={false} toneMapped={false} blending={THREE.AdditiveBlending} userData={FLAT} />
   </mesh>
  </group>
 );
}

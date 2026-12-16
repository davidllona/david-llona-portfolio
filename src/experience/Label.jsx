import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { createLabelTexture } from "./textures";

export function Label({ text, color, width, position, rotY = 0, plate = false, title = false, billboard = false, flat = false }) {
 const mesh = useRef(null);
 const texture = useMemo(() => createLabelTexture(text, color, { plate, title }), [text, color, plate, title]);
 useEffect(() => () => texture.dispose(), [texture]);

 useFrame(({ camera }) => {
  if (billboard) mesh.current.quaternion.copy(camera.quaternion);
 });

 return (
  <mesh ref={mesh} position={position} rotation={flat ? [-Math.PI / 2, 0, 0] : [0, rotY, 0]}>
   <planeGeometry args={[width, width / 4]} />
   <meshBasicMaterial map={texture} transparent toneMapped={false} depthWrite={false} fog={false} />
  </mesh>
 );
}

import { useRef } from "react";

// Lo que se monta en cada puerta cuando toca: en Halloween se abren solas
export const doorway = { Haunt: null };

// Una hoja con su bisagra a la izquierda. «rest» es lo abierta que está de normal
export function Door({ name, door, size = 1, children }) {
 const leaf = useRef(null);
 const { Haunt } = doorway;
 return (
  <group position={door.at} rotation-y={door.yaw ?? 0}>
   <group ref={leaf} name={name} position={door.hinge} rotation-y={-(door.rest ?? 0)}>
    {children}
   </group>
   {Haunt && <Haunt name={name} leaf={leaf} door={door} size={size} />}
  </group>
 );
}

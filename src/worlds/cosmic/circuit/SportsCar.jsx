import { useFrame } from "@react-three/fiber";
import { CAR_SCALE, contact, gloss, useSportsCar } from "./car";
import { race } from "./state";

// Cada rueda cuelga de un grupo que gira para la dirección; la malla de dentro gira para rodar
export function SportsCar({ onReady }) {
 const car = useSportsCar();
 useFrame((_, delta) => {
  gloss.value = race.handheld ? 1 : 0;
  const down = !race.driving || race.hud.grounded >= 2 ? 1 : 0;
  contact.value += (down - contact.value) * Math.min(1, delta * 8);
 });
 return (
  <group name="deportivo" ref={(group) => group && onReady(group)}>
   <mesh name="carrocería" geometry={car.body} material={car.paint} scale={CAR_SCALE} castShadow />
   {car.wheels.map((wheel) => (
    <group key={wheel.name} name={wheel.name} position={wheel.at}>
     <mesh geometry={wheel.geometry} material={car.material} scale={CAR_SCALE} castShadow />
    </group>
   ))}
   <mesh name="sombra de contacto" geometry={car.shade.geometry} material={car.shade.material} position-y={car.shade.y} renderOrder={1} />
  </group>
 );
}

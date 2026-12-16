import { CAR_SCALE, useSportsCar } from "./car";

// Cada rueda cuelga de un grupo que gira para la dirección; la malla de dentro gira para rodar
export function SportsCar({ onReady }) {
 const car = useSportsCar();
 return (
  <group name="deportivo" ref={(group) => group && onReady(group)}>
   <mesh name="carrocería" geometry={car.body} material={car.material} scale={CAR_SCALE} castShadow />
   {car.wheels.map((wheel) => (
    <group key={wheel.name} name={wheel.name} position={wheel.at}>
     <mesh geometry={wheel.geometry} material={car.material} scale={CAR_SCALE} castShadow />
    </group>
   ))}
  </group>
 );
}

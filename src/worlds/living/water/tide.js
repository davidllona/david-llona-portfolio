import { uniform } from "three/tsl";

// Metros que baja el mar con la marea; el estanque y el río no se mueven
export const uTide = uniform(0);
// Cuánto brilla el sol en el agua: en verano, más
export const uGlitter = uniform(1);

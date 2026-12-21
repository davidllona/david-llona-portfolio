import * as THREE from "three";
import { uniform } from "three/tsl";

// La estación y Halloween la espesan o la tiñen; el resto del año, la de siempre
export const mist = { level: uniform(0.62), tint: uniform(new THREE.Color("#56608f")) };

import { MeshBasicNodeMaterial, MeshLambertNodeMaterial } from "three/webgpu";
import "./environment/bend";

export const lambert = (options = {}) => new MeshLambertNodeMaterial({ vertexColors: true, flatShading: true, ...options });
export const unlit = (options = {}) => new MeshBasicNodeMaterial(options);

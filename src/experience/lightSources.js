import * as THREE from "three";

export const warmSources = new Set();

export function addWarmSource(source) {
 const entry = { color: "#ffb66b", power: 1, reach: 11, flicker: 0.06, phase: Math.random() * 100, ...source };
 warmSources.add(entry);
 const stop = () => warmSources.delete(entry);
 stop.source = entry;
 return stop;
}

export const sceneLights = { hemisphere: new THREE.HemisphereLight(), sun: new THREE.DirectionalLight() };

import { NodeMaterial } from "three/webgpu";
import { diffuseColor, float, mix, positionWorld, smoothstep, texture, vec3 } from "three/tsl";
import { noiseTexture } from "../../../experience/environment/noise";
import { uSnow } from "../../../experience/environment/snowCover";
import { uniforms } from "../../../experience/theme";
import { WATER_LEVEL } from "../layout";

// De noche las farolas y el cohete la iluminan de cerca: con el albedo de día se queman los blancos
const SNOW = vec3(0.74, 0.79, 0.86).mul(mix(1, 0.72, uniforms.uNight));

// La normal de la cara se saca de la posición en el mundo sin curvar: así el manto sale facetado y no depende de las normales que traiga cada modelo
function cover(material) {
 const facing = positionWorld.dFdx().cross(positionWorld.dFdy()).normalize();
 const ragged = texture(noiseTexture, positionWorld.xz.mul(0.7)).r.sub(0.5).mul(0.4);
 const dry = smoothstep(WATER_LEVEL - 0.02, WATER_LEVEL + 0.06, positionWorld.y);
 const frost = mix(0.4, 1, smoothstep(WATER_LEVEL + 0.06, WATER_LEVEL + 0.22, positionWorld.y));
 let amount = float(material.userData.snow ?? 1);
 if (material.userData.paths) amount = amount.mul(material.userData.paths.mul(0.5).oneMinus());
 return smoothstep(0.45, 0.75, facing.y.add(ragged)).mul(dry).mul(frost).mul(amount).mul(uSnow);
}

// Lo que lleva imagen (la cara de los carteles, los balones) no se nieva: se nieva la madera de alrededor y lo escrito sigue leyéndose
const snows = (material) => material.lights && !material.map && !material.userData.flat && material.userData.snow !== 0;

const setupDiffuseColor = NodeMaterial.prototype.setupDiffuseColor;
NodeMaterial.prototype.setupDiffuseColor = function (builder) {
 setupDiffuseColor.call(this, builder);
 if (!snows(this) || builder.object?.isSkinnedMesh) return;
 diffuseColor.rgb.assign(mix(diffuseColor.rgb, SNOW, cover(this)));
};

const programKey = NodeMaterial.prototype.customProgramCacheKey;
NodeMaterial.prototype.customProgramCacheKey = function () {
 return programKey.call(this) + (snows(this) ? `·nieve${this.userData.snow ?? 1}${this.userData.paths ? "·sendas" : ""}` : "");
};

export const WINTER = {
 day: { hemiSky: "#e4eeff", hemiGround: "#9fb2c6", hemiPower: 1.15, sun: "#fff0dc", sunPower: 2.6, fog: "#dce8ef", background: "#dce8ef", skyHorizon: "#e2eef3", skyTop: "#6aa8e0" },
 dusk: { hemiGround: "#8a6f9e", fog: "#e9a98e", background: "#e9a98e" },
 // La nieve devuelve casi toda la luz: de noche se baja el ambiente y el brillo para que no se pierdan las sombras
 night: { hemiGround: "#1b2f5e", hemiPower: 0.9, sunPower: 1.3, bloom: 0.5, fog: "#132a58", background: "#132a58" },
};

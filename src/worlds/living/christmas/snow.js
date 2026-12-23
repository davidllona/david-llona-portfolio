import { NodeMaterial } from "three/webgpu";
import { diffuseColor, float, max, mix, positionGeometry, positionWorld, smoothstep, texture, vec3 } from "three/tsl";
import { noiseTexture } from "../../../experience/environment/noise";
import { uSnow } from "../../../experience/environment/snowCover";
import { uniforms } from "../../../experience/theme";
import { WATER_LEVEL } from "../layout";

// De noche las farolas y el cohete la iluminan de cerca: con el albedo de día se queman los blancos
const SNOW = mix(vec3(0.9, 0.93, 0.98), vec3(0.53, 0.57, 0.62), uniforms.uNight);
// Los caminos son nieve pisada, más oscura que el manto: si no, de día no se distinguen
const TRODDEN = vec3(0.47, 0.49, 0.55).mul(mix(1, 0.72, uniforms.uNight));

// La normal de la cara se saca de la posición en el mundo sin curvar: así el manto sale facetado y no depende de las normales que traiga cada modelo
function cover(material) {
 const facing = positionWorld.dFdx().cross(positionWorld.dFdy()).normalize();
 const ragged = texture(noiseTexture, positionWorld.xz.mul(0.7)).r.sub(0.5).mul(0.4);
 const dry = smoothstep(WATER_LEVEL - 0.02, WATER_LEVEL + 0.06, positionWorld.y);
 const frost = mix(0.4, 1, smoothstep(WATER_LEVEL + 0.06, WATER_LEVEL + 0.22, positionWorld.y));
 let amount = float(material.userData.snow ?? 1);
 if (material.userData.paths) amount = amount.mul(material.userData.paths.mul(0.85).oneMinus());
 // En un tejado a dos aguas el umbral con ruido caía justo en su pendiente y lo dejaba a manchas: en los modelos cada cara se nieva entera o nada
 let laid = material.userData.crisp ? smoothstep(0.3, 0.36, facing.y) : smoothstep(0.45, 0.75, facing.y.add(ragged));
 // Las hojas de hierba y los tallos casi nunca miran arriba: se nieva la punta según la altura de la planta
 if (material.userData.tips) laid = max(laid, smoothstep(material.userData.tips * 0.15, material.userData.tips * 0.6, positionGeometry.y));
 return laid.mul(dry).mul(frost).mul(amount).mul(uSnow);
}

// Lo que lleva imagen (la cara de los carteles, los balones) no se nieva: se nieva la madera de alrededor y lo escrito sigue leyéndose
const snows = (material) => material.lights && !material.map && !material.userData.flat && material.userData.snow !== 0;

const setupDiffuseColor = NodeMaterial.prototype.setupDiffuseColor;
NodeMaterial.prototype.setupDiffuseColor = function (builder) {
 setupDiffuseColor.call(this, builder);
 if (!snows(this) || builder.object?.isSkinnedMesh) return;
 diffuseColor.rgb.assign(mix(diffuseColor.rgb, SNOW, cover(this)));
 if (this.userData.paths) diffuseColor.rgb.assign(mix(diffuseColor.rgb, TRODDEN, this.userData.paths.mul(uSnow).mul(0.7)));
};

const snowKey = (snow) => (typeof snow === "object" ? `nodo${snow.id}` : snow ?? 1);

const programKey = NodeMaterial.prototype.customProgramCacheKey;
NodeMaterial.prototype.customProgramCacheKey = function () {
 return programKey.call(this) + (snows(this) ? `·nieve${snowKey(this.userData.snow)}${this.userData.paths ? "·sendas" : ""}${this.userData.crisp ? "·neto" : ""}${this.userData.tips ? `·puntas${this.userData.tips}` : ""}` : "");
};

export const WINTER = {
 day: { hemiSky: "#e4eeff", hemiGround: "#9fb2c6", hemiPower: 1.15, sun: "#fff0dc", sunPower: 2.6, fog: "#dce8ef", background: "#dce8ef", skyHorizon: "#e2eef3", skyTop: "#6aa8e0" },
 // Con la luz naranja del atardecer el blanco se volvía arena: luz rosada y cielo frío, que la sombra salga azul
 dusk: { hemiSky: "#c9cdf0", hemiGround: "#6a64a8", sun: "#ffc6a4", sunPower: 2.5, fog: "#e6b4ab", background: "#e6b4ab", skyHorizon: "#f0b9a8" },
 // La nieve devuelve casi toda la luz: de noche se baja el ambiente y el brillo para que no se pierdan las sombras
 night: { hemiGround: "#1b2f5e", hemiPower: 0.9, sunPower: 1.3, bloom: 0.5, fog: "#132a58", background: "#132a58" },
};

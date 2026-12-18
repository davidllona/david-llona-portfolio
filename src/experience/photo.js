import { PHOTO } from "../content/photo";

export const SHOT = { width: 1920, height: 1080 };
const FRAME = { inset: 34, line: 2, radius: 18 };

function frame(context) {
 const { width, height } = SHOT;
 const shade = context.createRadialGradient(width / 2, height / 2, height * 0.45, width / 2, height / 2, width * 0.62);
 shade.addColorStop(0, "rgba(6, 10, 32, 0)");
 shade.addColorStop(1, "rgba(6, 10, 32, 0.32)");
 context.fillStyle = shade;
 context.fillRect(0, 0, width, height);

 context.strokeStyle = "rgba(243, 239, 230, 0.6)";
 context.lineWidth = FRAME.line;
 context.beginPath();
 context.roundRect(FRAME.inset, FRAME.inset, width - FRAME.inset * 2, height - FRAME.inset * 2, FRAME.radius);
 context.stroke();

 context.font = '700 30px "Bricolage Grotesque", system-ui, sans-serif';
 context.textAlign = "right";
 context.textBaseline = "alphabetic";
 context.shadowColor = "rgba(6, 10, 32, 0.55)";
 context.shadowBlur = 10;
 context.fillStyle = "rgba(243, 239, 230, 0.92)";
 context.fillText(PHOTO.mark, width - FRAME.inset - 26, height - FRAME.inset - 24);
}

// Se pinta el fotograma a 1920×1080 y se copia del lienzo en la misma tarea, antes de que el navegador lo presente;
// luego se vuelve al tamaño de la pantalla y se repinta, así no llega a verse estirado
export function capture(gl, camera, size, render) {
 const ratio = gl.getPixelRatio();
 gl.setPixelRatio(1);
 gl.setSize(SHOT.width, SHOT.height, false);
 camera.aspect = SHOT.width / SHOT.height;
 camera.updateProjectionMatrix();
 render();

 const canvas = document.createElement("canvas");
 canvas.width = SHOT.width;
 canvas.height = SHOT.height;
 const context = canvas.getContext("2d");
 context.drawImage(gl.domElement, 0, 0, SHOT.width, SHOT.height);
 frame(context);

 gl.setPixelRatio(ratio);
 gl.setSize(size.width, size.height, false);
 camera.aspect = size.width / size.height;
 camera.updateProjectionMatrix();
 render();
 return canvas;
}

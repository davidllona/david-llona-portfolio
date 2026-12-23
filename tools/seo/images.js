import sharp from "sharp";
import { SHARE_SIZE } from "./head.js";

// La imagen al compartir un proyecto sale de su primera captura, recortada desde arriba, que es donde está lo reconocible
export const shareImage = (file) => sharp(file).resize(SHARE_SIZE.width, SHARE_SIZE.height, { fit: "cover", position: "top" }).jpeg({ quality: 84, mozjpeg: true }).toBuffer();

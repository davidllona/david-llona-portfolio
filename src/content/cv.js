import { TOOLBOX, TOOLBOX_TITLE } from "./tools.js";

export const CV = {
 file: "/cv/CV_David_Llona_ES.pdf",
 updated: "noviembre de 2026",
 summary: "Desarrollador frontend con 3 años de experiencia. Email marketing en Adobe Campaign para banca, e-commerce con PrestaShop y experiencias 3D con Three.js.",
};

export function cvCard() {
 if (!CV.file) {
  return {
   kind: "cv",
   eyebrow: "Currículum",
   title: "CV pendiente de subir",
   paragraphs: ["El PDF todavía no está publicado aquí. Mientras tanto, puedes pedírmelo desde cualquiera de los enlaces de Contacto."],
  };
 }
 return {
  kind: "cv",
  eyebrow: "Currículum",
  title: "CV de David Llona",
  paragraphs: [CV.summary, CV.updated ? `Última versión: ${CV.updated}.` : "Versión actual en PDF."],
  toolbox: TOOLBOX,
  toolboxTitle: TOOLBOX_TITLE,
  link: CV.file,
  linkLabel: "Descargar el PDF",
  download: true,
 };
}

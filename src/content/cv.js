export const CV = {
 file: "/cv/CV_David_Llona_ES.pdf",
 updated: "noviembre de 2026",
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
  paragraphs: [CV.updated ? `Última versión: ${CV.updated}.` : "Versión actual en PDF."],
  link: CV.file,
  linkLabel: "Descargar el PDF",
  download: true,
 };
}

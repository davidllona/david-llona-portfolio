export const EMAIL = "dllonaprogramador@gmail.com";
export const PHONE = { label: "+34 657 757 790", href: "tel:+34657757790" };

export const CONTACT_LINKS = [
 { label: "LinkedIn", href: "https://www.linkedin.com/in/david-llona-martin-a5478a1b8/" },
 { label: "GitHub", href: "https://github.com/davidllona" },
 { label: "Email", href: `mailto:${EMAIL}` },
 PHONE,
];
// Para quien no tiene programa de correo, el «mailto» no abre nada: la dirección se copia
export const COPY_EMAIL = { text: EMAIL, label: "Copiar email", done: "Email copiado", failed: "No se ha podido copiar" };
const BESIDE_EMAIL = CONTACT_LINKS.filter((link) => !link.href.startsWith("mailto:"));

export const contactCard = (worldId = "living") => ({
 variant: worldId === "cosmic" ? "maquina" : "cartel",
 kind: "contact",
 eyebrow: "Contacto",
 title: "Escríbeme",
 paragraphs: [EMAIL],
 links: BESIDE_EMAIL,
 link: `mailto:${EMAIL}`,
 linkLabel: "Escribirme un email",
});

export const signalCard = () => ({
 variant: "maquina",
 kind: "antenna",
 eyebrow: "Contacto",
 title: "Envía una señal",
 tagline: "La antena del laboratorio",
 paragraphs: ["Desde aquí me llega lo que me mandes. Elige el canal:", EMAIL],
 links: BESIDE_EMAIL,
 link: `mailto:${EMAIL}`,
 linkLabel: "Escribirme un email",
 copy: COPY_EMAIL,
});

const TERMINAL_CARDS = {
 LinkedIn: { title: "LinkedIn", tagline: "Terminal de señal · turquesa", paragraphs: ["Mi perfil profesional: experiencia, proyectos y cómo contactar conmigo."], link: CONTACT_LINKS[0].href, linkLabel: "Abrir LinkedIn" },
 GitHub: { title: "GitHub", tagline: "Terminal de señal · magenta", paragraphs: ["Mi código: los repositorios públicos, incluido el de este portfolio."], link: CONTACT_LINKS[1].href, linkLabel: "Abrir GitHub" },
 Email: { title: "Email", tagline: "Terminal de señal · lima", paragraphs: ["Escríbeme o llámame:", EMAIL], links: [PHONE], link: CONTACT_LINKS[2].href, linkLabel: "Escribirme un email", copy: COPY_EMAIL },
};
export const terminalCard = (label) => ({ variant: "maquina", kind: "contact", eyebrow: "Contacto", ...TERMINAL_CARDS[label] });

export const contactPostCard = () => ({
 variant: "cartel",
 kind: "travel",
 eyebrow: "Contacto",
 title: "El contacto está en The Cosmic Lab",
 paragraphs: ["La antena del laboratorio envía tu señal: es el final del recorrido.", `¿Tienes prisa? Escríbeme a ${EMAIL} o llámame al ${PHONE.label}`],
 links: CONTACT_LINKS,
 voyage: "cosmic",
 action: "Viajar a The Cosmic Lab",
});

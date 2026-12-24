const Cross = () => (
 <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round">
  <path d="M6 6l12 12M18 6L6 18" />
 </svg>
);
const ARROWS = { down: "M12 5v14M6 13l6 6 6-6", back: "M19 12H5M11 6l-6 6 6 6", ahead: "M5 12h14M13 6l6 6-6 6" };
export const Arrow = ({ down = false, back = false }) => (
 <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round">
  <path d={ARROWS[down ? "down" : back ? "back" : "ahead"]} />
 </svg>
);

export const CloseButton = ({ className, close }) => (
 <button type="button" className={`modal__close ${className}`} aria-label="Cerrar" title="Cerrar (E o Esc)" onClick={close}>
  <Cross />
 </button>
);

export function MainAction({ content, act, className = "" }) {
 if (content.link) {
  return (
   <a className={`modal__link ${className}`} href={content.link} {...(content.download ? { download: "" } : { target: "_blank", rel: "noopener noreferrer" })}>
    {content.linkLabel ?? "Abrir"} <Arrow down={content.download} />
   </a>
  );
 }
 if (content.voyage) {
  return (
   <button type="button" className={`modal__link modal__voyage ${className}`} onClick={() => act.voyage(content.voyage)}>
    {content.action ?? "Viajar"} <Arrow />
   </button>
  );
 }
 if (content.guide) {
  return (
   <button type="button" className={`modal__link modal__guide ${className}`} onClick={() => act.guide(content.guide)}>
    {content.guideLabel ?? "Siguiente parada"} <Arrow />
   </button>
  );
 }
 return null;
}
export const StoreLinks = ({ list }) =>
 list?.map((store) => (
  <a key={store.href} className="modal__link modal__store" href={store.href} target="_blank" rel="noopener noreferrer">
   {store.label} <Arrow />
  </a>
 )) ?? null;
export const SideAction = ({ content, act, className = "" }) =>
 content.about ? (
  <button type="button" className={`modal__about ${className}`} onClick={act.about}>
   {content.about}
  </button>
 ) : null;

export const ChipLink = ({ link }) => (
 <a href={link.href} {...(link.href.startsWith("http") && { target: "_blank", rel: "noopener noreferrer" })}>
  {link.label}
 </a>
);

export const Picture = ({ src, alt, children }) => (src ? <img className="marker" src={src} alt={alt ?? ""} /> : children);

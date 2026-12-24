import { useEffect, useState } from "react";

const Cross = () => (
 <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round">
  <path d="M6 6l12 12M18 6L6 18" />
 </svg>
);
const Tick = () => (
 <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
  <path d="M5 12.5l4.5 4.5L19 7.5" />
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
async function toClipboard(text) {
 try {
  await navigator.clipboard.writeText(text);
  return true;
 } catch {
  // Sin permiso o sin contexto seguro: el campo de texto de toda la vida
  const field = Object.assign(document.createElement("textarea"), { value: text, readOnly: true });
  Object.assign(field.style, { position: "fixed", opacity: "0" });
  document.body.append(field);
  field.select();
  const copied = document.execCommand("copy");
  field.remove();
  return copied;
 }
}
const COPIED_FOR = 2600;
export function CopyButton({ copy }) {
 const [state, setState] = useState("idle");
 useEffect(() => {
  if (state === "idle") return undefined;
  const timer = setTimeout(() => setState("idle"), COPIED_FOR);
  return () => clearTimeout(timer);
 }, [state]);
 if (!copy) return null;
 return (
  <button type="button" className={`modal__copy${state === "idle" ? "" : ` is-${state}`}`} onClick={async () => setState((await toClipboard(copy.text)) ? "done" : "failed")}>
   <span aria-live="polite">{state === "done" ? copy.done : state === "failed" ? copy.failed : copy.label}</span>
   {state === "done" && <Tick />}
  </button>
 );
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

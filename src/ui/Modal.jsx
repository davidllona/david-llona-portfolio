import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { WORLD_VARIANT } from "../content/cards";
import { emit, events, input, releaseMovement, rig, ui, view } from "../experience/state";
import { world } from "../worlds";
import { requestVoyage } from "../worlds/travel";
import { HangingSign, LabMachine, WoodSign } from "./cards/Objects";

const APPROACH = 750;
const E_GUARD = 320;
const MOBILE = 720;

const OBJECTS = { cartel: WoodSign, colgante: HangingSign, maquina: LabMachine };

const FONTS_URL = "https://fonts.googleapis.com/css2?family=Titan+One&family=Nunito:wght@600;700;800;900&family=Mystery+Quest&family=Caveat:wght@600;700&family=Fredoka:wght@600;700&display=swap";
const FACES = {
 cartel: ['1em "Titan One"', '700 1em "Nunito"', '900 1em "Nunito"'],
 colgante: ['1em "Mystery Quest"', '700 1em "Caveat"', '700 1em "Nunito"'],
 maquina: ['700 1em "Fredoka"', '600 1em "Nunito"', '500 1em "JetBrains Mono"'],
};
function warmFonts(variant) {
 if (!document.getElementById("letras-cartas")) {
  const link = document.createElement("link");
  link.id = "letras-cartas";
  link.rel = "stylesheet";
  link.href = FONTS_URL;
  document.head.append(link);
 }
 const load = () => FACES[variant]?.forEach((face) => document.fonts.load(face).catch(() => {}));
 const sheet = document.getElementById("letras-cartas");
 if (sheet.sheet) load();
 else sheet.addEventListener("load", load, { once: true });
}

const point = new THREE.Vector3();
function originOf(at) {
 if (!at || !view.camera) return { x: 0, y: 0 };
 point.set(at.x, at.y ?? 0, at.z).project(view.camera);
 if (point.z > 1) return { x: 0, y: 0 };
 const clamp = (value) => Math.max(-0.9, Math.min(0.9, value));
 return { x: (clamp(point.x) * window.innerWidth) / 2, y: (-clamp(point.y) * window.innerHeight) / 2 };
}

export function Modal() {
 const [content, setContent] = useState(null);
 const [arrived, setArrived] = useState(false);
 const [mobile, setMobile] = useState(() => window.innerWidth < MOBILE);
 const [fit, setFit] = useState({ k: 1, width: 0, height: 0 });
 const card = useRef(null);
 const inner = useRef(null);
 const shownAt = useRef(0);
 const sticky = useRef(false);
 sticky.current = Boolean(content?.sticky);
 const browse = useRef(null);
 browse.current = content?.browse ?? null;

 useEffect(() => {
  const onOpen = (event) => {
   if (!event.detail.browsing) setArrived(false);
   setContent(event.detail);
  };
  const onWorld = () => warmFonts(WORLD_VARIANT[world.id]);
  onWorld();
  events.addEventListener("open", onOpen);
  events.addEventListener("world", onWorld);
  if (import.meta.env.DEV) window.__world.card = (patch) => setContent((now) => (now ? { ...now, ...patch } : now));
  return () => {
   events.removeEventListener("open", onOpen);
   events.removeEventListener("world", onWorld);
  };
 }, []);

 const isOpen = Boolean(content);
 useEffect(() => {
  if (!isOpen) return undefined;
  releaseMovement();
  ui.open += 1;
  const onEscape = (event) => event.key === "Escape" && setContent(null);
  window.addEventListener("keydown", onEscape);
  return () => {
   window.removeEventListener("keydown", onEscape);
   ui.open -= 1;
   input.actionQueued = false;
   emit("close");
  };
 }, [isOpen]);

 useEffect(() => {
  if (!content) return undefined;
  const at = content.at;
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (!at || rig.focus) {
   setArrived(true);
   return undefined;
  }
  rig.focus = { x: at.x, y: at.y ?? 0, z: at.z };
  rig.distance = at.distance ?? 0.62;
  const timer = window.setTimeout(() => setArrived(true), reduced ? 0 : APPROACH);
  return () => {
   window.clearTimeout(timer);
   rig.focus = null;
   rig.distance = 1;
  };
  // eslint-disable-next-line react-hooks/exhaustive-deps
 }, [content?.at, isOpen]);

 const shown = Boolean(content) && arrived;
 useEffect(() => {
  if (!shown) return undefined;
  shownAt.current = performance.now();
  document.documentElement.dataset.carta = "abierta";
  const previous = document.activeElement;
  const focusable = () => [...(card.current?.querySelectorAll("a[href], button:not([disabled]), input, video[controls]") ?? [])];
  focusable()[0]?.focus();
  const typing = (event) => event.target instanceof HTMLElement && /^(INPUT|TEXTAREA)$/.test(event.target.tagName);
  const onKey = (event) => {
   if (event.code === "KeyE" && !sticky.current && !typing(event) && !event.repeat && !event.metaKey && !event.ctrlKey && performance.now() - shownAt.current > E_GUARD) {
    setContent(null);
    return;
   }
   if (browse.current && (event.key === "ArrowLeft" || event.key === "ArrowRight") && !typing(event)) {
    event.preventDefault();
    browse.current(event.key === "ArrowLeft" ? -1 : 1);
    return;
   }
   if (event.key !== "Tab") return;
   const items = focusable();
   if (!items.length) return;
   const first = items[0], last = items[items.length - 1];
   if (event.shiftKey && (document.activeElement === first || !card.current.contains(document.activeElement))) {
    event.preventDefault();
    last.focus();
   } else if (!event.shiftKey && (document.activeElement === last || !card.current.contains(document.activeElement))) {
    event.preventDefault();
    first.focus();
   }
  };
  window.addEventListener("keydown", onKey);
  return () => {
   window.removeEventListener("keydown", onKey);
   delete document.documentElement.dataset.carta;
   previous?.focus?.();
  };
 }, [shown]);

 useLayoutEffect(() => {
  if (!shown) return undefined;
  const measure = () => {
   const narrow = window.innerWidth < MOBILE;
   setMobile(narrow);
   const box = inner.current;
   if (!box) return;
   const width = box.offsetWidth, height = box.offsetHeight, pad = narrow ? 10 : 22;
   const k = Math.min(1, (window.innerWidth - pad * 2) / width, narrow ? 1 : Math.max(0.62, (window.innerHeight - pad * 2) / height));
   setFit((now) => (now.k === k && now.width === width && now.height === height ? now : { k, width, height }));
  };
  measure();
  const watcher = new ResizeObserver(measure);
  watcher.observe(inner.current);
  window.addEventListener("resize", measure);
  return () => {
   watcher.disconnect();
   window.removeEventListener("resize", measure);
  };
 }, [shown, mobile]);

 const origin = useMemo(() => (shown ? originOf(content.at) : { x: 0, y: 0 }), [shown, content?.at]);

 if (!shown) return null;
 const variant = OBJECTS[content.variant] ? content.variant : (WORLD_VARIANT[world.id] ?? "cartel");
 const Body = OBJECTS[variant];
 const close = () => setContent(null);
 const act = {
  voyage: (to) => {
   close();
   requestVoyage(to);
  },
  guide: (to) => {
   close();
   window.setTimeout(() => emit("guide", { to, asked: true }), 90);
  },
  about: () => {
   close();
   emit("about");
  },
  browse: (step) => content.browse(step),
  deal: () => {
   close();
   content.deal.run();
  },
 };

 return (
  <div className={`modal modal--${variant}${mobile ? " is-movil" : ""}`} style={{ "--from-x": `${origin.x.toFixed(0)}px`, "--from-y": `${origin.y.toFixed(0)}px` }} role="dialog" aria-modal="true" aria-label={content.title} onClick={close}>
   <article ref={card} className={`modal__card card card--${variant}`} style={{ width: fit.width * fit.k || undefined, height: fit.height * fit.k || undefined }} onClick={(event) => event.stopPropagation()}>
    <div ref={inner} className="card__in" style={{ transform: `scale(${fit.k})` }}>
     <Body content={content} close={close} act={act} mobile={mobile} />
    </div>
   </article>
  </div>
 );
}

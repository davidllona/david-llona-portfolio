import { useCallback, useEffect, useRef, useState } from "react";
import { PHOTO } from "../content/photo";
import { isSeated } from "../experience/seatCamera";
import { emit, events, photo, player, releaseMovement, rig, ui } from "../experience/state";
import { useMenuKeys } from "./useMenuKeys";

const TURN = { drag: 0.0065, tilt: 0.0045, key: 0.08, keyTilt: 0.05, keyZoom: 0.92, wheel: 0.0016 };
const KEYS = { ArrowLeft: [1, 0], KeyA: [1, 0], ArrowRight: [-1, 0], KeyD: [-1, 0], ArrowUp: [0, 1], KeyW: [0, 1], ArrowDown: [0, -1], KeyS: [0, -1] };

const typing = (target) => target instanceof HTMLElement && (target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName));
const onScene = (target) => target instanceof Element && !target.closest(".photo, .modal, .sheet, .overlay");

function save(shot) {
 const link = document.createElement("a");
 link.href = shot.url;
 link.download = `${PHOTO.file}.jpg`;
 link.click();
}

async function share(shot) {
 const file = new File([shot.blob], `${PHOTO.file}.jpg`, { type: "image/jpeg" });
 if (!navigator.canShare?.({ files: [file] })) return save(shot);
 // Cancelar el menú de compartir también rechaza la promesa: no es un error
 await navigator.share({ files: [file], title: PHOTO.shareText }).catch(() => {});
}

function Preview({ shot, onAgain }) {
 const panel = useRef(null);
 useMenuKeys(panel);
 return (
  <div ref={panel} className="photo__preview" role="dialog" aria-modal="true" aria-labelledby="photo-title">
   <h2 id="photo-title">{PHOTO.preview}</h2>
   <img src={shot.url} alt="" width="1920" height="1080" />
   <div className="photo__actions">
    <button type="button" className="photo__button photo__button--main" onClick={() => save(shot)}>
     {PHOTO.download}
    </button>
    <button type="button" className="photo__button" onClick={() => share(shot)}>
     {PHOTO.share}
    </button>
    <button type="button" className="photo__button" onClick={onAgain}>
     {PHOTO.again}
    </button>
   </div>
  </div>
 );
}

export function PhotoMode({ touch }) {
 const [on, setOn] = useState(false);
 const [shot, setShot] = useState(null);
 const [flash, setFlash] = useState(0);

 const forget = useCallback(() => setShot(null), []);
 useEffect(() => () => shot && URL.revokeObjectURL(shot.url), [shot]);

 // Con un plano compuesto (al volante, en el autocine, jugando) la cámara ya es de otro: el modo foto espera
 const enter = useCallback(() => {
  if (photo.active || ui.open || rig.focus || player.hidden || isSeated()) return;
  Object.assign(photo, { active: true, fresh: true });
  ui.open += 1;
  releaseMovement();
  setOn(true);
  emit("photo", { type: "enter" });
 }, []);

 const leave = useCallback(() => {
  if (!photo.active) return;
  photo.active = false;
  photo.shoot = null;
  ui.open -= 1;
  forget();
  setOn(false);
  emit("photo", { type: "exit" });
 }, [forget]);

 const take = useCallback(() => {
  if (!photo.active || photo.shoot) return;
  setFlash((value) => value + 1);
  photo.shoot = (canvas) =>
   canvas.toBlob(
    (blob) => {
     if (!blob || !photo.active) return;
     setShot({ blob, url: URL.createObjectURL(blob) });
     emit("photo", { type: "shot" });
    },
    "image/jpeg",
    0.92,
   );
 }, []);

 useEffect(() => {
  const onKey = (event) => {
   if (typing(event.target) || event.metaKey || event.ctrlKey) return;
   if (event.code === "KeyP" && !event.repeat) return photo.active ? leave() : enter();
   if (!photo.active) return;
   if (event.key === "Escape") {
    event.stopImmediatePropagation();
    return shot ? forget() : leave();
   }
   if (shot) return;
   const turn = KEYS[event.code];
   if (turn) {
    photo.yaw += turn[0] * TURN.key;
    photo.pitch += turn[1] * TURN.keyTilt;
   } else if (event.key === "+" || event.key === "-") {
    photo.distance *= event.key === "+" ? TURN.keyZoom : 1 / TURN.keyZoom;
   } else if ((event.code === "Space" || event.code === "Enter") && !event.repeat && !event.target.closest?.("button, a")) take();
  };
  window.addEventListener("keydown", onKey, true);
  events.addEventListener("photo-request", enter);
  return () => {
   window.removeEventListener("keydown", onKey, true);
   events.removeEventListener("photo-request", enter);
  };
 }, [enter, leave, take, forget, shot]);

 useEffect(() => {
  if (!on) return undefined;
  const pointers = new Map();
  const spread = () => {
   const [a, b] = [...pointers.values()];
   return Math.hypot(a.x - b.x, a.y - b.y);
  };
  let pinch = 0;
  const down = (event) => {
   if (!onScene(event.target)) return;
   pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
   pinch = pointers.size === 2 ? spread() : 0;
  };
  const move = (event) => {
   const last = pointers.get(event.pointerId);
   if (!last) return;
   if (pointers.size === 1) {
    photo.yaw -= (event.clientX - last.x) * TURN.drag;
    photo.pitch += (event.clientY - last.y) * TURN.tilt;
   }
   pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
   if (pointers.size === 2 && pinch) {
    const now = spread();
    photo.distance *= pinch / now;
    pinch = now;
   }
  };
  const up = (event) => {
   pointers.delete(event.pointerId);
   pinch = 0;
  };
  const wheel = (event) => {
   if (!onScene(event.target)) return;
   event.preventDefault();
   photo.distance *= Math.exp(Math.max(-120, Math.min(120, event.deltaY)) * TURN.wheel);
  };
  window.addEventListener("pointerdown", down);
  window.addEventListener("pointermove", move);
  window.addEventListener("pointerup", up);
  window.addEventListener("pointercancel", up);
  window.addEventListener("wheel", wheel, { passive: false });
  return () => {
   window.removeEventListener("pointerdown", down);
   window.removeEventListener("pointermove", move);
   window.removeEventListener("pointerup", up);
   window.removeEventListener("pointercancel", up);
   window.removeEventListener("wheel", wheel);
  };
 }, [on]);

 useEffect(() => leave, [leave]);

 if (!on) return null;
 return (
  <div className="photo">
   {flash > 0 && <div key={flash} className="photo__flash" aria-hidden="true" />}
   <p className="photo__title">
    {PHOTO.title}
    {!touch && <kbd>P</kbd>}
   </p>
   {shot ? (
    <Preview shot={shot} onAgain={forget} />
   ) : (
    <div className="photo__bar">
     <p className="photo__help">
      <span className="help-pill">{touch ? PHOTO.help.touch : PHOTO.help.keys}</span>
     </p>
     <button type="button" className="photo__button photo__button--main" onClick={take}>
      {PHOTO.shoot}
     </button>
     <button type="button" className="photo__button" onClick={leave}>
      {PHOTO.leave}
     </button>
    </div>
   )}
  </div>
 );
}

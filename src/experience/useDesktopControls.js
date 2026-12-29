import { useEffect } from "react";
import { glanceEnd, glanceMove, glanceStart, isSeated } from "./seatCamera";
import { emit, input, queueAction, releaseMovement, ui, zoomBy } from "./state";

const ACTIONS = {
 KeyW: "forward",
 ArrowUp: "forward",
 KeyS: "back",
 ArrowDown: "back",
 KeyA: "left",
 ArrowLeft: "left",
 KeyD: "right",
 ArrowRight: "right",
 Space: "jump",
 ShiftLeft: "run",
 ShiftRight: "run",
 KeyE: "action",
 KeyF: "throw",
};

export function useDesktopControls() {
 useEffect(() => {
  const held = new Map();

  const isTyping = (event) => {
   const target = event.target;
   return (
    target instanceof HTMLElement &&
    (target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName))
   );
  };

  const onKeyDown = (event) => {
   if ((event.key === "+" || event.key === "-") && !isTyping(event) && !event.metaKey && !event.ctrlKey && !ui.open && !isSeated()) return zoomBy(event.key === "+" ? 0.92 : 1 / 0.92);
   const action = ACTIONS[event.code];
   if (!action || isTyping(event) || event.metaKey || event.ctrlKey) return;
   event.preventDefault();
   if (action === "jump") {
    if (!event.repeat) input.jumpQueued = true;
    return;
   }
   if (action === "action") {
    if (!event.repeat) queueAction();
    return;
   }
   if (action === "throw") {
    if (!event.repeat) emit("throw-ball");
    return;
   }
   if (!held.has(action)) held.set(action, new Set());
   held.get(action).add(event.code);
   input.keys[action] = true;
  };

  const onKeyUp = (event) => {
   const action = ACTIONS[event.code];
   if (!action || action === "jump" || action === "action" || action === "throw") return;
   const codes = held.get(action);
   codes?.delete(event.code);
   input.keys[action] = Boolean(codes?.size);
  };

  const reset = () => {
   held.clear();
   releaseMovement();
  };

  const onScene = (target) => target instanceof Element && !target.closest(".modal, .sheet, .overlay, button, a");
  const onWheel = (event) => {
   if (ui.open || !onScene(event.target)) return;
   event.preventDefault();
   if (!isSeated()) zoomBy(Math.exp(Math.max(-120, Math.min(120, event.deltaY)) * 0.0016));
  };
  let pinch = 0;
  const spread = (touches) => Math.hypot(touches[0].clientX - touches[1].clientX, touches[0].clientY - touches[1].clientY);
  const onTouchStart = (event) => {
   pinch = event.touches.length === 2 && [...event.touches].every((touch) => onScene(touch.target)) ? spread(event.touches) : 0;
  };
  const onTouchMove = (event) => {
   if (!pinch || event.touches.length !== 2 || ui.open) return;
   const now = spread(event.touches);
   if (now > 0 && !isSeated()) zoomBy(pinch / now);
   pinch = now;
  };
  const onTouchEnd = () => (pinch = 0);

  const glance = { id: null, x: 0, y: 0 };
  const onPointerDown = (event) => {
   if (!isSeated() || ui.open || glance.id !== null || !onScene(event.target)) return;
   Object.assign(glance, { id: event.pointerId, x: event.clientX, y: event.clientY });
   glanceStart();
  };
  const onPointerMove = (event) => {
   if (event.pointerId !== glance.id) return;
   glanceMove(event.clientX - glance.x, event.clientY - glance.y);
   Object.assign(glance, { x: event.clientX, y: event.clientY });
  };
  const onPointerEnd = (event) => {
   if (event.pointerId !== glance.id) return;
   glance.id = null;
   glanceEnd();
  };

  window.addEventListener("wheel", onWheel, { passive: false });
  window.addEventListener("touchstart", onTouchStart, { passive: true });
  window.addEventListener("touchmove", onTouchMove, { passive: true });
  window.addEventListener("touchend", onTouchEnd);
  window.addEventListener("touchcancel", onTouchEnd);
  window.addEventListener("pointerdown", onPointerDown);
  window.addEventListener("pointermove", onPointerMove);
  window.addEventListener("pointerup", onPointerEnd);
  window.addEventListener("pointercancel", onPointerEnd);
  window.addEventListener("keydown", onKeyDown);
  window.addEventListener("keyup", onKeyUp);
  window.addEventListener("blur", reset);
  return () => {
   window.removeEventListener("wheel", onWheel);
   window.removeEventListener("touchstart", onTouchStart);
   window.removeEventListener("touchmove", onTouchMove);
   window.removeEventListener("touchend", onTouchEnd);
   window.removeEventListener("touchcancel", onTouchEnd);
   window.removeEventListener("pointerdown", onPointerDown);
   window.removeEventListener("pointermove", onPointerMove);
   window.removeEventListener("pointerup", onPointerEnd);
   window.removeEventListener("pointercancel", onPointerEnd);
   window.removeEventListener("keydown", onKeyDown);
   window.removeEventListener("keyup", onKeyUp);
   window.removeEventListener("blur", reset);
  };
 }, []);
}

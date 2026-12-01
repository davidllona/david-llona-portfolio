import { useEffect, useRef } from "react";
import { emit, interactables, player } from "./state";

export const clickable = (onClick) => ({
 onClick: (event) => {
  event.stopPropagation();
  onClick(event);
 },
 onPointerOver: () => {
  document.body.style.cursor = "pointer";
 },
 onPointerOut: () => {
  document.body.style.cursor = "";
 },
});

export const read = (value) => (typeof value === "function" ? value() : value);
export const distanceTo = (entry) => {
 const at = read(entry.position);
 return Math.hypot(player.position.x - at.x, player.position.z - at.z);
};

export function useInteractable(definition) {
 const entry = useRef(definition);
 entry.current = definition;

 useEffect(() => {
  const live = new Proxy({}, { get: (_, key) => entry.current[key] });
  interactables.add(live);
  return () => interactables.delete(live);
 }, []);

 return clickable(() => {
  const current = entry.current;
  if (current.enabled && !current.enabled()) return;
  if (current.anywhere || distanceTo(current) <= current.radius * 1.6) {
   current.action();
   emit("interact", {});
  }
  else {
   const at = read(current.position);
   emit("toast", { text: "Acércate para usarlo", at: { x: at.x, y: (at.y ?? 0) + (current.height ?? 2.3), z: at.z } });
  }
 });
}

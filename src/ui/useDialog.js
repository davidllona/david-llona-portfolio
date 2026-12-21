import { useEffect } from "react";
import { emit, releaseMovement, ui } from "../experience/state";
import { useMenuKeys } from "./useMenuKeys";

export function useDialog(container, onClose, keys) {
 useEffect(() => {
  releaseMovement();
  ui.open += 1;
  emit("sound", { id: "ui-open" });
  const previous = document.activeElement;
  const onKey = (event) => event.key === "Escape" && onClose();
  window.addEventListener("keydown", onKey);
  return () => {
   ui.open -= 1;
   emit("sound", { id: "ui-close" });
   window.removeEventListener("keydown", onKey);
   previous?.focus?.();
  };
 }, [onClose]);
 useMenuKeys(container, keys);
}

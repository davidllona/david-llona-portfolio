import { useLayoutEffect, useRef } from "react";

const MIN = 0.8, MIN2 = 0.55;

export function FitTitle({ className, children }) {
 const ref = useRef(null);
 useLayoutEffect(() => {
  const el = ref.current;
  if (!el) return;
  const fit = () => {
   el.style.fontSize = "";
   el.style.whiteSpace = "nowrap";
   el.removeAttribute("data-lines");
   const base = parseFloat(getComputedStyle(el).fontSize);
   const fits = () => el.scrollWidth <= el.clientWidth + 0.5;
   let size = base;
   const set = (px) => {
    size = px;
    el.style.fontSize = `${px}px`;
   };
   while (!fits() && size > base * MIN) set(size - 1);
   if (fits()) return;
   el.style.whiteSpace = "normal";
   el.setAttribute("data-lines", "2");
   const lineHeight = () => parseFloat(getComputedStyle(el).lineHeight) || size * 1.05;
   const twoLines = () => fits() && el.offsetHeight <= lineHeight() * 2 + 2;
   set(base);
   while (!twoLines() && size > base * MIN2) set(size - 1);
   while (!twoLines() && size > 12) set(size - 1);
  };
  fit();
  let frame = 0;
  const again = () => {
   cancelAnimationFrame(frame);
   frame = requestAnimationFrame(fit);
  };
  document.fonts?.ready.then(again);
  const watch = new ResizeObserver(again);
  watch.observe(el.parentElement);
  return () => {
   cancelAnimationFrame(frame);
   watch.disconnect();
  };
 }, [children]);
 return (
  <h2 ref={ref} className={className} data-fit-title="">
   {children}
  </h2>
 );
}

import { useEffect, useRef } from "react";
import { events } from "../experience/state";

export function Flash() {
 const element = useRef(null);

 useEffect(() => {
  const onFlash = () => {
   const node = element.current;
   node.classList.remove("flash--on");
   void node.offsetWidth;
   node.classList.add("flash--on");
  };
  events.addEventListener("flash", onFlash);
  return () => events.removeEventListener("flash", onFlash);
 }, []);

 return <div ref={element} className="flash" aria-hidden="true" />;
}

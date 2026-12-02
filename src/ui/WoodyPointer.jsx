import { useEffect, useRef } from "react";
import * as THREE from "three";
import { player, rig, ui, view, woody } from "../experience/state";

const EDGE = { side: 44, top: 96, bottom: 56 };
const point = new THREE.Vector3();

function place(marker, arrow) {
 const camera = view.camera;
 const shown = camera && woody.guideTo && !player.hidden && !ui.open && rig.intro === 0;
 if (!shown) return marker.classList.remove("woody-pointer--on");
 point.set(woody.position.x, woody.position.y + 0.5, woody.position.z).project(camera);
 const behind = point.z > 1;
 if (!behind && Math.abs(point.x) < 0.96 && Math.abs(point.y) < 0.94) return marker.classList.remove("woody-pointer--on");
 const width = window.innerWidth, height = window.innerHeight;
 // Detrás de la cámara la proyección sale invertida
 const dx = (behind ? -point.x : point.x) * (width / 2);
 const dy = (behind ? point.y : -point.y) * (height / 2);
 const centreY = (EDGE.top - EDGE.bottom) / 2;
 const reachX = width / 2 - EDGE.side, reachY = (height - EDGE.top - EDGE.bottom) / 2;
 const scale = Math.min(reachX / Math.abs(dx || 1e-6), reachY / Math.abs(dy - centreY || 1e-6), 1);
 const x = width / 2 + dx * scale, y = height / 2 + centreY + (dy - centreY) * scale;
 marker.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`;
 arrow.style.transform = `rotate(${Math.atan2(dy - centreY, dx).toFixed(3)}rad)`;
 marker.classList.add("woody-pointer--on");
}

export function WoodyPointer() {
 const marker = useRef(null);
 const arrow = useRef(null);
 useEffect(() => {
  let frame = 0;
  const tick = () => {
   place(marker.current, arrow.current);
   frame = requestAnimationFrame(tick);
  };
  tick();
  return () => cancelAnimationFrame(frame);
 }, []);
 return (
  <div ref={marker} className="woody-pointer" aria-hidden="true">
   <span ref={arrow} className="woody-pointer__arrow" />
   <svg className="woody-pointer__paw" viewBox="0 0 24 24">
    <ellipse cx="12" cy="15.5" rx="4.6" ry="3.8" />
    <ellipse cx="5.6" cy="10.6" rx="1.9" ry="2.5" />
    <ellipse cx="9.6" cy="6.6" rx="1.9" ry="2.6" />
    <ellipse cx="14.4" cy="6.6" rx="1.9" ry="2.6" />
    <ellipse cx="18.4" cy="10.6" rx="1.9" ry="2.5" />
   </svg>
  </div>
 );
}

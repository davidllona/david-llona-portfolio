import { useState } from "react";
import { CHASE } from "../worlds/cosmic/circuit/chase";
import { CAR } from "../worlds/cosmic/circuit/physics";

// Solo en desarrollo, con ?debug=coche: lo importante del coche y de la cámara en caliente, para afinarlo probando
const KNOBS = [
 { label: "Potencia (W)", from: CAR, key: "power", min: 100000, max: 500000, step: 10000 },
 { label: "Empuje al salir (N)", from: CAR, key: "launch", min: 4000, max: 16000, step: 250 },
 { label: "Agarre delante", from: CAR.grip, key: "front", min: 0.5, max: 1.6, step: 0.01 },
 { label: "Agarre detrás", from: CAR.grip, key: "rear", min: 0.5, max: 1.6, step: 0.01 },
 { label: "Freno de mano", from: CAR, key: "handbrake", min: 0, max: 30, step: 0.5 },
 { label: "Trasera suelta al derrapar", from: CAR.drift, key: "grip", min: 0.05, max: 0.8, step: 0.01 },
 { label: "Muelles", from: CAR.suspension, key: "stiffness", min: 10, max: 120, step: 1 },
 { label: "Amortiguación", from: CAR.suspension, key: "compression", min: 0.5, max: 16, step: 0.1 },
 { label: "Rebote", from: CAR.suspension, key: "relaxation", min: 0.5, max: 16, step: 0.1 },
 { label: "Peso (kg)", from: CAR, key: "mass", min: 500, max: 2000, step: 10 },
 { label: "Cámara: detrás", from: CHASE, key: "back", min: 2.5, max: 8, step: 0.1 },
 { label: "Cámara: altura", from: CHASE, key: "high", min: 0.8, max: 3.5, step: 0.05 },
 { label: "Cámara: campo de visión", from: CHASE, key: "fov", min: 35, max: 80, step: 1 },
];

const values = () => ({ grip: CAR.grip, power: CAR.power, launch: CAR.launch, handbrake: CAR.handbrake, drift: { grip: CAR.drift.grip }, suspension: CAR.suspension, mass: CAR.mass, camera: { back: CHASE.back, high: CHASE.high, fov: CHASE.fov } });

export default function CarTuner() {
 const [, redraw] = useState(0);
 const [copied, setCopied] = useState(false);
 const change = (knob, value) => {
  knob.from[knob.key] = value;
  window.__world.circuit?.sim.tune();
  redraw((n) => n + 1);
 };
 return (
  <form className="car-tuner" onSubmit={(event) => event.preventDefault()}>
   <b>Ajustes del coche</b>
   {KNOBS.map((knob) => (
    <label key={knob.label}>
     <span>
      {knob.label} <em>{knob.from[knob.key]}</em>
     </span>
     <input type="range" min={knob.min} max={knob.max} step={knob.step} value={knob.from[knob.key]} onChange={(event) => change(knob, Number(event.target.value))} />
    </label>
   ))}
   <button
    type="button"
    onClick={() =>
     navigator.clipboard.writeText(JSON.stringify(values(), null, 1)).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
     })
    }
   >
    {copied ? "Copiado" : "Copiar valores"}
   </button>
  </form>
 );
}

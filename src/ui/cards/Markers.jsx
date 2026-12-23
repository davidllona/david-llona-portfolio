const STEP = { width: 82, height: 48, gap: 27 };
export function FlowSketch({ steps, color = "#c97a36", label }) {
 const left = (300 - steps.length * STEP.width - (steps.length - 1) * STEP.gap) / 2;
 return (
  <svg className="marker marker--flow" role="img" aria-label={`Cómo funciona ${label}: ${steps.join(", luego ")}`} viewBox="0 0 300 150">
   <rect width="300" height="150" fill="#fffdf7" />
   {steps.map((step, i) => {
    const x = left + i * (STEP.width + STEP.gap);
    const words = step.split(" ");
    const lines = words.length > 1 && step.length > 10 ? [words.slice(0, Math.ceil(words.length / 2)).join(" "), words.slice(Math.ceil(words.length / 2)).join(" ")] : [step];
    return (
     <g key={step}>
      <rect x={x} y={51} width={STEP.width} height={STEP.height} rx="9" fill={i === steps.length - 1 ? color : "#ffffff"} fillOpacity={i === steps.length - 1 ? 0.22 : 1} stroke="#3a2416" strokeWidth="2.4" />
      <text x={x + STEP.width / 2} y={75 - (lines.length - 1) * 7} textAnchor="middle" dominantBaseline="middle" fontFamily="Nunito, sans-serif" fontWeight="800" fontSize="12.5" fill="#3a2416">
       {lines.map((line, n) => (
        <tspan key={line} x={x + STEP.width / 2} dy={n ? 14 : 0}>
         {line}
        </tspan>
       ))}
      </text>
      {i < steps.length - 1 && <path d={`M${x + STEP.width + 4} 75h${STEP.gap - 10}m-6 -5l6 5-6 5`} fill="none" stroke={color} strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />}
     </g>
    );
   })}
  </svg>
 );
}

const GEAR = "M44 4h8l3 12 9 4 11-6 6 6-6 11 4 9 12 3v8l-12 3-4 9 6 11-6 6-11-6-9 4-3 12h-8l-3-12-9-4-11 6-6-6 6-11-4-9-12-3v-8l12-3 4-9-6-11 6-6 11 6 9-4z";
const SHAPES = {
 dog: (
  <g transform="translate(55,22)">
   <ellipse cx="62" cy="80" rx="46" ry="26" />
   <circle cx="104" cy="44" r="20" />
   <path d="M96 28l6-20 10 18z" />
   <path d="M112 30l12-14 2 22z" />
   <rect x="24" y="92" width="10" height="24" rx="4" />
   <rect x="84" y="92" width="10" height="24" rx="4" />
   <path className="marker__tail" d="M16 72q-18-6-16-26" stroke="#3a2f4a" strokeWidth="8" fill="none" strokeLinecap="round" />
  </g>
 ),
 gear: (
  <g transform="translate(67,22)">
   <g className="marker__spin">
    <path d={GEAR} />
    <circle cx="48" cy="48" r="16" fill="#dcd3c0" />
   </g>
  </g>
 ),
 map: (
  <g transform="translate(55,28)">
   <path d="M0 14l40-14 40 14 40-14v84l-40 14-40-14-40 14z" />
   <path d="M40 0v84M80 14v84" stroke="#dcd3c0" strokeWidth="3" fill="none" />
   <path className="marker__route" d="M14 70q20-30 46-24" stroke="#dcd3c0" strokeWidth="3" strokeDasharray="5 5" fill="none" />
   <circle className="marker__hop" cx="60" cy="46" r="7" fill="#dcd3c0" />
  </g>
 ),
 clock: (
  <g transform="translate(65,20)">
   <circle cx="50" cy="50" r="48" />
   <circle cx="50" cy="50" r="37" fill="#dcd3c0" />
   <path className="marker__hand marker__hand--hours" d="M50 50l18 10" stroke="#3a2f4a" strokeWidth="7" fill="none" strokeLinecap="round" />
   <path className="marker__hand" d="M50 50v-28" stroke="#3a2f4a" strokeWidth="5" fill="none" strokeLinecap="round" />
  </g>
 ),
 star: (
  <g transform="translate(63,18)">
   <path className="marker__twinkle" d="M52 2l12 32 34 3-26 22 8 34-28-19-28 19 8-34-26-22 34-3z" />
  </g>
 ),
 home: (
  <g transform="translate(57,20)">
   <path d="M4 52L58 6l54 46v8H94v40H22V60H4z" />
   <rect x="48" y="66" width="20" height="34" rx="3" fill="#dcd3c0" />
   <rect className="marker__window" x="26" y="58" width="14" height="14" rx="2" fill="#ffc24a" />
   <circle className="marker__smoke" cx="90" cy="10" r="6" />
   <circle className="marker__smoke marker__smoke--late" cx="90" cy="10" r="5" />
  </g>
 ),
};
export function Silhouette({ drawing = "star", label }) {
 return (
  <svg className={`marker marker--${drawing}`} role="img" aria-label={label ? `Dibujo: ${label}` : "Dibujo"} viewBox="0 0 230 140" preserveAspectRatio="xMidYMid slice">
   <rect width="230" height="140" fill="#dcd3c0" />
   <rect width="230" height="77" fill="#cfc4ad" />
   <g fill="#3a2f4a">{SHAPES[drawing] ?? SHAPES.star}</g>
  </svg>
 );
}

// Un apunte a tinta en la esquina del papel, para las cartas que aún no tienen fotos: no ocupa el sitio de ninguna
const DOODLES = {
 map: (
  <>
   <circle cx="60" cy="60" r="44" />
   <circle cx="60" cy="60" r="36" strokeDasharray="2 7" />
   <path d="M60 10l9 41 41 9-41 9-9 41-9-41-41-9 41-9z" />
   <path d="M60 28l6 26-6 6-6-6z" fill="currentColor" />
   <path d="M35 35l18 18M85 35l-18 18M35 85l18-18M85 85l-18-18" />
   <path d="M55 6v-5l10 5v-5" strokeWidth="2.4" />
  </>
 ),
 star: (
  <>
   <path d="M14 86l24-30 30 8 18-34 22 14" strokeDasharray="3 5" />
   <path d="M68 64l14 34" strokeDasharray="3 5" />
   {[[14, 86, 4], [38, 56, 5.5], [68, 64, 4.5], [86, 30, 6.5], [108, 44, 4], [82, 98, 4]].map(([x, y, r]) => (
    <path key={`${x}-${y}`} d={`M${x} ${y - r * 1.9}l${r * 0.5} ${r * 1.4} ${r * 1.4} ${r * 0.5}-${r * 1.4} ${r * 0.5}-${r * 0.5} ${r * 1.4}-${r * 0.5}-${r * 1.4}-${r * 1.4}-${r * 0.5} ${r * 1.4}-${r * 0.5}z`} fill="currentColor" strokeWidth="1" />
   ))}
   <path d="M24 22l2 5 5 2-5 2-2 5-2-5-5-2 5-2zM104 82l1.5 4 4 1.5-4 1.5-1.5 4-1.5-4-4-1.5 4-1.5z" strokeWidth="1.4" />
  </>
 ),
};
export const Doodle = ({ drawing }) =>
 DOODLES[drawing] ? (
  <svg className="colgante__doodle" aria-hidden="true" width="96" height="96" viewBox="0 0 120 120" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
   {DOODLES[drawing]}
  </svg>
 ) : null;

export function PhoneSketch({ label }) {
 return (
  <svg className="marker" role="img" aria-label={label ? `Pantalla de ${label}, esbozada` : "Pantalla esbozada"} viewBox="0 0 150 250" preserveAspectRatio="none">
   <rect x="21" y="25" width="67.5" height="17.5" rx="4" fill="#d8ff6a" />
   {[75, 97.5, 120, 142.5, 165].map((y, i) => (
    <rect key={y} x="21" y={y} width={i % 2 ? 72 : 108} height="8.75" rx="3" fill="#5ff2d6" opacity="0.6" />
   ))}
   <rect x="21" y="205" width="108" height="20" rx="10" fill="#ff7ad9" />
  </svg>
 );
}

// Los nombres van en la leyenda: en 3D se pisarían con el paso siguiente
const STAIR = { run: 88, base: 16, rise: 16 };
export function Process3D({ steps, label }) {
 return (
  <div className="proceso">
   <div className="proceso__view" role="img" aria-label={`${label}: una escalera de ${steps.length} pasos`}>
    <div className="proceso__stage">
     {steps.map(([name], i) => (
      <div key={name} className="proceso__step" style={{ "--i": i, "--x": "0px", "--y": `${((steps.length - 1) / 2 - i) * STAIR.run}px`, "--h": `${STAIR.base + i * STAIR.rise}px` }}>
       <span className="proceso__top">
        <span className="proceso__num">{i + 1}</span>
       </span>
       <span className="proceso__side proceso__side--front" />
       <span className="proceso__side proceso__side--right" />
      </div>
     ))}
    </div>
   </div>
   <ol className="proceso__legend">
    {steps.map(([name, detail], i) => (
     <li key={name} style={{ "--i": i }}>
      <b>
       {i + 1}. {name}
      </b>
      <small>{detail}</small>
     </li>
    ))}
   </ol>
  </div>
 );
}

const TICKS = Array.from({ length: 12 }, (_, i) => i * 30);
export function ClockScene({ label, turn = 0 }) {
 return (
  <svg className="reloj" role="img" aria-label={`Dibujo: ${label}`} viewBox="0 0 300 560">
   <g fill="#8a6418" stroke="#4a3208" strokeWidth="3">
    <g transform="translate(0 296) scale(1.15)">
     <g className="marker__spin">
      <path d={GEAR} />
      <circle cx="48" cy="48" r="14" fill="#2a2238" />
     </g>
    </g>
    <g transform="translate(206 372) scale(0.9)">
     <g className="marker__spin reloj__back">
      <path d={GEAR} />
      <circle cx="48" cy="48" r="12" fill="#2a2238" />
     </g>
    </g>
   </g>
   <g className="reloj__pendulum">
    <path d="M150 262V440" stroke="#151020" strokeWidth="6" strokeLinecap="round" />
    <circle cx="150" cy="458" r="26" fill="#c8901f" stroke="#6b4a0c" strokeWidth="4" />
   </g>
   <circle cx="150" cy="150" r="122" fill="#151020" />
   <circle cx="150" cy="150" r="104" fill="#f4ecda" stroke="#6a3fa0" strokeWidth="3" />
   {TICKS.map((angle) => (
    <path key={angle} d="M150 56v14" stroke="#2b2340" strokeWidth={angle % 90 ? 3 : 6} strokeLinecap="round" transform={`rotate(${angle} 150 150)`} />
   ))}
   <g className="reloj__agujas" style={{ transform: `rotate(${turn * 360}deg)` }}>
    <path className="marker__hand marker__hand--hours reloj__hour" d="M150 150V98" stroke="#2b2340" strokeWidth="9" strokeLinecap="round" />
    <path className="marker__hand" d="M150 150V72" stroke="#6a3fa0" strokeWidth="5" strokeLinecap="round" />
   </g>
   <circle cx="150" cy="150" r="9" fill="#c8901f" stroke="#6b4a0c" strokeWidth="3" />
  </svg>
 );
}

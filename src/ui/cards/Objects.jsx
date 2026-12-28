import { useEffect, useMemo, useState } from "react";
import { emit } from "../../experience/state";
import { ClockScene, Doodle, FlowSketch, PhoneSketch, Process3D, Silhouette } from "./Markers";
import { Arrow, ChipLink, CloseButton, CopyButton, MainAction, Picture, SideAction, StoreLinks } from "./Parts";
import { FitTitle } from "./FitTitle";

const titleClass = (title = "") => `modal__title${title.length > 16 ? " modal__title--largo" : title.length > 8 ? " modal__title--medio" : ""}`;
const Paragraphs = ({ list }) =>
 list?.map((paragraph) => (
  <p key={paragraph} className="modal__text">
   {paragraph}
  </p>
 )) ?? null;
// En escritorio el detalle del hito abierto va en una nota bajo el reloj («aside»): dentro de la lista la hoja no cabía sin encogerse
const Timeline = ({ items, open, onOpen, aside = false }) =>
 items ? (
  <ol className={`modal__timeline${onOpen ? " modal__timeline--plegada" : ""}`}>
   {items.map(({ when, name, what, tools }, i) => {
    const shown = !onOpen || i === open;
    const inline = shown && !aside;
    const heading = (
     <>
      {when && <small className="modal__periodo">{when}</small>}
      <b>{name}</b>
     </>
    );
    return (
     <li key={name} className={onOpen && shown ? "is-abierto" : undefined} style={{ "--i": i }}>
      {onOpen ? (
       <button type="button" className="modal__hito" aria-expanded={shown} onClick={() => onOpen(i)}>
        {heading}
       </button>
      ) : (
       heading
      )}
      <span hidden={!inline}>{what}</span>
      {tools && (
       <ul className="modal__tools" aria-label="Herramientas" hidden={!inline}>
        {tools.map((tool) => (
         <li key={tool}>{tool}</li>
        ))}
       </ul>
      )}
     </li>
    );
   })}
  </ol>
 ) : null;
const MilestoneNote = ({ item }) => (
 <div className="colgante__hito" aria-live="polite">
  <span className="colgante__pin colgante__pin--mid" aria-hidden="true" />
  <p key={item.name}>{item.what}</p>
  <ul className="modal__tools" aria-label="Herramientas">
   {item.tools.map((tool) => (
    <li key={tool}>{tool}</li>
   ))}
  </ul>
 </div>
);
const Toolbox = ({ groups, title }) =>
 groups ? (
  <section className="toolbox" aria-label={title}>
   <p className="toolbox__title">{title}</p>
   <dl className="toolbox__groups">
    {groups.map(({ group, tools }, i) => (
     <div key={group} className="toolbox__group" style={{ "--i": i }}>
      <dt>{group}</dt>
      <dd>
       {tools.map((tool) => (
        <span key={tool}>{tool}</span>
       ))}
      </dd>
     </div>
    ))}
   </dl>
  </section>
 ) : null;
// En «Mi historia» manda el texto: de la caja de herramientas quedan a la vista las categorías y cada una se despliega
const FoldedToolbox = ({ groups, title }) => (
 <section className="toolbox toolbox--plegada" aria-label={title}>
  <p className="toolbox__title">{title}</p>
  <ul className="toolbox__folds">
   {groups.map(({ group, tools }) => (
    <li key={group}>
     <details name="caja-de-herramientas">
      <summary>{group}</summary>
      <p>{tools.join(" · ")}</p>
     </details>
    </li>
   ))}
  </ul>
 </section>
);
const Features = ({ list, label = "Qué hace" }) =>
 list ? (
  <ul className="maquina__features" aria-label={label}>
   {list.map((feature, i) => (
    <li key={feature} style={{ "--i": i }}>
     {feature}
    </li>
   ))}
  </ul>
 ) : null;
const Ranking = ({ rows, empty }) =>
 rows ? (
  rows.length ? (
   <ol className="card__ranking">
    {rows.map((row, i) => (
     <li key={`${i}-${row.name}`} className={row.mine ? "card__mine" : undefined}>
      <b>{i + 1}</b>
      <span>{row.name}</span>
      <em>{row.score}</em>
     </li>
    ))}
   </ol>
  ) : (
   <p className="modal__text">{empty}</p>
  )
 ) : null;

function Planks({ width }) {
 const lines = useMemo(() => {
  const noise = (i) => {
   const v = Math.sin(i * 127.1 + 311.7) * 43758.5453;
   return v - Math.floor(v);
  };
  const out = [];
  for (let plank = 0; plank < 34; plank++) {
   const top = plank * 48;
   for (let k = 0; k < 3; k++) {
    const y = top + 6 + k * 13.5 + noise(plank * 7 + k) * 3;
    const points = Array.from({ length: Math.ceil(width / 40) + 2 }, (_, i) => `${i * 40},${(y + noise(plank * 31 + k * 13 + i) * 3).toFixed(1)}`).join(" ");
    out.push(<polyline key={`v${plank}-${k}`} points={points} fill="none" stroke="#8a5a2b" strokeWidth="1" opacity="0.16" />);
   }
   out.push(<rect key={`j${plank}`} x="0" y={top + 46} width={width} height="2" fill="#c9a66d" opacity="0.55" />);
   out.push(<circle key={`a${plank}`} cx="14" cy={top + 24} r="2.6" fill="#6b4220" opacity="0.55" />, <circle key={`b${plank}`} cx={width - 20} cy={top + 24} r="2.6" fill="#6b4220" opacity="0.55" />);
  }
  return out;
 }, [width]);
 return (
  <svg className="cartel__planks" aria-hidden="true" width={width} height={34 * 48} viewBox={`0 0 ${width} ${34 * 48}`}>
   {lines}
  </svg>
 );
}
const Paper = ({ className, pins, fold, children }) => (
 <div className={`cartel__paper ${className}`}>
  <div className="cartel__sheet">
   <div className="cartel__shot">{children}</div>
   {fold && <span className="cartel__fold" aria-hidden="true" />}
  </div>
  {pins === 1 ? <span className="cartel__pin cartel__pin--mid" aria-hidden="true" /> : [<span key="a" className="cartel__pin cartel__pin--left" aria-hidden="true" />, <span key="b" className="cartel__pin cartel__pin--right" aria-hidden="true" />]}
 </div>
);
const Visual = ({ visual, title, color }) => (visual.kind === "image" ? <Picture src={visual.src} alt={visual.alt} /> : <FlowSketch steps={visual.steps} color={color} label={title} />);
const PAPER_PLACES = [["cartel__paper--top", 1], ["cartel__paper--bottom", 2]];
export function WoodSign({ content, close, act, mobile }) {
 const papers = content.visuals ?? [];
 return (
  <div className={`cartel${papers.length ? "" : " cartel--solo"}${content.wide ? " cartel--ancho" : ""}`}>
   <div className="cartel__face">
    <Planks width={mobile ? 306 : papers.length || content.wide ? 836 : 596} />
   </div>
   {["tl", "tr", "bl", "br"].map((corner) => (
    <span key={corner} className={`cartel__screw cartel__screw--${corner}`} aria-hidden="true" />
   ))}
   <CloseButton className="cartel__close" close={close} />
   <div className="cartel__in">
    {papers.length > 0 && (
     <div className="cartel__papers">
      {papers.map((visual, i) => (
       <Paper key={visual.src ?? visual.kind} className={PAPER_PLACES[i][0]} pins={PAPER_PLACES[i][1]} fold={i === 1}>
        <Visual visual={visual} title={content.title} color={content.color} />
       </Paper>
      ))}
     </div>
    )}
    <div className="cartel__text">
     {(content.eyebrow || content.badge) && (
      <div className="cartel__top">
       {content.browse ? (
        <span className="cartel__browse">
         <button type="button" aria-label="Proyecto anterior" title="Proyecto anterior (←)" onClick={() => act.browse(-1)}>
          <Arrow back />
         </button>
         <span className="modal__eyebrow">{content.eyebrow}</span>
         <button type="button" aria-label="Proyecto siguiente" title="Proyecto siguiente (→)" onClick={() => act.browse(1)}>
          <Arrow />
         </button>
        </span>
       ) : (
        content.eyebrow && <span className="modal__eyebrow">{content.eyebrow}</span>
       )}
       {content.badge && <span className="cartel__badge">{content.badge}</span>}
      </div>
     )}
     <FitTitle className="modal__title">{content.title}</FitTitle>
     {content.tagline && <p className="cartel__tagline">{content.tagline}</p>}
     {(content.tagline || content.rows) && <span className="cartel__rule" aria-hidden="true" />}
     <Paragraphs list={content.paragraphs} />
     {content.role && (
      <p className="modal__text cartel__role">
       <b>Mi papel:</b> {content.role}
      </p>
     )}
     <Timeline items={content.timeline} />
     <Toolbox groups={content.toolbox} title={content.toolboxTitle} />
     <Ranking rows={content.rows} empty={content.rowsEmpty} />
     {content.body}
     {content.tags && (
      <ul className="modal__tags" aria-label="Tecnologías">
       {content.tags.map((tag) => (
        <li key={tag}>{tag}</li>
       ))}
      </ul>
     )}
     {content.links && (
      <ul className="modal__tags cartel__links">
       {content.links.map((link) => (
        <li key={link.href}>
         <ChipLink link={link} />
        </li>
       ))}
      </ul>
     )}
     <div className="cartel__actions">
      <MainAction content={content} act={act} />
      <SideAction content={content} act={act} />
     </div>
    </div>
   </div>
  </div>
 );
}

const POLAROIDS = ["top", "bottom", "third"];
const Polaroid = ({ className, pins, photo, drawing, caption, label }) => (
 <div className={`colgante__polaroid ${className}`}>
  <div className="colgante__print">
   <div className="colgante__photo">
    <Picture src={photo?.src} alt={photo?.alt ?? caption ?? label}>
     <Silhouette drawing={drawing} label={label} />
    </Picture>
   </div>
   {caption && <p className="colgante__caption">{caption}</p>}
  </div>
  {pins === 1 ? <span className="colgante__pin colgante__pin--mid" aria-hidden="true" /> : [<span key="a" className="colgante__pin colgante__pin--left" aria-hidden="true" />, <span key="b" className="colgante__pin colgante__pin--right" aria-hidden="true" />]}
 </div>
);
export function HangingSign({ content, close, act, mobile }) {
 const photos = Boolean(content.images);
 const solo = !photos && !content.steps && !content.scene && !content.toolbox;
 const [milestone, setMilestone] = useState(0);
 useEffect(() => {
  if (content.timeline) emit("milestone", { index: milestone });
 }, [content.timeline, milestone]);
 return (
  <div className={`colgante${solo ? " colgante--solo" : ""}${content.portrait ? " colgante--retratos" : ""}${content.images?.length === 3 ? " colgante--trio" : ""}${content.toolbox ? " colgante--historia" : ""}`}>
   {mobile ? (
    <svg className="colgante__hook" aria-hidden="true" width="120" height="70" viewBox="0 0 120 70">
     <path d="M60 0v20q0 14 14 14q12 0 12-12q0-10-10-10q-8 0-8 8" fill="none" stroke="#151020" strokeWidth="7" strokeLinecap="round" />
     <path d="M44 34l-8 36M76 34l8 36" stroke="#3a3048" strokeWidth="4" fill="none" />
    </svg>
   ) : (
    <svg className="colgante__arm" aria-hidden="true" width="1000" height="200" viewBox="0 0 1000 200">
     <path d="M30 200V60q0-30 30-30h880" fill="none" stroke="#151020" strokeWidth="16" strokeLinecap="round" />
     <path d="M60 30q-10 40 30 50q30 4 30-20q0-18-18-18q-14 0-14 14" fill="none" stroke="#151020" strokeWidth="8" strokeLinecap="round" />
     <path d="M940 30q22 0 22 22q0 18-16 18q-12 0-12-12" fill="none" stroke="#151020" strokeWidth="8" strokeLinecap="round" />
     <path d="M300 30q-20 24 0 40M700 30q20 24 0 40" fill="none" stroke="#151020" strokeWidth="6" strokeLinecap="round" />
     <g stroke="#3a3048" strokeWidth="5" fill="none">
      <path d="M230 34l-6 100" />
      <path d="M770 34l10 96" />
     </g>
     <g transform="translate(860,30)">
      <path d="M0 0v28" stroke="#151020" strokeWidth="4" />
      <path d="M-16 28h32l-6 44h-20z" fill="#2a2238" stroke="#151020" strokeWidth="3" />
      <rect className="colgante__flame" x="-9" y="36" width="18" height="28" fill="#ffc24a" />
      <circle cx="0" cy="50" r="70" fill="#ffb347" opacity="0.18" />
     </g>
    </svg>
   )}
   <div className="colgante__board">
    <div className="colgante__wood" aria-hidden="true" />
    <div className="colgante__glow" aria-hidden="true" />
    <div className="colgante__tape" aria-hidden="true" />
    {content.gear && (
     <div className="colgante__gear">
      <svg role="img" aria-label={`Engranaje ${content.gear.replace("/", " de ")}`} width="96" height="96" viewBox="0 0 96 96">
       <g fill="#c8901f" stroke="#6b4a0c" strokeWidth="3">
        <path d="M44 4h8l3 12 9 4 11-6 6 6-6 11 4 9 12 3v8l-12 3-4 9 6 11-6 6-11-6-9 4-3 12h-8l-3-12-9-4-11 6-6-6 6-11-4-9-12-3v-8l12-3 4-9-6-11 6-6 11 6 9-4z" />
       </g>
       <circle cx="48" cy="48" r="20" fill="#f4ecda" stroke="#6b4a0c" strokeWidth="3" />
       <text x="48" y="54" textAnchor="middle" fontFamily="Mystery Quest" fontSize="18" fill="#2b2340">
        {content.gear}
       </text>
      </svg>
     </div>
    )}
    {["tl", "tr", "bl", "br"].map((corner) => (
     <span key={corner} className={`colgante__nail colgante__nail--${corner}`} aria-hidden="true" />
    ))}
    <CloseButton className="colgante__close" close={close} />
    <div className="colgante__in">
     {content.steps && (
      <div className="colgante__photos colgante__photos--esquema">
       <Process3D steps={content.steps} label={content.title} />
      </div>
     )}
     {content.scene === "reloj" && (
      <div className="colgante__photos colgante__photos--escena">
       <ClockScene label={content.title} turn={milestone} />
       {content.timeline && !mobile && <MilestoneNote item={content.timeline[milestone]} />}
      </div>
     )}
     {photos && !content.toolbox && (
      <div className="colgante__photos">
       {content.images.map((photo, i) => (
        <Polaroid key={POLAROIDS[i]} className={`colgante__polaroid--${POLAROIDS[i]}`} pins={i % 2 ? 2 : 1} photo={photo} drawing={content.drawing} caption={content.captions?.[i]} label={content.title} />
       ))}
      </div>
     )}
     <div className="colgante__paper">
      <div className="colgante__torn" aria-hidden="true" />
      <span className="colgante__pin colgante__pin--paper" aria-hidden="true" />
      <div className="colgante__text">
       {content.eyebrow && <p className="modal__eyebrow">{content.eyebrow}</p>}
       <FitTitle className={titleClass(content.title)}>{content.title}</FitTitle>
       {content.subtitle && <p className="colgante__subtitle">{content.subtitle}</p>}
       <Paragraphs list={content.paragraphs} />
       {content.note && <p className="modal__text colgante__note">{content.note}</p>}
       <Timeline items={content.timeline} open={milestone} onOpen={setMilestone} aside={!mobile} />
       {content.tags && <p className="colgante__tags">{content.tags.join(" · ")}</p>}
       <div className="colgante__actions">
        <MainAction content={content} act={act} />
        <SideAction content={content} act={act} />
       </div>
       {solo && <Doodle drawing={content.drawing} />}
      </div>
     </div>
     {content.toolbox && (
      <div className="colgante__photos colgante__photos--ficha">
       <div className="colgante__ficha">
        <span className="colgante__pin colgante__pin--mid" aria-hidden="true" />
        <FoldedToolbox groups={content.toolbox} title={content.toolboxTitle} />
       </div>
      </div>
     )}
    </div>
   </div>
  </div>
 );
}

const HoloPhone = ({ className, src, video, label }) => (
 <div className={`maquina__phone ${className}`}>
  <div className="maquina__cone" aria-hidden="true" />
  <div className="maquina__glass">
   {video ? (
    <video className="marker" src={video} muted loop playsInline autoPlay preload="metadata" />
   ) : (
    <Picture src={src} alt={`${label}, captura`}>
     <PhoneSketch label={label} />
    </Picture>
   )}
   <div className="maquina__lines" aria-hidden="true" />
  </div>
  <div className="maquina__emitter" aria-hidden="true" />
 </div>
);
const HoloScreen = ({ className, shot }) => (
 <div className={`maquina__holo ${className}`}>
  <div className="maquina__cone" aria-hidden="true" />
  <div className="maquina__glass" style={{ aspectRatio: shot.ratio }}>
   <img className="marker" src={shot.src} alt={shot.alt} />
   <div className="maquina__lines" aria-hidden="true" />
  </div>
  <div className="maquina__emitter" aria-hidden="true" />
 </div>
);
const SHOT_PLACES = [["maquina__holo--solo"], ["maquina__holo--top", "maquina__holo--bottom"]];
const BUBBLES = [
 [18, 40, 3],
 [25, 74, 4],
 [32, 108, 5],
 [39, 142, 3],
 [24, 176, 4],
 [31, 210, 5],
 [38, 244, 3],
 [23, 278, 4],
 [30, 312, 5],
];
export function LabMachine({ content, close, act }) {
 const phones = Boolean(content.images);
 const shots = content.images?.filter(Boolean) ?? [];
 return (
  <div className={`maquina${phones ? "" : " maquina--solo"}`}>
   <div className="maquina__dome" aria-hidden="true" />
   <div className="maquina__mast" aria-hidden="true" />
   <div className="maquina__ball" aria-hidden="true" />
   <div className="maquina__tube" aria-hidden="true" style={content.level == null ? undefined : { "--level": content.level }}>
    <div className="maquina__liquid">
     <svg className="maquina__bubbles" width="56" height="760" viewBox="0 0 56 760">
      {[0, 380].map((shift) => BUBBLES.map(([cx, cy, r]) => <circle key={`${shift}-${cy}`} cx={cx} cy={cy + shift} r={r} fill="#f6ffd0" opacity="0.8" />))}
     </svg>
    </div>
   </div>
   <div className="maquina__joint" aria-hidden="true" />
   <div className="maquina__body">
    <div className="maquina__screen">
     <CloseButton className="maquina__close" close={close} />
     {shots.length > 0 && (
      <div className="maquina__phones">
       {shots.map((shot, i) => (
        <HoloScreen key={shot.src} className={SHOT_PLACES[shots.length - 1][i]} shot={shot} />
       ))}
      </div>
     )}
     {phones && shots.length === 0 && (
      <div className="maquina__phones">
       <HoloPhone className="maquina__phone--top" src={content.images[0]} video={content.video} label={content.title} />
       <HoloPhone className="maquina__phone--bottom" src={content.images[1]} label={content.title} />
      </div>
     )}
     <div className="maquina__text">
      {content.statusLabel && (
       <p className={`maquina__status maquina__status--${content.status}`}>
        <span aria-hidden="true" />
        {content.statusLabel}
       </p>
      )}
      {content.eyebrow && <p className="modal__eyebrow">{content.eyebrow}</p>}
      <FitTitle className={titleClass(content.title)}>{content.title}</FitTitle>
      {content.tagline && <p className="maquina__tagline">{content.tagline}</p>}
      <Paragraphs list={content.paragraphs} />
      {content.body}
      <Features list={content.features} label={content.featuresLabel} />
      <Timeline items={content.timeline} />
      <Toolbox groups={content.toolbox} title={content.toolboxTitle} />
      {content.tags && (
       <ul className="modal__tags" aria-label={content.tagsLabel ?? "Con qué está hecha"}>
        {content.tags.map((tag) => (
         <li key={tag}>{tag}</li>
        ))}
       </ul>
      )}
      {content.links && (
       <ul className="modal__tags maquina__links">
        {content.links.map((link) => (
         <li key={link.href}>
          <ChipLink link={link} />
         </li>
        ))}
       </ul>
      )}
      {content.energy && <p className="maquina__energy">› {content.energy}</p>}
      <div className="maquina__actions">
       <StoreLinks list={content.stores} />
       <MainAction content={content} act={act} />
       <CopyButton copy={content.copy} />
       <SideAction content={content} act={act} />
      </div>
     </div>
    </div>
   </div>
   <div className="maquina__lights" aria-hidden="true">
    <span />
    <span />
    <span />
   </div>
  </div>
 );
}

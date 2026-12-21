import { useEffect, useState } from "react";
import { events } from "../experience/state";
import { now, today } from "../game/clock";
import { override } from "../game/overrides";
import { SEASONS, STATIONS, isNewYearsEve, newYearsEve, season, seasonOn, station, stationOn } from "../game/season";
import { WORLD_NAMES, world } from "../worlds";
import "../styles/events.css";

const STORAGE_KEY = "panel-eventos";
const EVENTS = [
 { id: "", name: "Fechas reales", set: {} },
 { id: "navidad", name: "Navidad", set: { temporada: "navidad", nochevieja: "0" } },
 { id: "nochevieja", name: "Nochevieja", set: { temporada: "navidad", nochevieja: "1", world: "twisted" }, clears: ["hora"] },
 { id: "estreno", name: "Noche de estreno", set: { temporada: "estreno", nochevieja: "0" } },
 { id: "halloween", name: "Halloween", set: { temporada: "halloween", nochevieja: "0" } },
 { id: "ninguna", name: "Ninguno", set: { temporada: "ninguna", nochevieja: "0" } },
];
const MOMENTS = [["", "Real"], ["amanecer", "Amanecer"], ["mediodia", "Mediodía"], ["atardecer", "Atardecer"], ["noche", "Noche"], ["medianoche", "Medianoche"]];

const eventId = override("nochevieja") === "1" ? "nochevieja" : (override("temporada") ?? "");
const describe = (event, eve, quarter) => `${eve ? "Nochevieja" : (event?.name ?? "Sin evento")} · ${quarter.name}`;

// Todo se calcula al cargar la página, así que cada cambio va a la dirección y recarga
function apply(changes) {
 const url = new URL(window.location.href);
 for (const [key, value] of Object.entries(changes)) value ? url.searchParams.set(key, value) : url.searchParams.delete(key);
 window.location.assign(url);
}

function chooseEvent(id) {
 const { set, clears = [] } = EVENTS.find((one) => one.id === id);
 const stages = SEASONS.find((one) => one.id === set.temporada)?.worlds;
 const changes = { temporada: "", nochevieja: "", ...set, ...Object.fromEntries(clears.map((key) => [key, ""])) };
 if (!set.world && stages?.length && !stages.includes(world.id)) changes.world = stages[0];
 apply(changes);
}

function Choice({ label, value, options, onChange }) {
 return (
  <label className="events__row">
   <span>{label}</span>
   <select value={value} onChange={(event) => onChange(event.target.value)}>
    {options.map(([id, name]) => (
     <option key={id} value={id}>
      {name}
     </option>
    ))}
   </select>
  </label>
 );
}

function Time() {
 const [text, setText] = useState("");
 useEffect(() => {
  const tick = () => setText(now().toLocaleTimeString("es-ES"));
  tick();
  const timer = window.setInterval(tick, 200);
  return () => window.clearInterval(timer);
 }, []);
 return text;
}

const saved = () => {
 try {
  return window.sessionStorage.getItem(STORAGE_KEY);
 } catch {
  return null;
 }
};

export default function EventsPanel({ playing }) {
 const [touch] = useState(() => window.matchMedia("(pointer: coarse)").matches);
 const [open, setOpen] = useState(() => (saved() ? saved() === "abierto" : !touch));
 const toggle = () => {
  setOpen(!open);
  try {
   window.sessionStorage.setItem(STORAGE_KEY, open ? "cerrado" : "abierto");
  } catch {
  }
 };
 // En el móvil, al empezar a jugar se pliega: abierto taparía la palanca
 useEffect(() => {
  if (playing && touch) setOpen(false);
 }, [playing, touch]);

 const [place, setPlace] = useState(world.id);
 useEffect(() => {
  const onWorld = () => setPlace(world.id);
  events.addEventListener("world", onWorld);
  return () => events.removeEventListener("world", onWorld);
 }, []);

 return (
  <aside className={`events${open ? " events--open" : ""}${touch ? " events--corner" : ""}`} aria-label="Panel de eventos">
   <button type="button" className="events__toggle" aria-expanded={open} onClick={toggle}>
    Eventos <span aria-hidden="true">{open ? "–" : "+"}</span>
   </button>
   {open && (
    <div className="events__body">
     <dl className="events__now">
      <dt>Hoy</dt>
      <dd>{describe(seasonOn(today()), isNewYearsEve(today()), stationOn(today()))}</dd>
      <dt>Viendo</dt>
      <dd>
       {describe(season, newYearsEve, station)} · <Time />
      </dd>
     </dl>
     <Choice label="Evento" value={eventId} options={EVENTS.map(({ id, name }) => [id, name])} onChange={chooseEvent} />
     <Choice label="Estación" value={override("estacion") ?? ""} options={[["", "Real"], ...STATIONS.map(({ id, name }) => [id, name])]} onChange={(estacion) => apply({ estacion })} />
     <Choice label="Hora" value={override("hora") ?? ""} options={MOMENTS} onChange={(hora) => apply({ hora })} />
     <div className="events__worlds" role="group" aria-label="Mundo">
      {Object.entries(WORLD_NAMES).map(([id, { name }]) => (
       <button key={id} type="button" aria-pressed={id === place} onClick={() => apply({ world: id })}>
        {name}
       </button>
      ))}
     </div>
     <p className="events__note">Aquí no cuentan los logros de temporada ni se guardan récords.</p>
    </div>
   )}
  </aside>
 );
}

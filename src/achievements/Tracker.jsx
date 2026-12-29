import { useEffect } from "react";
import { events, player } from "../experience/state";
import { MACHINE_ORDER } from "../content/cosmic";
import { lab } from "../game/labQuest";
import { GEARS, quest } from "../game/moonQuest";
import { station } from "../game/season";
import { TRIPLES } from "../game/triples";
import { world } from "../worlds";
import { ARCADE_FINISH, CIRCUIT_TARGET, WOODY_ACTS, WOODY_ALL } from "./list";
import { collect, count, isUnlocked, itemsOf, reach, unlock } from "./store";

// Las misiones y los logros se guardan por separado; al arrancar se igualan para que el contador y el logro digan lo mismo
function reconcile() {
 itemsOf("tres-engranajes").forEach((id) => quest.collect(id));
 GEARS.filter(quest.has).forEach((id) => collect("tres-engranajes", id));
 if (isUnlocked("relojero")) quest.start();
 if (quest.running()) unlock("relojero");
 itemsOf("mente-inquieta").forEach((id) => lab.switchOn(id));
 if (lab.count()) unlock("mente-inquieta");
 if (isUnlocked("energia-cosmica")) {
  MACHINE_ORDER.forEach((id) => lab.switchOn(id));
  lab.setFlag("lit");
 }
 if (lab.flag("lit")) unlock("energia-cosmica");
}

const withWoody = new Set(Object.values(WOODY_ACTS));

export function Tracker({ active }) {
 useEffect(() => {
  reconcile();
  const handlers = {
   open: (event) => event.detail?.kind === "project" && unlock("primer-contacto"),
   "project-link": () => unlock("primer-contacto"),
   score: () => unlock("primer-enceste"),
   basket: (event) => {
    const { streak = 0, contested } = event.detail ?? {};
    if (streak) reach("mano-caliente", streak);
    if (contested && streak) unlock("contra-todo-pronostico");
   },
   voyage: (event) => event.detail?.phase === "landed" && collect("explorador-galactico", event.detail.to),
   secret: (event) => unlock(event.detail.id),
   sky: (event) => collect("astronomo", event.detail.id),
   milestone: (event) => collect("viaje-en-el-tiempo", event.detail.index),
   triples: (event) => event.detail?.type === "end" && event.detail.score >= TRIPLES.goal && unlock("francotirador"),
   sofa: (event) => collect("gag-de-sofa", event.detail.gag),
   arcade: (event) => {
    const { type, id, place } = event.detail ?? {};
    if (type === "end" && ARCADE_FINISH[id]) unlock(ARCADE_FINISH[id]);
    else if (type === "saved" && place >= 0) unlock("record-en-orbita");
   },
   circuit: (event) => {
    const { type, time } = event.detail ?? {};
    if (type === "drift") unlock("derrape-de-cinco");
    if (type === "reverse") unlock("marcha-atras");
    if (type !== "lap") return;
    unlock("primera-vuelta");
    if (time < CIRCUIT_TARGET) unlock("por-debajo-de-40");
   },
   "woody-act": (event) => unlock(WOODY_ACTS[event.detail.id]),
   achievement: (event) => withWoody.has(event.detail.id) && collect(WOODY_ALL, event.detail.id),
   pet: () => {
    unlock(WOODY_ACTS.pet);
    count("mejor-amigo");
    collect("companeros-de-aventura", world.id);
   },
   ship: (event) => event.detail?.phase === "launch" && unlock("viajero-espacial"),
   photo: (event) => event.detail?.type === "shot" && unlock("fotografo"),
   quest: (event) => {
    if (event.detail?.type === "gear") collect("tres-engranajes", event.detail.id);
    else if (event.detail?.type === "start") unlock("relojero");
   },
   lab: (event) => {
    if (event.detail?.type === "machine") collect("mente-inquieta", event.detail.id);
    else if (event.detail?.type === "lit") unlock("energia-cosmica");
   },
   football: (event) => {
    const { type, goal, free, cleared } = event.detail ?? {};
    if (type === "result" && goal) {
     unlock("primer-gol");
     if (free) count("especialista");
    } else if (type === "woodwork") unlock("al-palo");
    else if (type === "target" && cleared) unlock("dianas");
   },
  };
  for (const [type, handler] of Object.entries(handlers)) events.addEventListener(type, handler);
  return () => {
   for (const [type, handler] of Object.entries(handlers)) events.removeEventListener(type, handler);
  };
 }, []);

 useEffect(() => {
  if (!active) return undefined;
  collect("explorador-galactico", world.id);
  collect("cuatro-estaciones", station.id);
  const start = player.position.clone();
  const timer = window.setInterval(() => {
   if (player.hidden) return;
   const { x, z } = player.position;
   if (!isUnlocked("primeros-pasos") && Math.hypot(x - start.x, z - start.z) > 1.5) unlock("primeros-pasos");
   const crossed = world.crossing?.(x, z);
   if (crossed) collect("cruzapuentes", crossed);
   if (world.underFall?.(x, player.position.y, z)) unlock("ducha-de-luna");
   if (world.id === "living" && !isUnlocked("explorador")) {
    for (const area of world.areas) {
     if (Math.hypot(x - area.x, z - area.z) < area.r) collect("explorador", area.id);
    }
   }
  }, 250);
  return () => window.clearInterval(timer);
 }, [active]);

 return null;
}

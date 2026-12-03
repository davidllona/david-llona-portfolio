import { useEffect, useMemo, useRef, useState } from "react";
import { cuesFromAudio } from "../../audio/cues";
import { clipBuffer, hushAmbience, isReady, loadClip, now, playClip } from "../../audio/engine";

const HUSH = 0.25;
const LABELS = { playing: "Pausa", paused: "Seguir", ended: "Escuchar otra vez" };

const sentencesOf = (paragraph) => paragraph.split(/(?<=[.!?])\s+(?=[¿¡A-ZÁÉÍÓÚÑ])/);

async function readCues(file, count) {
 const response = await fetch(import.meta.env.BASE_URL + file).catch(() => null);
 if (!response?.ok || !response.headers.get("content-type")?.includes("json")) return null;
 const cues = await response.json().catch(() => null);
 return Array.isArray(cues) && cues.length === count && cues.every(Number.isFinite) ? cues : null;
}

export function Tale({ tale }) {
 const paragraphs = useMemo(() => tale.paragraphs.map(sentencesOf), [tale]);
 const sentences = paragraphs.flat();
 const [status, setStatus] = useState("loading");
 const [reading, setReading] = useState(-1);
 const voice = useRef({ source: null, startedAt: 0, offset: 0, cues: [] });
 const lines = useRef([]);

 const stop = () => {
  const { source } = voice.current;
  if (!source) return;
  source.onended = null;
  source.stop();
  voice.current.source = null;
  hushAmbience(1);
 };
 const play = (offset) => {
  const source = playClip(tale.audio, offset);
  if (!source) return;
  Object.assign(voice.current, { source, startedAt: now() - offset });
  source.onended = () => {
   voice.current.source = null;
   hushAmbience(1);
   setReading(-1);
   setStatus("ended");
  };
  hushAmbience(HUSH);
  setStatus("playing");
 };
 const toggle = () => {
  if (status === "playing") {
   voice.current.offset = now() - voice.current.startedAt;
   stop();
   setStatus("paused");
  } else play(status === "paused" ? voice.current.offset : 0);
 };

 useEffect(() => {
  let live = true;
  (async () => {
   if (!isReady() || !(await loadClip(tale.audio, tale.audio))) {
    if (live) setStatus("silent");
    return;
   }
   const cues = (await readCues(tale.cues, sentences.length)) ?? cuesFromAudio(clipBuffer(tale.audio), sentences.map((one) => one.length));
   if (!live) return;
   voice.current.cues = cues;
   if (import.meta.env.DEV) window.__world.tale = { cues, at: () => (voice.current.source ? now() - voice.current.startedAt : null) };
   play(0);
  })();
  return () => {
   live = false;
   stop();
  };
  // eslint-disable-next-line react-hooks/exhaustive-deps -- (la narración empieza una vez al abrir la carta)
 }, [tale]);

 useEffect(() => {
  if (status !== "playing") return undefined;
  let frame = 0;
  const follow = () => {
   const time = now() - voice.current.startedAt;
   setReading(voice.current.cues.findLastIndex((cue) => cue <= time));
   frame = requestAnimationFrame(follow);
  };
  follow();
  return () => cancelAnimationFrame(frame);
 }, [status]);

 useEffect(() => {
  lines.current[reading]?.scrollIntoView({ block: "nearest", behavior: "smooth" });
 }, [reading]);

 let index = 0;
 return (
  <div className="tale">
   {LABELS[status] && (
    <button type="button" className="tale__play" aria-pressed={status === "paused"} onClick={toggle}>
     <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="currentColor">
      <path d={status === "playing" ? "M6 4h4v16H6zM14 4h4v16h-4z" : "M7 4l13 8-13 8z"} />
     </svg>
     {LABELS[status]}
    </button>
   )}
   {paragraphs.map((list) => (
    <p key={list[0]} className="modal__text">
     {list.map((sentence) => {
      const at = index++;
      return (
       <span key={sentence} ref={(node) => {
         lines.current[at] = node;
        }} className={`tale__line${at === reading ? " is-reading" : ""}`}>
        {sentence}{" "}
       </span>
      );
     })}
    </p>
   ))}
  </div>
 );
}

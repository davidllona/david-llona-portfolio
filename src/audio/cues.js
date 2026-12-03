const WINDOW = 0.02;
const PAUSE = 0.25;
const QUIET = 0.08;
const LEAD = 0.08;

const levelsOf = (buffer) => {
 const data = buffer.getChannelData(0), step = Math.round(buffer.sampleRate * WINDOW), levels = [];
 for (let i = 0; i + step <= data.length; i += step) {
  let sum = 0;
  for (let k = i; k < i + step; k++) sum += data[k] * data[k];
  levels.push(Math.sqrt(sum / step));
 }
 return levels;
};

// Dónde empieza cada frase: las pausas más largas de la grabación separan las frases;
// si no hay tantas pausas claras como frases, se reparte el tiempo según lo largas que son
export function cuesFromAudio(buffer, lengths) {
 const levels = levelsOf(buffer);
 const quiet = levels.reduce((most, level) => Math.max(most, level), 0) * QUIET;
 const first = levels.findIndex((level) => level > quiet), last = levels.findLastIndex((level) => level > quiet);
 const pauses = [];
 let from = -1;
 for (let i = first; i <= last; i++) {
  if (levels[i] <= quiet) {
   if (from < 0) from = i;
  } else if (from >= 0) {
   if ((i - from) * WINDOW >= PAUSE) pauses.push({ at: i * WINDOW - LEAD, length: i - from });
   from = -1;
  }
 }
 const start = Math.max(0, first * WINDOW - LEAD);
 if (pauses.length >= lengths.length - 1) {
  const breaks = pauses.sort((a, b) => b.length - a.length).slice(0, lengths.length - 1).map((pause) => pause.at);
  return [start, ...breaks.sort((a, b) => a - b)];
 }
 const span = (last - first) * WINDOW, total = lengths.reduce((sum, length) => sum + length, 0);
 let at = start;
 return lengths.map((length) => {
  const cue = at;
  at += (span * length) / total;
  return cue;
 });
}

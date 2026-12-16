import { CHECKPOINTS, LENGTH, nearest, sampleAt } from "./track.js";

export const LAPS = 3;
// Un punto de control cuenta al pasar por sus primeros metros sin haberse salido de la explanada
const WINDOW = 14;

// Vueltas, tiempos y el último punto de control para volver a la pista; el tiempo lo pone quien llama, en segundos de simulación
export function createLaps() {
 const run = { lap: 1, next: 1, hint: null, checkpoint: CHECKPOINTS[0], start: 0, lapStart: 0, times: [], done: false };
 return {
  run,
  begin(time) {
   Object.assign(run, { lap: 1, next: 1, checkpoint: CHECKPOINTS[0], start: time, lapStart: time, times: [], done: false });
  },
  // Devuelve «lap» con el tiempo al cerrar una vuelta (y «finish» si era la última)
  update(x, z, time) {
   const near = nearest(x, z, run.hint);
   run.hint = near.s;
   if (run.done) return null;
   const index = run.next % CHECKPOINTS.length, mark = CHECKPOINTS[index];
   if ((near.s - mark + LENGTH) % LENGTH >= WINDOW) return null;
   run.checkpoint = mark;
   run.next += 1;
   if (index !== 0) return null;
   const lapTime = time - run.lapStart;
   run.times.push(lapTime);
   run.lapStart = time;
   if (run.lap === LAPS) {
    run.done = true;
    return { lap: lapTime, finish: time - run.start };
   }
   run.lap += 1;
   return { lap: lapTime };
  },
  respawn: () => sampleAt(run.checkpoint + 2),
 };
}

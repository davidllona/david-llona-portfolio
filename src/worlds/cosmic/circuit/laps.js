import { CHECKPOINTS, LENGTH, nearest, sampleAt } from "./track.js";

export const LAPS = 3;
// Un punto de control cuenta al pasar por sus primeros metros sin haberse salido de la explanada
const WINDOW = 14;
// La vuelta marcha atrás perdona unos metros hacia delante, los de maniobrar, pero no salirse de la pista
const REVERSE = { speed: 0.5, slack: 15, off: 9 };

// Vueltas, tiempos y el último punto de control para volver a la pista; el tiempo lo pone quien llama, en segundos de simulación
export function createLaps() {
 const run = { lap: 1, next: 1, hint: null, checkpoint: CHECKPOINTS[0], start: 0, lapStart: 0, times: [], done: false };
 const back = { s: null, gone: 0, ahead: 0 };
 const restart = () => Object.assign(back, { s: null, gone: 0, ahead: 0 });
 return {
  run,
  back,
  begin(time) {
   Object.assign(run, { lap: 1, next: 1, checkpoint: CHECKPOINTS[0], start: time, lapStart: time, times: [], done: false });
   restart();
  },
  // Devuelve true al cerrar una vuelta entera marcha atrás, en cualquiera de los dos sentidos
  reverse(x, z, speed) {
   const near = nearest(x, z, back.s ?? run.hint), last = back.s ?? near.s;
   back.s = near.s;
   const moved = ((near.s - last + LENGTH * 1.5) % LENGTH) - LENGTH / 2;
   back.gone += moved;
   if (speed > REVERSE.speed) back.ahead += Math.abs(moved);
   else if (speed < -REVERSE.speed) back.ahead = Math.max(0, back.ahead - Math.abs(moved));
   if (back.ahead > REVERSE.slack || near.distance > REVERSE.off) restart();
   if (Math.abs(back.gone) < LENGTH) return false;
   restart();
   return true;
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
  respawn() {
   restart();
   return sampleAt(run.checkpoint + 2);
  },
 };
}

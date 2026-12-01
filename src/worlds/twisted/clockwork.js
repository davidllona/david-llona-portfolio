import { uniform } from "three/tsl";
import { quest } from "../../game/moonQuest";

export const SEQUENCE = 6.6;
export const GEAR_IN = (k) => 0.4 + k * 0.55;
export const SPIN_AT = 2.8;
const DIM = 0.16;

export const clockwork = {
 dial: uniform(DIM),
 glow: uniform(0),
 scatter: uniform(0),
 startedAt: null,
 level: 0,
 time(now = performance.now()) {
  if (clockwork.startedAt !== null) return (now - clockwork.startedAt) / 1000;
  return quest.running() ? 1e6 : -1;
 },
 begin() {
  clockwork.startedAt = performance.now();
 },
 update() {
  const t = clockwork.time();
  if (clockwork.startedAt !== null && t > SEQUENCE + 1.5) clockwork.startedAt = null;
  const smooth = (a, b) => {
   const k = Math.min(1, Math.max(0, (t - a) / (b - a)));
   return k * k * (3 - 2 * k);
  };
  const lit = smooth(3.0, 4.6);
  clockwork.level = lit;
  clockwork.dial.value = DIM + (1.3 - DIM) * lit;
  clockwork.glow.value = lit;
  clockwork.scatter.value = t > 1e5 ? 0 : smooth(3.0, 3.8) * (1 - smooth(5.2, 7.6));
  return t;
 },
};

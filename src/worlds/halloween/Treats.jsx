import { useMemo } from "react";
import { emit, player, voyage } from "../../experience/state";
import { uniforms } from "../../experience/theme";
import { Pumpkins } from "./Pumpkins";
import { TREATS, find, isFound } from "./hunt";

const REACH = { flat: 1.35, tall: 1.6 };
const SCALE = 0.44;
// Sin encontrar solo se les adivina la vela; encontradas, saltan y se quedan encendidas
const DIM = 0.34;
const JUMP = { time: 0.75, high: 0.55 };

export function Treats({ world, spots, height }) {
 const items = useMemo(
  () =>
   spots.map(([x, z, turn], i) => {
    const id = `${world}-${i}`, done = isFound(id);
    return { id, x, y: height(x, z) - 0.02, z, turn, face: i % 3, scale: SCALE, lit: done ? 1 : DIM, jump: done ? JUMP.time : -1, lift: 0, spin: 0 };
   }),
  [world, spots, height],
 );
 const onFrame = (item, dt) => {
  if (item.jump < 0) {
   item.lit = DIM + Math.sin(uniforms.uTime.value * 1.8 + item.x) * 0.1;
   const { x, y, z } = player.position;
   if (player.hidden || voyage.phase !== "idle" || Math.hypot(x - item.x, z - item.z) > REACH.flat || Math.abs(y - item.y) > REACH.tall) return;
   item.jump = 0;
   const total = find(item.id);
   emit("sound", { id: `star-${total % 6}`, x: item.x, z: item.z });
   emit("toast", { text: `${total}/${TREATS}`, at: { x: item.x, y: item.y + 1.05, z: item.z } });
  }
  if (item.jump >= JUMP.time) return;
  item.jump = Math.min(JUMP.time, item.jump + dt);
  const k = item.jump / JUMP.time;
  item.lift = Math.sin(k * Math.PI) * JUMP.high;
  item.spin = k * k * (3 - 2 * k) * Math.PI * 2;
  item.lit = 1 + Math.sin(k * Math.PI) * 0.8;
 };
 return <Pumpkins name="calabacitas escondidas" items={items} onFrame={onFrame} />;
}

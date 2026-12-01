import { Children, useEffect, useRef, useState } from "react";

const queue = { pending: 0, turns: [], taken: false };

function later(work) {
 let live = true;
 const channel = new MessageChannel();
 channel.port1.onmessage = () => live && work();
 channel.port2.postMessage(0);
 return () => (live = false);
}

function pump() {
 if (queue.taken || !queue.turns.length) return;
 queue.taken = true;
 later(() => {
  const turn = queue.turns.shift();
  if (turn) turn();
  else release();
 });
}
function release() {
 queue.taken = false;
 pump();
}
function request(turn) {
 queue.turns.push(turn);
 pump();
 return () => {
  const at = queue.turns.indexOf(turn);
  if (at >= 0) queue.turns.splice(at, 1);
 };
}

export function busy() {
 queue.pending += 1;
 let open = true;
 return () => {
  if (open) queue.pending -= 1;
  open = false;
 };
}

export const breathe = () => new Promise((resolve) => later(resolve));

export function Staged({ children, onDone }) {
 const parts = Children.toArray(children);
 const [count, setCount] = useState(1);
 const [idle, setIdle] = useState(false);
 const holding = useRef(false);
 const mounted = count >= parts.length;
 useEffect(() => {
  if (holding.current) {
   holding.current = false;
   release();
  }
  if (mounted) return undefined;
  queue.pending += 1;
  const cancel = request(() => {
   holding.current = true;
   setCount((value) => value + 1);
  });
  return () => {
   queue.pending -= 1;
   cancel();
  };
 }, [count, mounted]);
 useEffect(
  () => () => {
   if (holding.current) release();
  },
  [],
 );
 useEffect(() => {
  if (!mounted || !onDone || idle) return undefined;
  let cancel;
  const look = () => {
   if (queue.pending === 0) setIdle(true);
   else cancel = later(look);
  };
  cancel = later(look);
  return () => cancel();
 }, [mounted, onDone, idle]);
 useEffect(() => {
  if (idle) onDone?.();
  // eslint-disable-next-line react-hooks/exhaustive-deps
 }, [idle]);
 return parts.slice(0, count);
}

import { Children, useEffect, useRef, useState } from "react";
import { later, queue, release, request } from "./stagingQueue";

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

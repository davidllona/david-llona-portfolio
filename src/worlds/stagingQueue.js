// La cola que monta las escenas por partes: cada parte espera su turno en un mensaje aparte, para no congelar un fotograma entero
export const queue = { pending: 0, turns: [], taken: false };

export function later(work) {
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
export function release() {
 queue.taken = false;
 pump();
}
export function request(turn) {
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

import { useEffect } from "react";

const ARROWS = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] };
const LETTERS = { KeyW: ARROWS.ArrowUp, KeyS: ARROWS.ArrowDown, KeyA: ARROWS.ArrowLeft, KeyD: ARROWS.ArrowRight };
const ITEMS = "a[href], button:not([disabled]), input:not([disabled]), select, video[controls]";
const SCROLL = 110;
// Hay menús que salen mientras aún se aporrea una tecla (al cruzar la meta, al perder una partida): recién abiertos no aceptan nada
const GUARD = 600;
const STILL = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

const typing = (target) => target instanceof HTMLElement && /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName);
const itemsOf = (box) => [...(box?.querySelectorAll(ITEMS) ?? [])].filter((one) => one.tabIndex >= 0 && one.getClientRects().length);

function scrollerOf(box) {
 return [box, ...box.querySelectorAll("*")].find((one) => one.scrollHeight > one.clientHeight + 4 && /auto|scroll/.test(getComputedStyle(one).overflowY));
}

// El vecino más cercano en la dirección de la flecha; lo que se sale de su fila o su columna pesa el doble
function neighbour(items, from, [dx, dy]) {
 const middle = (one) => {
  const box = one.getBoundingClientRect();
  return [box.left + box.width / 2, box.top + box.height / 2];
 };
 const [x, y] = middle(from);
 let best = null, least = Infinity;
 for (const one of items) {
  const [a, b] = middle(one), along = (a - x) * dx + (b - y) * dy, aside = Math.abs((a - x) * dy) + Math.abs((b - y) * dx);
  if (one === from || along < 6 || (dx && aside > along) || along + aside * 2 >= least) continue;
  best = one;
  least = along + aside * 2;
 }
 return best;
}

function scrolls(box, next, down) {
 const area = scrollerOf(box);
 if (!area) return null;
 const room = down > 0 ? area.scrollHeight - area.clientHeight - area.scrollTop > 2 : area.scrollTop > 2;
 if (!room) return null;
 if (!next || !area.contains(next)) return area;
 const frame = area.getBoundingClientRect(), at = next.getBoundingClientRect();
 return at.bottom > frame.bottom || at.top < frame.top ? area : null;
}

// Los menús abiertos, en orden: las teclas son del último
const stack = [];

// Flechas o WASD para moverse, Intro o Espacio para elegir y Tab sin salirse del menú; Esc lo pone cada uno.
// «focus» es lo que se enfoca al abrir (un selector, o true para lo primero) y «step» vuelve a enfocarlo cuando el menú cambia por dentro.
// Con «sideways» a false las flechas de lado se quedan para quien las use y las de arriba y abajo van por orden; con «modal» a false se puede seguir andando con WASD
export function useMenuKeys(container, { active = true, focus = true, step = null, sideways = true, modal = true, guard = false } = {}) {
 useEffect(() => {
  if (!active) return undefined;
  const root = container.current;
  const me = {}, since = performance.now(), fresh = new Set();
  stack.push(me);
  if (focus) (focus === true ? itemsOf(container.current)[0] : container.current?.querySelector(focus))?.focus({ preventScroll: true });

  const onKey = (event) => {
   const box = container.current;
   if (!box || stack.at(-1) !== me || event.metaKey || event.ctrlKey || event.altKey) return;
   // Una tecla que ya venía pulsada de antes se repite sola y no es para el menú
   if (!event.repeat) fresh.add(event.code);
   const held = event.repeat && !fresh.has(event.code);
   const items = itemsOf(box), at = document.activeElement, inside = box.contains(at) && at !== box;
   const take = () => {
    event.preventDefault();
    event.stopPropagation();
   };

   if (event.key === "Tab") {
    if (!modal || !items.length) return;
    const edge = event.shiftKey ? items[0] : items.at(-1);
    if (inside && at !== edge) return;
    take();
    (event.shiftKey ? items.at(-1) : items[0]).focus();
    return;
   }
   if (event.code === "Space" || event.key === "Enter") {
    if (typing(event.target)) return;
    if (held || (guard && performance.now() - since < GUARD)) return take();
    if (event.code !== "Space" || at?.matches("video")) return;
    if (!modal && !inside) return;
    take();
    if (event.repeat) return;
    if (inside) at.click();
    else items[0]?.focus();
    return;
   }
   const way = ARROWS[event.code] ?? (modal && !typing(event.target) ? LETTERS[event.code] : null);
   if (!way || (way[0] && (!sideways || typing(event.target)))) return;
   take();
   if (held || !items.length) return;
   if (!inside) return items[0].focus();
   // Recién abierta una carta el foco está en ella, no en un botón: se cuenta desde el primero
   const from = items.includes(at) ? at : items[0];
   const next = sideways ? neighbour(items, from, way) : items[items.indexOf(from) + way[1]];
   const area = way[1] ? scrolls(box, next, way[1]) : null;
   if (area) area.scrollBy({ top: way[1] * SCROLL, behavior: STILL || event.repeat ? "auto" : "smooth" });
   else if (next) next.focus();
   else if (way[1] && !scrollerOf(box)) items.at(way[1] > 0 ? 0 : -1).focus();
  };
  window.addEventListener("keydown", onKey, true);
  return () => {
   stack.splice(stack.indexOf(me), 1);
   window.removeEventListener("keydown", onKey, true);
   if (root?.contains(document.activeElement)) document.activeElement.blur();
  };
 }, [container, active, focus, step, sideways, modal, guard]);
}

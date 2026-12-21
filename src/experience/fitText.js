const fitted = new Map();
function note(entry) {
 if (!import.meta.env.DEV || typeof window === "undefined" || !window.__world) return;
 fitted.set(`${entry.where}|${entry.text}`, entry);
 window.__world.fitted = [...fitted.values()];
}

// Reparte las palabras en tantos renglones como se pidan, con el más ancho lo más estrecho posible
function split(text, count, widthOf) {
 const words = text.split(" ");
 if (words.length < count) return [text];
 let best = null;
 const walk = (from, left, rows) => {
  if (left === 1) {
   const all = [...rows, words.slice(from).join(" ")];
   const widest = Math.max(...all.map(widthOf));
   if (!best || widest < best.widest) best = { all, widest };
   return;
  }
  for (let end = from + 1; end <= words.length - left + 1; end++) walk(end, left - 1, [...rows, words.slice(from, end).join(" ")]);
 };
 walk(0, count, []);
 return best.all;
}

export function fitText(ctx, text, { width, height = Infinity, max, min, min2 = min * 0.8, font, lineHeight = 1.05, lines: allowed = 2, where = "cartel" }) {
 const measure = (rows, size) => {
  ctx.font = font(size);
  return Math.max(...rows.map((row) => ctx.measureText(row).width));
 };
 const fitsIn = (rows, size) => measure(rows, size) <= width && size * (1 + (rows.length - 1) * lineHeight) <= height;
 const settle = (rows, floor) => {
  let size = max;
  while (size > floor && !fitsIn(rows, size)) size -= 2;
  while (size > 8 && !fitsIn(rows, size)) size -= 1;
  return { rows, size, floor };
 };
 const options = [];
 for (let count = 1; count <= allowed; count++) {
  const rows = count === 1 ? [text] : split(text, count, (row) => measure([row], max));
  if (rows.length < count) break;
  options.push(settle(rows, count === 1 ? min : min2));
  if (options.at(-1).size >= options.at(-1).floor) break;
 }
 const { rows, size } = options.find((one) => one.size >= one.floor) ?? options.reduce((best, one) => (one.size > best.size ? one : best));
 note({ where, text, lines: rows, size, min: rows.length > 1 ? min2 : min, fits: fitsIn(rows, size), width: Math.round(measure(rows, size)), room: Math.round(width) });
 ctx.font = font(size);
 return { lines: rows, size, step: size * lineHeight };
}

export function drawLines({ lines, step }, x, y, paint) {
 lines.forEach((row, i) => paint(row, x, y + (i - (lines.length - 1) / 2) * step));
}

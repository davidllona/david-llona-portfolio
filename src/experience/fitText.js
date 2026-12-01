const fitted = new Map();
function note(entry) {
 if (!import.meta.env.DEV || typeof window === "undefined" || !window.__world) return;
 fitted.set(`${entry.where}|${entry.text}`, entry);
 window.__world.fitted = [...fitted.values()];
}

export function splitInTwo(text) {
 const spaces = [...text.matchAll(/ /g)].map((match) => match.index);
 if (!spaces.length) return [text];
 const cut = spaces.reduce((best, at) => (Math.abs(at - text.length / 2) < Math.abs(best - text.length / 2) ? at : best));
 return [text.slice(0, cut), text.slice(cut + 1)];
}

export function fitText(ctx, text, { width, height = Infinity, max, min, min2 = min * 0.8, font, lineHeight = 1.05, lines: allowed = 2, where = "cartel" }) {
 const measure = (rows, size) => {
  ctx.font = font(size);
  return Math.max(...rows.map((row) => ctx.measureText(row).width));
 };
 const fitsIn = (rows, size) => measure(rows, size) <= width && size * (1 + (rows.length - 1) * lineHeight) <= height;
 let rows = [text];
 let size = max;
 while (size > min && !fitsIn(rows, size)) size -= 2;
 if (!fitsIn(rows, size) && allowed > 1) {
  const two = splitInTwo(text);
  if (two.length === 2) {
   rows = two;
   size = max;
   while (size > min2 && !fitsIn(rows, size)) size -= 2;
  }
 }
 while (size > 8 && !fitsIn(rows, size)) size -= 1;
 ctx.font = font(size);
 note({ where, text, lines: rows, size, min: rows.length > 1 ? min2 : min, fits: fitsIn(rows, size), width: Math.round(measure(rows, size)), room: Math.round(width) });
 ctx.font = font(size);
 return { lines: rows, size, step: size * lineHeight };
}

export function drawLines({ lines, step }, x, y, paint) {
 lines.forEach((row, i) => paint(row, x, y + (i - (lines.length - 1) / 2) * step));
}

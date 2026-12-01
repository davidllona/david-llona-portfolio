export function fontReady(spec) {
 if (!document.fonts?.load) return Promise.resolve();
 const started = performance.now();
 return new Promise((resolve) => {
  const attempt = () =>
   document.fonts.load(spec).then(
    (found) => (found.length || performance.now() - started > 4000 ? resolve() : window.setTimeout(attempt, 80)),
    () => resolve(),
   );
  attempt();
 });
}

export function hasWebGL() {
 if (import.meta.env.DEV && new URLSearchParams(window.location.search).get("webgl") === "0") return false;
 try {
  const canvas = document.createElement("canvas");
  return Boolean(navigator.gpu || canvas.getContext("webgl2"));
 } catch {
  return false;
 }
}

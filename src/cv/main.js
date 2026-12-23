import "./cv.css";
import { SITE } from "../content/site.js";
import { view } from "./page.js";
import { ROUTES, href, routeAt } from "./routes.js";

const main = document.getElementById("contenido");
const tabs = [...document.querySelectorAll(".tab")];
const description = document.querySelector('meta[name="description"]');
const canonical = document.querySelector('link[rel="canonical"]');
// Lo que ya se ha visto no se vuelve a escribir ni a dibujar al regresar
const seen = new Set();
let shown = routeAt(location.pathname) ?? ROUTES[0];

// Las direcciones de antes (/cv?p= y /cv?tab=) llevan a la página nueva aunque el servidor no las haya redirigido
const query = new URLSearchParams(location.search);
if (query.has("p") || query.has("tab")) {
 const moved = routeAt(`/cv/${query.get("p") ?? query.get("tab")}`) ?? ROUTES[0];
 if (shown.slug || moved === shown) history.replaceState(null, "", href(shown.slug));
 else location.replace(href(moved.slug));
}

function show(route) {
 if (route === shown) return;
 seen.add(shown.slug);
 main.innerHTML = view(route);
 if (seen.has(route.slug)) main.firstElementChild.dataset.seen = "";
 for (const one of tabs) {
  if (one.id === `tab-${route.tab}`) one.setAttribute("aria-current", "page");
  else one.removeAttribute("aria-current");
 }
 document.title = route.title;
 description.content = route.description;
 canonical.href = SITE + href(route.slug);
 shown = route;
}

function go(link, route) {
 const before = shown;
 if (link.href !== location.href) history.pushState(null, "", link.href);
 show(route);
 if (link.classList.contains("tab")) return;
 if (route.slug) {
  main.querySelector("h1").focus({ preventScroll: true });
  scrollTo({ top: 0, behavior: "instant" });
 } else if (before.slug) main.querySelector(`.row a[href="${href(before.slug)}"]`).focus();
 else document.getElementById("leeme").scrollIntoView();
}

document.addEventListener("click", (event) => {
 const link = event.target.closest("a[data-go]");
 if (!link || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
 const route = routeAt(new URL(link.href).pathname);
 if (!route) return;
 event.preventDefault();
 go(link, route);
});

addEventListener("popstate", () => show(routeAt(location.pathname) ?? ROUTES[0]));

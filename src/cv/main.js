import "./cv.css";

const TITLE = document.title;
const tabs = [...document.querySelectorAll('[role="tab"]')];
const views = [...document.querySelectorAll("[data-view]")];

function read() {
 const query = new URLSearchParams(location.search);
 const view = views.some((one) => one.dataset.view === query.get("p")) ? query.get("p") : "";
 const tab = tabs.find((one) => one.id === `tab-${query.get("tab")}`);
 return { view, tab: view || !tab ? tabs[0] : tab };
}

// Lo que ya se ha visto no se vuelve a escribir ni a dibujar al regresar
function reveal(element, open) {
 if (!open && !element.hidden) element.dataset.seen = "";
 element.hidden = !open;
}

function show() {
 const { view, tab } = read();
 for (const one of tabs) {
  const active = one === tab;
  one.setAttribute("aria-selected", active);
  one.tabIndex = active ? 0 : -1;
  reveal(document.getElementById(one.getAttribute("aria-controls")), active);
 }
 for (const one of views) reveal(one, one.dataset.view === view);
 const { title } = (view ? views.find((one) => one.dataset.view === view) : tab).dataset;
 document.title = title ? `${title} · David Llona` : TITLE;
 return view;
}

function go(link) {
 const before = read().view;
 if (link.href !== location.href) history.pushState(null, "", link.href);
 const view = show();
 if (link.role === "tab") return;
 if (view) {
  document.querySelector(`[data-view="${view}"] h1`).focus({ preventScroll: true });
  scrollTo({ top: 0, behavior: "instant" });
 } else if (before) document.querySelector(`.row a[href$="p=${before}"]`).focus();
 else if (read().tab === tabs[0]) document.getElementById("leeme").scrollIntoView();
 else {
  read().tab.focus({ preventScroll: true });
  scrollTo({ top: 0, behavior: "instant" });
 }
}

document.addEventListener("click", (event) => {
 const link = event.target.closest("a[data-go]");
 if (!link || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
 event.preventDefault();
 go(link);
});

const STEPS = { ArrowRight: 1, ArrowLeft: -1 };
document.querySelector('[role="tablist"]').addEventListener("keydown", (event) => {
 const from = tabs.indexOf(event.target);
 let to = { Home: 0, End: tabs.length - 1 }[event.key];
 if (event.key in STEPS) to = (from + STEPS[event.key] + tabs.length) % tabs.length;
 else if (event.key === " ") to = from;
 if (to === undefined) return;
 event.preventDefault();
 tabs[to].focus();
 go(tabs[to]);
});

addEventListener("popstate", show);
show();

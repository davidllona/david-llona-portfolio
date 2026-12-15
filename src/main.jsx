import { StrictMode } from "react";
import { createRoot } from "react-dom/client";

import App from "./App";
import { prepareWorld } from "./worlds";
import "./styles/global.css";
import "./styles/ui.css";
import "./styles/intro.css";
import "./styles/cards.css";

const start = () =>
 createRoot(document.getElementById("root")).render(
  <StrictMode>
   <App />
  </StrictMode>,
 );
const pending = prepareWorld();
if (pending) pending.then(start);
else start();

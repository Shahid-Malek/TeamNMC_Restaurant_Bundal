import "./index.css";
import { flushSync } from "react-dom";
import { createRoot } from "react-dom/client";
import App from "./App.jsx";

const root = createRoot(document.getElementById("root"));
flushSync(() => root.render(<App />)); // before this script ends, or the browser may show an empty page first
for (const fade of document.getAnimations()) if (fade instanceof CSSTransition) fade.finish(); // the nav starts in the colours of its page

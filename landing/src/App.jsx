import { useEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { Defs } from "./art.jsx";
import Detail from "./Detail.jsx";
import { FEATURES } from "./features.js";
import Hero from "./Hero.jsx";
import Meal, { goToPage } from "./Meal.jsx";
import Nav from "./Nav.jsx";
import Team from "./Team.jsx";

/** The address says which detail is open: #/marlo. So the Back button works, and a detail can be shared. */
const inAddress = () => FEATURES.find(({ id }) => location.hash === `#/${id}`)?.id ?? null;
const cardOf = (id) => document.querySelector(`.meal [data-card="${id}"]`);

export default function App() {
  const [shown, setShown] = useState(inAddress);
  const now = useRef(shown);

  /** Shows a detail, or the page again with `null`. The browser moves the picture from `from` to its new place. */
  function show(id, from) {
    const last = now.current;
    if (id === last) return;
    now.current = id;
    if (!id) goToPage(last); // behind the detail, where nobody sees it
    const change = () => flushSync(() => setShown(id));
    const art = (from ?? cardOf(id ?? last))?.querySelector(".art"); // the card that the picture leaves or goes back to
    if (!document.startViewTransition || !art) return change();
    if (id) { // one picture at a time may carry the name
      document.querySelector(".picture")?.style.setProperty("view-transition-name", "none");
      art.style.viewTransitionName = "picture";
    }
    const moving = document.startViewTransition(() => {
      art.style.viewTransitionName = id ? "" : "picture";
      change();
    });
    moving.ready.catch(() => {}); // the browser may skip it, for example in a hidden tab
    moving.finished.finally(() => { art.style.viewTransitionName = ""; });
  }

  function open(id, from) {
    history.pushState(null, "", id ? `#/${id}` : location.pathname + location.search);
    show(id, from);
  }

  useEffect(() => { if (location.hash === "#how") document.getElementById("how").scrollIntoView({ behavior: "instant" }); }, []); // from team.html

  useEffect(() => {
    const back = () => show(inAddress());
    addEventListener("popstate", back);
    return () => removeEventListener("popstate", back);
  }, []);

  return (
    <>
      <Defs />
      <Nav />
      <main>
        <Hero covered={Boolean(shown)} />
        <Meal open={open} />
        <Team />
      </main>
      <Detail feature={FEATURES.find(({ id }) => id === shown)} open={open} />
    </>
  );
}

// One push of the mouse wheel or the trackpad moves one page. Fingers and keys do not need this: for them the browser stops at each page.
import { ease, isNewPush, nextPlace } from "./rules.js";

const MOVE = 1000, MOMENT = 1800; // ms to the next page, and for the big moment of a page that stays

/** Starts to listen. Gives back a function that stops. */
export function lockWheel() {
  const page = document.documentElement;
  let last = null, frame = 0;

  const places = (which) => [...document.querySelectorAll(which)]
    .map((stop) => Math.min(Math.round(stop.getBoundingClientRect().top + scrollY), page.scrollHeight - innerHeight));

  const stop = () => { cancelAnimationFrame(frame); frame = 0; page.style.scrollSnapType = ""; };

  const moveTo = (to) => {
    const from = scrollY, began = performance.now();
    const time = places(`.stop[id$="-1"]`).some((end) => Math.abs(end - Math.max(from, to)) < 2) ? MOMENT : MOVE;
    page.style.scrollSnapType = "none"; // or the browser would jump to the nearest page in each frame
    const step = (now) => {
      const part = Math.min(Math.max((now - began) / time, 0), 1);
      scrollTo({ top: from + (to - from) * ease(part), behavior: "instant" });
      if (part < 1) frame = requestAnimationFrame(step); else stop();
    };
    frame = requestAnimationFrame(step);
  };

  const wheel = (event) => {
    if (event.ctrlKey || Math.abs(event.deltaX) > Math.abs(event.deltaY) || event.target.closest("[role=dialog]")) return; // zoom, sideways, a detail page
    if (!frame && getComputedStyle(page).scrollSnapType === "none") return; // a low screen, or reduced motion
    const push = { delta: event.deltaY * (event.deltaMode ? 40 : 1), time: event.timeStamp };
    const isNew = isNewPush(last, push);
    last = push;
    const all = [0, ...places(".stop, #team")];
    const to = nextPlace(all, scrollY, Math.sign(push.delta));
    // Under the last place, in the team section, the page scrolls as usual.
    if (to === undefined || (scrollY > all.at(-1) + 1 && !frame)) return;
    event.preventDefault();
    if (isNew && !frame) moveTo(to);
  };

  const ends = ["keydown", "pointerdown"];
  addEventListener("wheel", wheel, { passive: false });
  for (const name of ends) addEventListener(name, stop);
  return () => { stop(); removeEventListener("wheel", wheel); for (const name of ends) removeEventListener(name, stop); };
}

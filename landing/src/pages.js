// One push of the mouse wheel or the trackpad moves one page. Fingers and keys do not need this: for them the browser stops at each page.
// The hero scrolls freely, and the end of the page is elastic.
import { isNewPush, nextPlace, spring } from "./rules.js";

const PULL = 9, MOMENT = 5.5; // how strongly the next page pulls: a big moment of a page that stays is slower
const ELASTIC = 0.5; // how the end of the page swings: 1 would be not at all
const REST = 420; // ms in which one push counts only once
const LOCKS = "(height >= 600px) and (prefers-reduced-motion: no-preference)"; // the same as in index.css

/** Starts to listen. `all` is the element that the end of the page pulls up. Gives back a function that stops. */
export function lockWheel(all) {
  const page = document.documentElement, locks = matchMedia(LOCKS);
  let last = null, pushed = 0, frame = 0, to = 0, now = null;

  const end = () => page.scrollHeight - innerHeight;
  const places = (which) => [...document.querySelectorAll(which)]
    .map((stop) => Math.min(Math.round(stop.getBoundingClientRect().top + scrollY), end()));

  const stop = () => {
    cancelAnimationFrame(frame);
    frame = 0;
    page.style.scrollSnapType = page.style.scrollBehavior = all.style.transform = "";
  };

  /** Shows a place. What is past the end of the page lifts all of it, less and less. */
  const show = (at, bottom) => {
    scrollTo(0, Math.min(at, bottom));
    const most = innerHeight * 0.3, over = Math.max(at - bottom, 0);
    all.style.transform = over ? `translate3d(0, ${-most * (1 - 1 / (over / most + 1))}px, 0)` : "";
  };

  /** Goes to `to`. A push on the way changes `to`, and the movement goes on from where it is. */
  const move = (speed = 0) => {
    const moments = places(`.stop[id$="-1"]`), bottom = end();
    let before = performance.now();
    now = { at: scrollY, speed };
    page.style.scrollSnapType = "none"; // or the browser would jump to the nearest page in each frame
    page.style.scrollBehavior = "auto";
    const step = (time) => {
      const inMoment = moments.some((end) => now.at > end - innerHeight - 2 && now.at < end + 2 && to > end - innerHeight - 2 && to < end + 2);
      const passed = Math.min(Math.max(time - before, 0), 50); // after a hiccup, go on and do not jump
      now = spring(now, to, inMoment ? MOMENT : PULL, passed, to === bottom ? ELASTIC : 1);
      before = time;
      const there = Math.abs(to - now.at) < 0.5 && Math.abs(now.speed) < 20;
      show(there ? to : now.at, bottom);
      if (there) stop(); else frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
  };

  const wheel = (event) => {
    if (!locks.matches || event.ctrlKey || Math.abs(event.deltaX) > Math.abs(event.deltaY) || event.target.closest("[role=dialog]")) return; // zoom, sideways, a detail page
    const push = { delta: event.deltaY * (event.deltaMode ? 40 : 1), time: event.timeStamp };
    const isNew = isNewPush(last, push) && push.time - pushed > REST;
    last = push;
    const stops = places(".stop"), bottom = end();

    if (push.delta > 0 && (frame ? to === bottom && now.at > bottom - 1 : scrollY > bottom - 1)) { // against the end
      event.preventDefault();
      if (frame) now.speed = Math.min(now.speed + push.delta * 8, 3000);
      else { to = bottom; move(Math.min(push.delta * 24, 3000)); }
      return;
    }
    if (!frame && scrollY < stops[0] - 1) { // the hero, until the first page would come to its place
      if (scrollY + push.delta < stops[0]) return;
      event.preventDefault();
      pushed = push.time;
      to = stops[0];
      return move();
    }
    const ways = [0, ...stops, ...places("#team")];
    const next = nextPlace(ways, frame ? to : scrollY, Math.sign(push.delta));
    if (!frame && (next === undefined || scrollY > ways.at(-1) + 1)) return; // in the team section the page scrolls as usual
    event.preventDefault();
    if (!isNew || next === undefined) return;
    pushed = push.time;
    to = next;
    if (!frame) move();
  };

  const ends = ["keydown", "pointerdown"];
  addEventListener("wheel", wheel, { passive: false });
  for (const name of ends) addEventListener(name, stop);
  return () => { stop(); removeEventListener("wheel", wheel); for (const name of ends) removeEventListener(name, stop); };
}

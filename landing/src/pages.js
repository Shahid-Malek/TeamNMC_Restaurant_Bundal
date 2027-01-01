// One push of the mouse wheel or the trackpad moves one page. Fingers and keys do not need this: for them the browser stops at each page.
import { isNewPush, nextPlace, spring } from "./rules.js";

const PULL = 9, MOMENT = 5.5; // how strongly the next page pulls: a big moment of a page that stays is slower
const REST = 420; // ms in which one push counts only once

/** Starts to listen. Gives back a function that stops. */
export function lockWheel() {
  const page = document.documentElement;
  let last = null, pushed = 0, frame = 0, to = 0;

  const places = (which) => [...document.querySelectorAll(which)]
    .map((stop) => Math.min(Math.round(stop.getBoundingClientRect().top + scrollY), page.scrollHeight - innerHeight));

  const stop = () => { cancelAnimationFrame(frame); frame = 0; page.style.scrollSnapType = page.style.scrollBehavior = ""; };

  /** Goes to `to`. A push on the way changes `to`, and the movement goes on from where it is. */
  const move = (from, moments) => {
    let now = { at: from, speed: 0 }, before = performance.now();
    page.style.scrollSnapType = "none"; // or the browser would jump to the nearest page in each frame
    page.style.scrollBehavior = "auto";
    const step = (time) => {
      const inMoment = moments.some((end) => now.at > end - innerHeight - 2 && now.at < end + 2 && to > end - innerHeight - 2 && to < end + 2);
      now = spring(now, to, inMoment ? MOMENT : PULL, Math.min(Math.max(time - before, 0), 50)); // after a hiccup, go on and do not jump
      before = time;
      const there = Math.abs(to - now.at) < 0.5 && Math.abs(now.speed) < 20;
      scrollTo(0, there ? to : now.at);
      if (there) stop(); else frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
  };

  const wheel = (event) => {
    if (event.ctrlKey || Math.abs(event.deltaX) > Math.abs(event.deltaY) || event.target.closest("[role=dialog]")) return; // zoom, sideways, a detail page
    if (!frame && getComputedStyle(page).scrollSnapType === "none") return; // a low screen, or reduced motion
    const push = { delta: event.deltaY * (event.deltaMode ? 40 : 1), time: event.timeStamp };
    const isNew = isNewPush(last, push) && push.time - pushed > REST;
    last = push;
    const all = [0, ...places(".stop, #team")];
    const next = nextPlace(all, frame ? to : scrollY, Math.sign(push.delta));
    if (!frame && (next === undefined || scrollY > all.at(-1) + 1)) return; // the end, or in the team section: the page scrolls as usual
    event.preventDefault();
    if (!isNew || next === undefined) return;
    pushed = push.time;
    to = next;
    if (!frame) move(scrollY, places(`.stop[id$="-1"]`));
  };

  const ends = ["keydown", "pointerdown"];
  addEventListener("wheel", wheel, { passive: false });
  for (const name of ends) addEventListener(name, stop);
  return () => { stop(); removeEventListener("wheel", wheel); for (const name of ends) removeEventListener(name, stop); };
}

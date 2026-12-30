// Elastic overscroll: pulled past its end, the page stretches like rubber and springs back. The header and the tabs stay where they are.
// styles.css turns off the browser's own effect, so that every phone and computer does the same.
const REACH = 110; // pixels: the pull gets heavier and never goes past this
const STIFF = 230, DAMP = 21; // the spring; a little loose, so it goes slightly too far before it settles

let pull = 0, speed = 0; // how far the finger has gone past the end: down is positive, at the top of the page
let side = 1; // the end that it pulls away from: 1 is the top, -1 the end
let finger = null, last = 0, running = false;

/** What is being pulled: the open sheet, or the page. Nothing while a game or the offers fill the screen, or in the chat, which scrolls inside its sheet. */
function pulled() {
  const dialog = [...document.querySelectorAll("dialog[open]")].at(-1);
  if (dialog) return dialog.matches(".sheet:not(.bot-sheet)") ? { box: dialog, body: dialog.children[1] } : null;
  const body = document.querySelector("main");
  return body && { box: document.scrollingElement, body };
}

const atTop = (box) => box.scrollTop <= 0;
const atEnd = (box) => box.scrollTop + box.clientHeight >= box.scrollHeight - 1;

/** Add to the pull, but only at the end that it pulls away from. */
function drag(by) {
  const now = pulled();
  if (!now || !(pull || (by > 0 ? atTop(now.box) : atEnd(now.box)))) return;
  const next = pull + by;
  if (!pull) side = Math.sign(by);
  pull = next * side < 0 ? 0 : next; // back at the start: the rest is normal scrolling
  if (running || !pull) return;
  running = true;
  last = performance.now();
  requestAnimationFrame(step);
}

let stretched = null;
const relax = (body) => {
  if (!body) return;
  Object.assign(body.style, { willChange: "", transformOrigin: "", transform: "" });
  body.querySelector(".rail")?.style.removeProperty("transform");
};

function step(time) {
  const seconds = Math.min(time - last, 32) / 1000;
  last = time;
  if (!finger) {
    speed += (-STIFF * pull - DAMP * speed) * seconds;
    pull += speed * seconds;
  }
  const { box, body } = pulled() ?? {};
  if (stretched !== body) relax(stretched); // the page was drawn again, or a sheet has opened
  stretched = body;
  running = Boolean(body) && (finger !== null || Math.abs(pull) > 0.4 || Math.abs(speed) > 8);
  if (!running) {
    pull = speed = 0;
    relax(body);
    return;
  }
  const far = Math.sign(pull) * side * REACH * (1 - 1 / (Math.abs(pull) * 0.55 / REACH + 1));
  const scale = 1 + far / box.clientHeight;
  Object.assign(body.style, { willChange: "transform", transformOrigin: side > 0 ? "top" : "bottom", transform: `scaleY(${scale})` });
  // The names of the menu sections stay under the header while everything else is pulled up.
  const rail = side < 0 && body.querySelector(".rail");
  if (rail) rail.style.transform = `translateY(${(body.offsetHeight - rail.offsetTop) * (1 - 1 / scale)}px)`;
  requestAnimationFrame(step);
}

if (!matchMedia("(prefers-reduced-motion: reduce)").matches) {
  const quiet = { passive: true };
  addEventListener("touchstart", ({ touches, target }) => {
    // Not with two fingers, and not while something on the floor plan is moved.
    finger = touches.length === 1 && !target.closest(".touch-none") ? { x: touches[0].clientX, y: touches[0].clientY, up: null } : null;
    speed = 0;
  }, quiet);
  addEventListener("touchmove", ({ touches }) => {
    if (!finger || touches.length > 1) return;
    const { clientX: x, clientY: y } = touches[0];
    finger.up ??= Math.abs(y - finger.y) >= Math.abs(x - finger.x); // decided once: up and down, or a sideways swipe
    if (finger.up) drag(y - finger.y);
    finger.y = y;
  }, quiet);
  const release = () => { finger = null; };
  addEventListener("touchend", release, quiet);
  addEventListener("touchcancel", release, quiet);
  addEventListener("wheel", ({ deltaX, deltaY, deltaMode, ctrlKey }) => {
    if (!ctrlKey && Math.abs(deltaY) > Math.abs(deltaX)) drag(-deltaY * (deltaMode ? 16 : 1) * 0.35);
  }, quiet);
}

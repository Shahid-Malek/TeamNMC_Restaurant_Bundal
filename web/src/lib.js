// Shared by all pages: server calls, building elements, dialogs and messages.

/** Make an element. Strings become plain text, never HTML. */
export const h = (tag, props, ...children) => build(document.createElement(tag), props, children);

/** The same for the inside of a drawing. */
export const svg = (tag, props, ...children) =>
  build(document.createElementNS("http://www.w3.org/2000/svg", tag), props, children);

function build(element, props = {}, children) {
  for (const [name, value] of Object.entries(props)) {
    if (value == null || value === false) continue;
    if (name.startsWith("on")) element.addEventListener(name.slice(2), value);
    else element.setAttribute(name, value === true ? "" : value);
  }
  element.append(...children.flat(Infinity).filter((child) => child != null && child !== false));
  return element;
}

/** Replace what is on screen, keeping keyboard focus and sideways scrolling on elements with the same id. */
export function draw(parent, ...children) {
  const focused = parent.contains(document.activeElement) && document.activeElement.id;
  const scrolled = [...parent.querySelectorAll("[id]")].filter((element) => element.scrollLeft).map(({ id, scrollLeft }) => [id, scrollLeft]);
  parent.replaceChildren(...children.flat().filter(Boolean));
  if (focused) document.getElementById(focused)?.focus({ preventScroll: true });
  for (const [id, left] of scrolled) document.getElementById(id)?.scrollTo({ left, behavior: "instant" });
}

const calm = matchMedia("(prefers-reduced-motion: reduce)");

const root = document.documentElement;
const isStill = () => !document.startViewTransition || calm.matches || document.hidden || "flip" in root.dataset || document.querySelector("dialog[open]");

/** Draw something new with a short movement, where the browser can. */
export function transition(task) {
  if (isStill()) return task();
  const change = document.startViewTransition(task);
  change.ready.catch(() => {}); // skipped because another one started
  return change.updateCallbackDone;
}

/** Call the server. `body` is sent as JSON, or as it is when it is a photo. Failures throw an Error with the message to show and a `code`. */
export async function api(path, { method = "GET", body, headers = {} } = {}) {
  const isPhoto = body instanceof Blob;
  let response;
  try {
    response = await fetch(path, {
      method,
      headers: { ...headers, ...(body && !isPhoto && { "Content-Type": "application/json" }) },
      body: body && !isPhoto ? JSON.stringify(body) : body,
    });
  } catch {
    throw failure("offline", "Cannot reach the restaurant. Check your connection.");
  }
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw failure(data.code, data.error ?? "Something went wrong. Please try again.");
  return data;
}

/** Ask the phone where it is. Browsers only allow this on https links and localhost. */
export function findLocation() {
  return new Promise((resolve, reject) => {
    if (!isSecureContext || !navigator.geolocation) {
      return reject(failure("no_location", "This link cannot check your location"));
    }
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => resolve({ lat: coords.latitude, lng: coords.longitude, accuracy: coords.accuracy }),
      (error) => reject(error.code === error.PERMISSION_DENIED
        ? failure("location_denied", "Location is turned off for this page")
        : failure("no_location", "Your phone could not find its location")),
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 60000 },
    );
  });
}

function failure(code, message) {
  return Object.assign(new Error(message), { code });
}

/** Run now and then every 2 seconds. */
export async function poll(task) {
  let failed = false;
  for (;;) {
    try {
      await task();
      failed = false;
    } catch (error) {
      if (!failed) toast(error.message); // say it once, not every 2 seconds
      failed = true;
    }
    await new Promise((resolve) => setTimeout(resolve, 2000));
  }
}

/** Run a click handler once at a time and show its error, if any. */
export function once(task) {
  return async (event) => {
    event.preventDefault();
    const button = event.submitter ?? event.currentTarget;
    if (button.disabled) return;
    button.disabled = true;
    document.getElementById("toast")?.remove();
    try {
      await task(event);
    } catch (error) {
      toast(error.message);
    } finally {
      button.disabled = false;
    }
  };
}

/** Light or dark. The choice stays on this device, see public/mode.js. The new one spreads over the page from the button. */
export function modeButton(style = "btn") {
  const flip = async ({ currentTarget }) => {
    localStorage.setItem("rb_mode", root.classList.contains("dark") ? "light" : "dark");
    const apply = () => dispatchEvent(new Event("storage"));
    if (isStill()) return apply();
    const { left, top, width, height } = currentTarget.getBoundingClientRect();
    const x = left + width / 2, y = top + height / 2;
    const corner = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y)); // the farthest one
    root.dataset.flip = ""; // styles.css: the page as one picture, without its usual movement
    const change = document.startViewTransition(apply);
    change.ready.then(() => root.animate({ clipPath: [0, corner].map((r) => `circle(${r}px at ${x}px ${y}px)`) },
      { duration: 650, easing: "cubic-bezier(.45, 0, .2, 1)", pseudoElement: "::view-transition-new(root)" })).catch(() => {});
    await change.finished.catch(() => {});
    delete root.dataset.flip;
  };
  return h("button", { type: "button", id: "mode", class: `${style} grid size-11 shrink-0 place-items-center px-0`, "aria-label": "Switch between light and dark", onclick: flip },
    svg("svg", { viewBox: "0 0 24 24", class: "size-6", "aria-hidden": "true" },
      // The moon is a disc with a bite out of it. By day the bite is outside the disc.
      svg("mask", { id: "bite" }, svg("path", { d: "M0 0H24V24H0Z", fill: "#fff" }), svg("circle", { cx: 17, cy: 8, r: 7, class: "mode-bite" })),
      svg("circle", { cx: 12, cy: 12, r: 6, fill: "currentColor", mask: "url(#bite)", class: "mode-disc" }),
      svg("path", { d: "M12 1V3M12 21V23M1 12H3M21 12H23M4.2 4.2 5.6 5.6M18.4 18.4 19.8 19.8M4.2 19.8 5.6 18.4M18.4 5.6 19.8 4.2", stroke: "currentColor", "stroke-width": 2, "stroke-linecap": "round", class: "mode-rays" })));
}

const missing = new Set(); // sample photos that are not on the server, so that they are asked for only once
const loaded = new Set(); // photos that this page has already shown, so that they do not shimmer again

/** The photo of a dish or category, or null. Samples are marked, the owner's own photos are not. `side` is 400 for lists, 800 for full width. */
export function picture(image, style, onmissing, side = 400) {
  if (!image || missing.has(image)) return null;
  const own = image.startsWith("u-");
  return h("span", { class: "contents" },
    h("img", {
      src: own ? `/api/pictures/${image.slice(2)}/${side}.webp` : `/food/${encodeURIComponent(image)}.jpg`, alt: "", loading: "lazy", class: `${style} ${loaded.has(image) ? "" : "bone"}`,
      onload: ({ currentTarget }) => { loaded.add(image); currentTarget.classList.remove("bone"); },
      onerror: ({ currentTarget }) => { missing.add(image); currentTarget.parentElement.remove(); onmissing?.(); },
    }), !own && h("span", { class: "block text-[11px]" }, "Sample image"));
}

export function toast(message) {
  document.getElementById("toast")?.remove();
  const box = h("p", {
    id: "toast", role: "alert",
    class: "arrive fixed inset-x-4 top-4 z-50 mx-auto max-w-md rounded-card bg-ink p-4 text-center font-semibold text-bg shadow-lg ring-2 ring-highlight",
  }, message);
  // An open dialog covers the page, so the message has to go inside it.
  ([...document.querySelectorAll("dialog[open]")].at(-1) ?? document.body).append(box);
  setTimeout(() => box.remove(), 4000);
}

export function openDialog(title, content, style = "sheet") {
  const leave = () => Promise.allSettled(dialog.getAnimations().map((animation) => animation.finished)).then(() => dialog.remove());
  const dialog = h("dialog", { class: style, "aria-label": title, onclose: leave },
    h("div", { class: "mb-4 flex items-center justify-between gap-4" },
      h("h2", { class: "title min-w-0 wrap-anywhere" }, title),
      h("button", { type: "button", class: "btn shrink-0", onclick: () => dialog.close() }, "Close")),
    content);
  document.body.append(dialog);
  dialog.showModal();
  return dialog;
}

const rupees = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR" });
export const money = (paise) => rupees.format(paise / 100);

/** Choices and note under a dish, as the kitchen, order and cart all show them. */
export function details(item) {
  return [
    item.choices.length > 0 && h("p", { class: "font-bold" }, item.choices.join(", ")),
    item.note && h("p", { class: "font-bold wrap-anywhere" }, `Note: ${item.note}`),
  ];
}

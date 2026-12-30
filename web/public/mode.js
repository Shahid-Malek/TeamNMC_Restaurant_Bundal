// Light or dark, chosen before anything is drawn. Loaded in the <head> of every page, so it must stay small.
// The button in lib.js saves "light" or "dark" as rb_mode. Until then a page follows its own data-mode, or the device.
(() => {
  const root = document.documentElement;
  const device = matchMedia("(prefers-color-scheme: dark)");
  const apply = () => {
    const dark = (localStorage.getItem("rb_mode") ?? root.dataset.mode ?? (device.matches ? "dark" : "light")) === "dark";
    root.classList.toggle("dark", dark);
    document.querySelector('meta[name="theme-color"]')?.setAttribute("content", dark ? "#141210" : "#FAF7F2");
  };
  apply();
  device.addEventListener("change", apply);
  addEventListener("storage", apply); // also when another tab, or the page around this frame, has changed it
})();

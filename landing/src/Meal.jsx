import { useEffect, useRef } from "react";
import { ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { opens } from "./Cards.jsx";
import { FEATURES } from "./features.js";
import { lockWheel } from "./pages.js";
import { pagePlace } from "./rules.js";
import { SCENES } from "./stages.jsx";

const PART = { Owner: "For the owner", Guest: "For the guests", Kitchen: "For the kitchen" };

/** The pages in order. `start` is how many screens of scrolling come before, `extra` how many more it stays locked. */
let start = 0;
const PAGES = FEATURES.map((feature) => {
  const { extra = 0, ...scene } = SCENES[feature.id];
  const page = { ...feature, ...scene, extra, start };
  start += 1 + extra;
  return page;
});
const STOPS = PAGES.flatMap(({ id, start, extra }) => Array.from({ length: 1 + extra }, (_, n) => ({ key: n ? `${id}-${n}` : id, at: start + n })));

/** Scrolls to the page of a feature. A page that is locked has no place of its own, so its stop marks it. */
export function goToPage(id) {
  const page = document.querySelector(`.meal [data-card="${id}"]`);
  const target = getComputedStyle(page).position === "sticky" ? document.getElementById(`stop-${id}`) : page;
  target.scrollIntoView({ behavior: "instant" });
}

/** One full screen for each feature. CSS locks each page at the top, and the next one takes its place. */
export default function Meal({ open }) {
  const pages = useRef(null), track = useRef(null);

  useEffect(() => {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const all = [...pages.current.querySelectorAll(".page")];
    const last = [];
    const look = () => {
      const locks = getComputedStyle(all[0]).position === "sticky"; // not on a low screen, where CSS shows the end of each scene
      const seen = -pages.current.getBoundingClientRect().top / all[0].offsetHeight;
      PAGES.forEach((page, n) => {
        all[n].dataset.near = Math.abs(seen - page.start - page.extra / 2) < 1.7 + page.extra / 2; // only these may use memory of the graphics card
        const place = locks ? pagePlace(seen, page.start, page.extra) : { coming: 0, play: 1, leaving: 0 };
        if (n === PAGES.length - 1) place.leaving = 0; // no page comes over the last one, it just scrolls away
        const now = Object.values(place).join();
        if (last[n] === now) return; // most pages do not move
        last[n] = now;
        for (const [name, value] of Object.entries(place)) all[n].style.setProperty(`--${name}`, value);
      });
      const at = PAGES.findLastIndex((page) => page.start <= seen + (page.enter === "slide" ? 0.06 : 0.5));
      track.current.style.setProperty("--at", Math.max(at, 0));
      // The nav takes the colours of the page below it, until the last page has gone.
      if (at >= 0 && locks && seen < start - 0.9) document.documentElement.dataset.tone = PAGES[at].tone;
      else delete document.documentElement.dataset.tone;
    };
    look();
    addEventListener("scroll", look, { passive: true });
    addEventListener("resize", look);
    return () => {
      removeEventListener("scroll", look);
      removeEventListener("resize", look);
      delete document.documentElement.dataset.tone;
    };
  }, []);

  useEffect(lockWheel, []);

  /** The browser takes a locked page for visible, also when others cover it. So the Tab key needs help. */
  const focus = (id) => ({ target }) => { if (target.matches(":focus-visible")) goToPage(id); };

  return (
    <section className="meal relative z-11" aria-labelledby="how-title">
      <div className="meal-head">
        <h2 id="how-title" className="font-serif text-[clamp(26px,2.9vw,42px)] leading-tight">One meal, start to finish</h2>
        <p className="mt-1.5 text-[16px] font-medium text-white/85 max-[640px]:hidden">Eight things happen between the photo and the last stamp.</p>
      </div>
      <div id="how" ref={pages} className="relative">
        {STOPS.map(({ key, at }) => <i key={key} id={`stop-${key}`} className="stop" style={{ "--n": at }} />)}
        <div ref={track} className="track" aria-hidden="true"><i>{PAGES.map(({ id }) => <b key={id} />)}</i></div>
        <ol>
          {PAGES.map(({ id, name, line, who, extra, enter, tone, Scene }) => (
            <li key={id} className="page" data-card={id} data-enter={enter} data-tone={tone} style={{ "--extra": extra }} onFocus={focus(id)}>
              <div className="page-in">
                <div className="scene" aria-hidden="true"><Scene /></div>
                <div className="words">
                  <h3 className="loud">{name}</h3>
                  <p className="mt-[2.2svh] text-[clamp(18px,1.75vw,30px)] leading-snug font-semibold">{line}</p>
                  <div className="mt-[3.2svh] flex flex-wrap items-center gap-x-5 gap-y-2">
                    <Button asChild className="more h-[54px] rounded-2xl bg-(--say) px-7 text-[16px] font-bold text-(--on) hover:bg-(--say) hover:opacity-85 has-[>svg]:px-6 max-[1000px]:h-12">
                      <a href={`#/${id}`} aria-label={`Look closer: ${name}`} onClick={opens(open, id)}>Look closer <ArrowRight className="size-5" /></a>
                    </Button>
                    <span className="text-[15px] font-semibold">{PART[who]}</span>
                  </div>
                </div>
              </div>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

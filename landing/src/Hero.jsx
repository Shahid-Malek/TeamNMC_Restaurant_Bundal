import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { ease, nextSlide, wipeMask } from "./rules.js";

const SLIDES = [
  { photo: "spread", title: ["From paper", "to plate"], name: "Meet Dineflows", text: "Your paper menu, turned into a site that guests order from" },
  { photo: "samosa", title: ["Order at", "the table"], name: "For the guests", text: "Scan the code, pick the dishes, split the bill. No app and no login" },
  { photo: "wok", title: ["Kitchen", "in sync"], name: "For the kitchen", text: "Every order on one screen, seconds after it is sent" },
];

const WIPE = 1250, STAY = 5200; // milliseconds
const calm = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

/** `covered` is true while a detail is over the hero, so nothing moves behind it. */
export default function Hero({ covered }) {
  const [active, setActive] = useState(0);
  const slides = useRef([]), mist = useRef(null);
  const stage = useRef({ live: 0, next: null, age: 0, wiped: 0, from: 1, chosen: false }).current; // changes many times a second, so not in React
  stage.covered = covered;

  const place = (slide, scale, x = 0) => { slides.current[slide].firstElementChild.style.transform = `translate(${x}%) scale(${scale})`; };
  const grown = () => 1 + Math.min(stage.age / 1000, 12) * 0.004; // the photo comes closer, slowly

  /** Puts one scene in front without moving anything. */
  function settle(slide) {
    slides.current.forEach((element, i) => {
      element.style.visibility = i === slide ? "visible" : "hidden";
      element.style.zIndex = 0;
      element.style.maskImage = "";
    });
    mist.current.style.opacity = 0;
    Object.assign(stage, { live: slide, next: null, age: 0 });
  }

  function go(slide) {
    if (stage.next !== null || slide === stage.live) return;
    setActive(slide);
    if (calm()) return settle(slide);
    const coming = slides.current[slide];
    coming.style.maskImage = wipeMask(0);
    coming.style.visibility = "visible";
    coming.style.zIndex = 1;
    Object.assign(stage, { next: slide, wiped: 0, from: grown() });
  }

  useLayoutEffect(() => settle(0), []); // before the first picture, or all scenes show on top of each other

  useEffect(() => {
    if (calm()) return;
    let last = performance.now(), frame;
    const move = (time) => {
      frame = requestAnimationFrame(move);
      const passed = Math.min(time - last, 250); // after a hidden tab, go on where it stopped
      last = time;
      if (stage.next !== null) {
        stage.wiped += passed;
        const t = Math.min(stage.wiped / WIPE, 1), p = ease(t);
        slides.current[stage.next].style.maskImage = wipeMask(p);
        place(stage.next, 1.08 - 0.08 * p, 2 * (1 - p));
        place(stage.live, stage.from + 0.05 * p, -2 * p);
        mist.current.style.left = `${100 - (p * 135 - 17.5)}%`;
        mist.current.style.opacity = 0.6 * Math.sin(Math.PI * t);
        if (t === 1) settle(stage.next);
      } else if (!stage.covered && scrollY < innerHeight) {
        stage.age += passed;
        place(stage.live, grown());
        if (stage.age > STAY && !stage.chosen) go(nextSlide(stage.live)); // it stays on a scene that the visitor chose
      }
    };
    frame = requestAnimationFrame(move);
    return () => cancelAnimationFrame(frame);
  }, []);

  return (
    <section className="hero">
      <h1 className="sr-only">Dineflows turns a photo of a paper menu into a live table-ordering website for restaurants</h1>
      <div className="absolute inset-0" aria-hidden="true">
        {SLIDES.map(({ title, photo, text }, slide) => (
          <div key={photo} ref={(element) => { slides.current[slide] = element; }} className="slide">
            <picture className={`photo photo-${photo}`}>
              <source media="(width <= 1000px) and (orientation: portrait)" srcSet={`./photos/${photo}-s.webp`} />
              <img src={`./photos/${photo}.webp`} alt="" draggable="false" decoding="async" fetchPriority={slide ? "low" : "high"} />
            </picture>
            <div className="pitch">
              <p className="title">{title.map((line) => <span key={line} className="block">{line}</span>)}</p>
              <p className="pitch-line">{text}</p>
            </div>
          </div>
        ))}
        <div ref={mist} className="mist" />
      </div>
      <Button asChild className="cta h-(--go) rounded-2xl px-9 text-[19px] font-bold max-[640px]:px-5 max-[640px]:text-[16px]"><a href="#how">See how it works</a></Button>
      <div className="thumbs" role="group" aria-label="Choose a scene">
        {SLIDES.map(({ name, photo }, slide) => (
          <button key={photo} type="button" className="thumb" aria-pressed={slide === active} aria-label={name} onClick={() => { stage.chosen = true; go(slide); }}><img src={`./photos/${photo}-t.webp`} alt="" draggable="false" /></button>
        ))}
      </div>
    </section>
  );
}

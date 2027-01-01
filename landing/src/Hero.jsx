import { useEffect, useRef, useState } from "react";
import { ArrowDown, Pause, Play } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Art } from "./art.jsx";
import { ease, nextSlide, wipeMask } from "./rules.js";
import { Scene } from "./scenes.jsx";
import { drawSteam } from "./steam.js";

const SLIDES = [
  { shift: 190, title: [["From", "paper", "to", "plate"]], name: "Meet Dineflows", text: "Your paper menu, turned into a site that guests order from" },
  { shift: 440, title: [["Order", "at", "the", "table"]], name: "For the guests", text: "Scan the code, pick the dishes, split the bill. No app and no login" },
  { shift: 24, title: [["Kitchen"], ["in", "sync"]], name: "For the kitchen", text: "Every order on one screen, seconds after it is sent" },
];
// From the top of the column. A wider part of the picture makes the subject smaller.
const THUMBS = [{ slide: 2, art: "kitchen", view: "126 72 150 150" }, { slide: 1, art: "table-code", view: "103 78 200 200" }, { slide: 0, art: "menu-photo", view: "34 30 230 230" }];

const WIPE = 1250, STAY = 5200; // milliseconds
const calm = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

/** `covered` is true while a detail is over the hero, so nothing moves behind it. */
export default function Hero({ covered }) {
  const [active, setActive] = useState(0);
  const [words, setWords] = useState({ slide: 0, hidden: true }); // the caption, which comes later than the rest
  const [paused, setPaused] = useState(calm);
  const hero = useRef(null), slides = useRef([]), mist = useRef(null);
  const still = paused || covered;
  const stage = useRef({ live: 0, next: null, age: 0, wiped: 0, from: 1.04, x: 0, y: 0 }).current; // changes many times a second, so not in React
  stage.still = still;

  function photo(slide, scale, x = 0, y = 0) {
    slides.current[slide].firstElementChild.style.transform = `translate(${x}%, ${y}%) scale(${scale})`;
  }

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
    if (calm()) {
      settle(slide);
      setWords({ slide, hidden: false });
      return;
    }
    setWords((now) => ({ ...now, hidden: true }));
    setTimeout(() => setWords({ slide, hidden: false }), 650);
    const coming = slides.current[slide];
    coming.style.maskImage = wipeMask(0);
    coming.style.visibility = "visible";
    coming.style.zIndex = 1;
    Object.assign(stage, { next: slide, wiped: 0, from: 1.04 + Math.min(stage.age / 1000, 12) * 0.0035 });
  }

  useEffect(() => {
    drawSteam().then((url) => document.documentElement.style.setProperty("--steam", `url(${url})`));
    settle(0);
    const reveal = setTimeout(() => setWords({ slide: 0, hidden: false }), calm() ? 0 : 900);

    let last = performance.now(), frame;
    const move = (time) => {
      frame = requestAnimationFrame(move);
      const passed = Math.min(time - last, 250); // after a hidden tab, go on where it stopped
      last = time;
      if (stage.next !== null) {
        stage.wiped += passed;
        const t = Math.min(stage.wiped / WIPE, 1), p = ease(t);
        slides.current[stage.next].style.maskImage = wipeMask(p);
        photo(stage.next, 1.12 - 0.08 * p, 2 * (1 - p));
        photo(stage.live, stage.from + 0.05 * p, -2 * p);
        mist.current.style.left = `${100 - (p * 135 - 17.5)}%`;
        mist.current.style.opacity = 0.95 * Math.sin(Math.PI * t);
        if (t === 1) settle(stage.next);
      } else if (!stage.still && scrollY < innerHeight) {
        stage.age += passed;
        photo(stage.live, 1.04 + Math.min(stage.age / 1000, 12) * 0.0035, stage.x, stage.y);
        if (stage.age > STAY) go(nextSlide(stage.live));
      }
    };
    if (!calm()) frame = requestAnimationFrame(move);

    const scroll = () => {
      hero.current.style.setProperty("--y", calm() ? 0 : Math.min(scrollY, innerHeight * 1.2));
      hero.current.style.setProperty("--yp", calm() ? 0 : Math.min(scrollY / innerHeight, 1.2));
    };
    const point = ({ clientX, clientY }) => Object.assign(stage, { x: (0.5 - clientX / innerWidth) * 1.2, y: (0.5 - clientY / innerHeight) });
    scroll();
    addEventListener("scroll", scroll, { passive: true });
    addEventListener("pointermove", point, { passive: true });
    return () => {
      cancelAnimationFrame(frame);
      clearTimeout(reveal);
      removeEventListener("scroll", scroll);
      removeEventListener("pointermove", point);
    };
  }, []);

  let count = 0;
  const caption = SLIDES[words.slide];
  return (
    <section ref={hero} className="hero intro" data-still={still}>
      <h1 className="sr-only">Dineflows turns a photo of a paper menu into a live table-ordering website for restaurants</h1>
      <div className="slides" aria-hidden="true">
        {SLIDES.map(({ title, shift }, slide) => (
          <div key={slide} ref={(element) => { slides.current[slide] = element; }} className="slide">
            <div className="photo" style={{ "--shift": shift }}><Scene number={slide} /></div>
            <p className={`title ${title.length > 1 ? "title-two" : ""}`}>
              {title.map((line, row) => (
                <span key={row} className={title.length > 1 ? "block" : undefined}>
                  {line.map((word) => <span key={word}><span className="word"><span style={{ "--n": count++ % 4 }}>{word}</span></span>{" "}</span>)}
                </span>
              ))}
            </p>
          </div>
        ))}
        <div ref={mist} className="mist" />
      </div>
      <div className="top-bank" aria-hidden="true"><div className="steam steam-front" /></div>
      <div className="bank" aria-hidden="true"><div className="steam steam-back" /><div className="steam steam-front" /></div>
      <div className="melt" />

      <div className="rail" role="group" aria-label="Choose a scene" style={{ "--k": THUMBS.findIndex(({ slide }) => slide === active) }}>
        <div className="lit" data-hidden={words.hidden}>
          <span className="halo" style={{ "--r": "5vw" }} /><span className="halo" style={{ "--r": "10.8vw" }} />
          <span className="connector" />
          <div className="caption">
            <span className="caption-bar" />
            <div className="caption-words">
              <p className="text-[clamp(26px,2.75vw,40px)] leading-tight font-light whitespace-nowrap">{caption.name}</p>
              <p className="mt-1 max-w-[250px] text-[clamp(13px,1vw,14.5px)] leading-snug font-medium">{caption.text}</p>
            </div>
          </div>
        </div>
        {THUMBS.map(({ slide, art, view }, i) => (
          <button key={art} type="button" className="thumb" style={{ "--n": i }} aria-pressed={slide === active} aria-label={SLIDES[slide].name} onClick={() => go(slide)}><Art id={art} view={view} /></button>
        ))}
        {!calm() && (
          <button type="button" onClick={() => setPaused(!paused)} aria-label={paused ? "Play the scenes" : "Pause the scenes"} className="relative z-1 grid size-11 shrink-0 place-items-center rounded-full bg-white/75 text-ink transition-colors hover:bg-white">
            {paused ? <Play className="size-4" /> : <Pause className="size-4" />}
          </button>
        )}
      </div>

      <div className="bar">
        <div>
          <p className="text-[21px] leading-tight font-semibold">One photo. The whole restaurant runs.</p>
          <p className="mt-1 text-[14px] font-medium text-muted">Menu, orders, kitchen, games and bill in one place</p>
        </div>
        <Button asChild className="h-[58px] rounded-2xl px-7 text-[17px] font-bold has-[>svg]:px-6">
          <a href="#how">See how it works <ArrowDown className="size-5" /></a>
        </Button>
      </div>
    </section>
  );
}

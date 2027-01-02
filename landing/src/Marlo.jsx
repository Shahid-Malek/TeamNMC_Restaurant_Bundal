import { useEffect, useRef, useState } from "react";
import { back, bowl, steam } from "./art.jsx";

const DARK = "#2A1710";
const line = { fill: "none", stroke: DARK, strokeWidth: 3.6, strokeLinecap: "round", strokeLinejoin: "round" };

const Eye = ({ x, size = 1 }) => <><ellipse cx={x} cy="108" rx={8.5 * size} ry={10 * size} fill={DARK} /><circle cx={x + 2.6} cy={108 - 3.6 * size} r={2.9 * size} fill="#fff" /></>;
const Goggle = ({ x }) => <><circle cx={x} cy="106" r="13.5" fill="#fff" stroke={DARK} strokeWidth="2.6" /><circle cx={x} cy="106" r="5.4" fill={DARK} className="roll" /></>;

const EYES = {
  open: <g className="blink"><Eye x={80} /><Eye x={120} /></g>,
  aside: <g className="aside"><Eye x={80} /><Eye x={120} /></g>,
  wide: <><Eye x={80} size={1.35} /><Eye x={120} size={1.35} /></>,
  wink: <><Eye x={80} /><path d="M110 109Q120 101 130 109" {...line} /></>,
  happy: <path d="M70 111Q80 97 90 111M110 111Q120 97 130 111" {...line} />,
  tight: <path d="M72 101L88 108L72 115M128 101L112 108L128 115" {...line} />,
  silly: <><Goggle x={81} /><Goggle x={120} /></>,
};
const Tongue = ({ x }) => <path d={`M${x - 5.5} 122V131a5.5 5.5 0 0 0 11 0V122Z`} fill="#ef5b6b" stroke={DARK} strokeWidth="2.4" strokeLinejoin="round" className="tongue" />;
const MOUTHS = {
  smile: <path d="M92 117Q100 126 108 117" {...line} />,
  grin: <><path d="M86 117H114Q112 134 100 134T86 117Z" fill="#6b1a12" stroke={DARK} strokeWidth="2.6" strokeLinejoin="round" /><path d="M91.5 129.5Q100 122 108.5 129.5Q105 133 100 133T91.5 129.5Z" fill="#ef5b6b" /></>,
  oh: <ellipse cx="100" cy="125" rx="5.5" ry="7.5" fill="#6b1a12" stroke={DARK} strokeWidth="2.6" />,
  cheeky: <><Tongue x={103} /><path d="M89 119Q100 127 111 119" {...line} /></>,
  smirk: <path d="M91 121Q103 125 110 115" {...line} />,
  wave: <path d="M86 122q4.7-6 9.3 0t9.3 0t9.3 0" {...line} />,
};
const BROWS = {
  up: <path d="M70 88Q80 81 90 88M110 88Q120 81 130 88" {...line} />,
  one: <path d="M70 97L89 98M111 91Q121 82 131 89" {...line} />,
};

/** The faces that Marlo makes, one after the other. In between comes the friendly one. */
export const FACES = [
  { eyes: "open", mouth: "smile", ms: 2600 },
  { eyes: "wink", mouth: "cheeky", ms: 1500, moves: "tilt" },
  { eyes: "aside", mouth: "smirk", brows: "one", ms: 2400 },
  { eyes: "wide", mouth: "oh", brows: "up", ms: 1300, moves: "jump" },
  { eyes: "happy", mouth: "grin", ms: 1900, moves: "laugh" },
  { eyes: "open", mouth: "smile", ms: 2200 },
  { eyes: "silly", mouth: "cheeky", ms: 2400, moves: "wobble" },
  { eyes: "tight", mouth: "wave", ms: 1500, moves: "shiver" },
];

/** Marlo, the steam that rises from a brass bowl. Nothing happens until somebody can see it, or with reduced motion. */
export default function Marlo({ className = "" }) {
  const figure = useRef(null);
  const [at, setAt] = useState(0), [seen, setSeen] = useState(false);
  useEffect(() => {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const watch = new IntersectionObserver(([{ isIntersecting }]) => setSeen(isIntersecting), { threshold: 0.5 });
    watch.observe(figure.current);
    return () => watch.disconnect();
  }, []);
  useEffect(() => {
    if (!seen) return;
    const next = setTimeout(() => setAt((at + 1) % FACES.length), FACES[at].ms);
    return () => clearTimeout(next);
  }, [at, seen]);

  const { eyes, mouth, brows, moves } = FACES[at];
  const layer = (href) => <image href={href} x="28" y="14" width="144" height="184" />;
  return (
    <svg ref={figure} viewBox="28 2 144 162" className={`marlo-face ${className}`} data-eyes={eyes} role="img" aria-label="Marlo, the steam that rises from a brass bowl">
      {layer(back)}
      <g key={at} className={moves}>
        <g className="sway">
          {layer(steam)}
          <g className="face">{BROWS[brows]}{EYES[eyes]}{MOUTHS[mouth]}</g>
        </g>
      </g>
      {layer(bowl)}
    </svg>
  );
}

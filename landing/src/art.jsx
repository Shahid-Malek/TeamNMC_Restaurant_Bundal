import { useId } from "react";
import back from "../../web/public/bot/back.svg";
import bowl from "../../web/public/bot/bowl.svg";
import eyes from "../../web/public/bot/eyes.svg";
import mouth from "../../web/public/bot/mouth.svg";
import steam from "../../web/public/bot/steam.svg";

/** The eight-pointed star of the app, 64 x 64. */
export const STAR = "M64 32L54.6 41.4V54.6H41.4L32 64L22.6 54.6H9.4V41.4L0 32L9.4 22.6V9.4H22.6L32 0L41.4 9.4H54.6V22.6Z";

// A real code for the GitHub page, 29 x 29, made with segno: segno.make(REPO, error="m")
export const QR = "M0 0h7v1h-7zM9 0h1v1h-1zM11 0h4v1h-4zM18 0h1v1h-1zM22 0h7v1h-7zM0 1h1v1h-1zM6 1h1v1h-1zM8 1h3v1h-3zM12 1h3v1h-3zM16 1h1v1h-1zM18 1h1v1h-1zM20 1h1v1h-1zM22 1h1v1h-1zM28 1h1v1h-1zM0 2h1v1h-1zM2 2h3v1h-3zM6 2h1v1h-1zM8 2h2v1h-2zM12 2h1v1h-1zM15 2h2v1h-2zM18 2h1v1h-1zM22 2h1v1h-1zM24 2h3v1h-3zM28 2h1v1h-1zM0 3h1v1h-1zM2 3h3v1h-3zM6 3h1v1h-1zM8 3h3v1h-3zM13 3h1v1h-1zM16 3h2v1h-2zM20 3h1v1h-1zM22 3h1v1h-1zM24 3h3v1h-3zM28 3h1v1h-1zM0 4h1v1h-1zM2 4h3v1h-3zM6 4h1v1h-1zM10 4h1v1h-1zM12 4h2v1h-2zM16 4h5v1h-5zM22 4h1v1h-1zM24 4h3v1h-3zM28 4h1v1h-1zM0 5h1v1h-1zM6 5h1v1h-1zM14 5h1v1h-1zM18 5h1v1h-1zM22 5h1v1h-1zM28 5h1v1h-1zM0 6h7v1h-7zM8 6h1v1h-1zM10 6h1v1h-1zM12 6h1v1h-1zM14 6h1v1h-1zM16 6h1v1h-1zM18 6h1v1h-1zM20 6h1v1h-1zM22 6h7v1h-7zM8 7h2v1h-2zM12 7h1v1h-1zM15 7h2v1h-2zM0 8h1v1h-1zM6 8h1v1h-1zM8 8h1v1h-1zM11 8h4v1h-4zM17 8h1v1h-1zM19 8h1v1h-1zM21 8h2v1h-2zM25 8h3v1h-3zM2 9h2v1h-2zM5 9h1v1h-1zM9 9h1v1h-1zM13 9h3v1h-3zM18 9h2v1h-2zM21 9h1v1h-1zM23 9h2v1h-2zM26 9h2v1h-2zM2 10h1v1h-1zM4 10h1v1h-1zM6 10h5v1h-5zM13 10h4v1h-4zM20 10h1v1h-1zM24 10h1v1h-1zM2 11h4v1h-4zM11 11h2v1h-2zM14 11h1v1h-1zM18 11h2v1h-2zM21 11h1v1h-1zM25 11h1v1h-1zM0 12h5v1h-5zM6 12h1v1h-1zM8 12h1v1h-1zM11 12h1v1h-1zM16 12h1v1h-1zM18 12h2v1h-2zM22 12h2v1h-2zM28 12h1v1h-1zM0 13h1v1h-1zM2 13h2v1h-2zM5 13h1v1h-1zM7 13h2v1h-2zM10 13h2v1h-2zM14 13h5v1h-5zM20 13h1v1h-1zM22 13h3v1h-3zM27 13h2v1h-2zM0 14h1v1h-1zM2 14h1v1h-1zM5 14h2v1h-2zM12 14h4v1h-4zM20 14h2v1h-2zM24 14h3v1h-3zM0 15h1v1h-1zM2 15h1v1h-1zM4 15h1v1h-1zM9 15h1v1h-1zM19 15h1v1h-1zM23 15h2v1h-2zM26 15h1v1h-1zM28 15h1v1h-1zM0 16h2v1h-2zM3 16h2v1h-2zM6 16h5v1h-5zM13 16h3v1h-3zM19 16h1v1h-1zM21 16h1v1h-1zM23 16h1v1h-1zM25 16h2v1h-2zM0 17h2v1h-2zM3 17h1v1h-1zM5 17h1v1h-1zM7 17h4v1h-4zM14 17h1v1h-1zM16 17h4v1h-4zM22 17h3v1h-3zM26 17h3v1h-3zM0 18h2v1h-2zM3 18h1v1h-1zM5 18h2v1h-2zM8 18h1v1h-1zM10 18h1v1h-1zM14 18h2v1h-2zM17 18h1v1h-1zM19 18h1v1h-1zM24 18h2v1h-2zM28 18h1v1h-1zM0 19h1v1h-1zM4 19h2v1h-2zM7 19h1v1h-1zM14 19h3v1h-3zM20 19h1v1h-1zM22 19h1v1h-1zM0 20h1v1h-1zM2 20h1v1h-1zM4 20h1v1h-1zM6 20h1v1h-1zM8 20h1v1h-1zM10 20h1v1h-1zM17 20h1v1h-1zM19 20h6v1h-6zM26 20h3v1h-3zM8 21h2v1h-2zM12 21h1v1h-1zM14 21h3v1h-3zM18 21h1v1h-1zM20 21h1v1h-1zM24 21h2v1h-2zM0 22h7v1h-7zM9 22h1v1h-1zM11 22h1v1h-1zM15 22h2v1h-2zM18 22h3v1h-3zM22 22h1v1h-1zM24 22h3v1h-3zM0 23h1v1h-1zM6 23h1v1h-1zM10 23h1v1h-1zM15 23h1v1h-1zM19 23h2v1h-2zM24 23h1v1h-1zM27 23h1v1h-1zM0 24h1v1h-1zM2 24h3v1h-3zM6 24h1v1h-1zM11 24h4v1h-4zM16 24h1v1h-1zM19 24h7v1h-7zM27 24h1v1h-1zM0 25h1v1h-1zM2 25h3v1h-3zM6 25h1v1h-1zM12 25h1v1h-1zM15 25h7v1h-7zM25 25h2v1h-2zM28 25h1v1h-1zM0 26h1v1h-1zM2 26h3v1h-3zM6 26h1v1h-1zM10 26h1v1h-1zM13 26h1v1h-1zM15 26h2v1h-2zM19 26h9v1h-9zM0 27h1v1h-1zM6 27h1v1h-1zM10 27h3v1h-3zM18 27h1v1h-1zM22 27h2v1h-2zM25 27h2v1h-2zM28 27h1v1h-1zM0 28h7v1h-7zM8 28h1v1h-1zM10 28h2v1h-2zM13 28h1v1h-1zM15 28h1v1h-1zM17 28h1v1h-1zM19 28h1v1h-1zM22 28h3v1h-3zM26 28h1v1h-1z";

// The pictures of the detail pages and the cards: real photos with real screens of the app on them, 406 x 536.
const Photo = ({ name, x = 0, y = 0, width, height }) => <image href={`./photos/${name}.webp`} x={x} y={y} width={width} height={height} preserveAspectRatio="xMidYMid slice" />;

const Shade = (place) => <rect {...place} fill="#1a0705" opacity=".55" filter="url(#soft)" />;

function Phone({ x, y, width, screen, turn = 0 }) {
  const height = width * 2.07, edge = width * 0.042, id = useId();
  const inside = { x: x + edge, y: y + edge, width: width - 2 * edge, height: height - 2 * edge, rx: width * 0.11 };
  return (
    <g transform={`rotate(${turn} ${x + width / 2} ${y + height / 2})`}>
      <Shade x={x} y={y + width * 0.08} width={width} height={height} rx={width * 0.15} />
      <rect x={x} y={y} width={width} height={height} rx={width * 0.15} fill="#0c0b0d" stroke="#57535a" strokeWidth=".8" />
      <clipPath id={id}><rect {...inside} /></clipPath>
      <g clipPath={`url(#${id})`}><Photo name={`app-${screen}`} {...inside} /></g>
    </g>
  );
}

const Paper = () => <><Photo name="paper" x={-400} y={-190} width={1090} height={727} /><Phone x={22} y={34} width={138} screen="menu" turn={-5} /></>;

const TableCode = () => (
  <>
    <Photo name="table" x={-190} width={715} height={536} />
    <g transform="rotate(-5 125 190)">
      <Shade x={42} y={92} width={166} height={212} rx={9} />
      <rect x={42} y={78} width={166} height={212} rx={9} fill="#fff" />
      <text x={125} y={112} textAnchor="middle" fontSize="27" fontWeight="850" letterSpacing="-.8" fill="#1d1a1c">Table 3</text>
      <text x={125} y={127} textAnchor="middle" fontSize="10.5" fontWeight="650" fill="#1d1a1c">Scan to see the menu</text>
      <path d={QR} transform="translate(56.95 138) scale(4.69)" fill="#1d1a1c" shapeRendering="crispEdges" />
    </g>
    <Phone x={238} y={46} width={138} screen="welcome" turn={5} />
  </>
);

const Marlo = () => (
  <>
    <rect width="406" height="536" fill="#cf0038" />
    <Photo name="thali" x={-60} y={10} width={620} height={620} />
    <Phone x={204} y={26} width={154} screen="marlo" turn={3} />
    <g transform="rotate(-4 110 100)">
      <Shade x={24} y={62} width={172} height={74} rx={18} />
      <path d="M42 56H178A18 18 0 0 1 196 74V126A6 6 0 0 1 190 132H42A18 18 0 0 1 24 114V74A18 18 0 0 1 42 56Z" fill="#fff" />
      <text fontSize="19" fontWeight="750" fill="#1d1a1c"><tspan x={40} y={88}>Dinner for 4,</tspan><tspan x={40} y={112}>veg and non-veg</tspan></text>
    </g>
  </>
);

const Order = () => <><Photo name="tikka" x={-420} y={-20} width={1000} height={571} /><Phone x={226} y={20} width={156} screen="dish" turn={4} /></>;

const Kitchen = () => (
  <>
    <Photo name="pans" x={-330} y={-10} width={830} height={553} />
    <Shade x={12} y={108} width={382} height={238} rx={11} />
    <rect x={10} y={92} width={386} height={252} rx={11} fill="#0c0b0d" stroke="#6b656c" strokeWidth=".8" />
    <Photo name="app-kitchen-after" x={16} y={98} width={374} height={240.9} />
  </>
);

const Games = () => (
  <>
    <rect width="406" height="536" fill="#16d1b0" />
    <circle cx={203} cy={170} r={140} fill="#032b25" opacity=".5" filter="url(#soft)" />
    <Photo name="app-frame" x={58} y={12} width={290} height={290} />
    <g transform="rotate(-18 203 157)"><Photo name="app-wheel" x={82.6} y={36.6} width={240.8} height={240.8} /></g>
    <circle cx={203} cy={157} r={25} fill="#d61f45" stroke="#e8e9ee" strokeWidth="4.5" />
    <text x={203} y={161} textAnchor="middle" fontSize="11" fontWeight="800" fill="#fff">SPIN</text>
    <path d="M203 46C194 46 188 40 188 31S194 17 203 17 218 22 218 31C218 42 203 62 203 62Z" fill="#f6ae2d" stroke="#5a3a05" />
    <Phone x={10} y={196} width={124} screen="tictactoe" turn={-7} />
    <Phone x={272} y={196} width={124} screen="reaction" turn={7} />
  </>
);

const Bill = () => <><Photo name="hands" x={-250} width={868} height={536} /><Phone x={116} y={14} width={174} screen="split" turn={-3} /></>;

const Loyalty = () => (
  <>
    <Photo name="sweets" x={-170} width={715} height={536} />
    <g transform="rotate(-5 203 180)">
      <Shade x={26} y={92} width={354} height={218} rx={18} />
      <Photo name="app-card" x={26} y={74} width={354} height={223.5} />
    </g>
  </>
);

const ART = { "menu-photo": Paper, "table-code": TableCode, marlo: Marlo, order: Order, kitchen: Kitchen, games: Games, "split-bill": Bill, loyalty: Loyalty };

/** The picture of a feature, or the part of it that `view` names. */
export function Art({ id, view = "0 0 406 536" }) {
  const Picture = ART[id];
  return <svg viewBox={view} preserveAspectRatio="xMidYMin slice" aria-hidden="true"><Picture /></svg>;
}

/** The soft shadow of all pictures. Once on the page. */
export const Defs = () => <svg width="0" height="0" className="absolute" aria-hidden="true"><filter id="soft" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="9" /></filter></svg>;

export { back, bowl, eyes, mouth, steam };

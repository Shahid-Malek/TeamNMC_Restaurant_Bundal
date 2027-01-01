// What each page of the meal shows: real photos (see README.md) and real screens of the app.
// Everything moves with the scroll position, through the CSS variables --coming, --play and --leaving of its page.
import { QR, STAR } from "./art.jsx";
import { qrSteps, rupees, splitBill } from "./rules.js";

const Picture = ({ name, ...rest }) => <img src={`./photos/${name}.webp`} alt="" loading="lazy" decoding="async" draggable="false" {...rest} />;

/** A photo over the whole page, with a smaller one for phones. */
const Full = ({ name, className = "" }) => (
  <picture>
    <source media="(width <= 1000px) and (orientation: portrait)" srcSet={`./photos/${name}-s.webp`} />
    <Picture name={name} className={`full ${className}`} />
  </picture>
);

const Phone = ({ screen, className = "", children }) => (
  <div className={`phone ${className}`}><div><Picture name={`app-${screen}`} width="780" height="1688" />{children}</div></div>
);

// Where each dish is on the phone, in percent of its height: from, to, and the line that the words fly to.
const DISHES = [
  { name: "Paneer Tikka", price: 220, from: 16.5, to: 41, line: 25 },
  { name: "Dal Tadka", price: 180, from: 41, to: 63, line: 50.5 },
  { name: "Butter Chicken", price: 280, from: 63, to: 79.6, line: 66.5 },
  { name: "Chicken Curry", price: 260, from: 79.6, to: 92.5, line: 83 },
];

function Scan() {
  return (
    <>
      <Picture name="dal" className="dal" />
      <div className="scan">
        <div className="paper">
          <p className="paper-name">The Bestro Cafe</p>
          <p className="paper-sub">Lunch and dinner</p>
          {DISHES.map(({ name, price, line }, n) => (
            <p key={name} className="paper-line" style={{ "--n": n }}>
              <span>{name}</span><i /><span>{price}</span>
              <b style={{ "--line": line }}><span>{name}</span><span>{price}</span></b>
            </p>
          ))}
          <p className="paper-line"><span>Butter Naan</span><i /><span>60</span></p>
          <p className="paper-line"><span>Sweet Lassi</span><i /><span>80</span></p>
          <div className="beam" />
        </div>
        <Phone screen="menu">
          {DISHES.map(({ name, from, to }, n) => <span key={name} className="blank" style={{ "--n": n, top: `${from}%`, height: `${to - from}%` }} />)}
        </Phone>
      </div>
    </>
  );
}

/** The code builds itself with the scroll, `--play`. */
const CODE = qrSteps(QR, 24);
const Code = () => <svg viewBox="-1 -1 31 31" className="code">{CODE.map((d, n) => <path key={n} d={d} style={{ "--n": n }} shapeRendering="crispEdges" />)}</svg>;

function TableCode() {
  return (
    <>
      <Full name="table" />
      <div className="shade" />
      <div className="table-code">
        <div className="stand">
          <p>Table 3</p>
          <small>Scan to see the menu</small>
          <Code />
        </div>
        <Phone screen="welcome"><div className="finder"><div><Code /></div></div></Phone>
      </div>
    </>
  );
}

const Marlo = () => (
  <>
    <Picture name="thali" className="thali" />
    <div className="marlo">
      <Phone screen="marlo" />
      <p className="ask">Dinner for 4, veg and non-veg</p>
    </div>
  </>
);

/** Two taps choose a dish: the plus on the menu, then "Half". */
const Order = () => (
  <>
    <Full name="tikka" className="near" />
    <div className="shade" />
    <Phone screen="menu" className="dish">
      <div className="taps">
        <div className="dim" />
        <div className="sheet"><Picture name="app-open" /><Picture name="app-half" className="half" /></div>
        <i className="tap" />
      </div>
    </Phone>
  </>
);

const Kitchen = () => (
  <>
    <Full name="fire" className="fire" />
    <div className="pass">
      <div className="tablet"><div><Picture name="app-kitchen-before" width="1700" height="1095" /><Picture name="app-kitchen-after" className="after" width="1700" height="1095" /></div></div>
      <Phone screen="sent" />
      <Picture name="app-ticket" className="flying" />
    </div>
  </>
);

const Games = () => (
  <div className="wheel">
    <Picture name="app-frame" />
    <Picture name="app-wheel" className="turning" />
    <span className="hub">Spin</span>
    <svg viewBox="0 0 40 60" className="pointer"><path d="M20 1C31 1 39 9 39 19 39 30 20 59 20 59S1 30 1 19C1 9 9 1 20 1Z" fill="#f6ae2d" stroke="#5a3a05" strokeWidth="1.5" /><circle cx="20" cy="18" r="6" fill="#3a3e46" /></svg>
  </div>
);

const BILL = [["1 Paneer Tikka", 22000], ["1 Butter Chicken", 28000], ["1 Dal Tadka", 18000], ["4 Butter Naan", 24000], ["1 Sweet Lassi", 8000]];
const SHARES = splitBill(BILL.reduce((sum, [, paise]) => sum + paise, 0), 3);

const Bill = () => (
  <div className="bill">
    {SHARES.map((_, strip) => ( // the same bill three times, each time a third of it
      <div key={strip} className="strip" style={{ "--n": strip - 1 }}><div style={{ clipPath: `inset(0 ${(2 - strip) * 100 / 3}% 0 ${strip * 100 / 3}%)` }}>
        <p className="bill-name">The Bestro Cafe</p>
        <p className="bill-sub">Table 3</p>
        {BILL.map(([dish, paise]) => <p key={dish} className="bill-line"><span>{dish}</span><span>{rupees(paise)}</span></p>)}
        <p className="bill-line bill-total"><span>Total</span><span>{rupees(SHARES.reduce((sum, share) => sum + share))}</span></p>
        <div className="shares">{SHARES.map((share, n) => <p key={n}><small>Share {n + 1}</small>{rupees(share)}</p>)}</div>
      </div></div>
    ))}
  </div>
);

const Split = () => <><div className="cloth"><Full name="dinner" /></div><Bill /></>;

const Loyalty = () => (
  <>
    <Full name="sweets" />
    <div className="shade" />
    <div className="stamps">
      <Picture name="app-card" width="1050" height="663" />
      <Picture name="app-six" className="six" />
      <svg viewBox="-32 -32 64 64" className="stamp">
        <linearGradient id="gold" x2="1" y2="1"><stop stopColor="#ffb377" /><stop offset=".5" stopColor="#fb923c" /><stop offset="1" stopColor="#b9692a" /></linearGradient>
        <circle r="30" className="ring" />
        {[...Array(8)].map((_, n) => <path key={n} d={STAR} className="spark" style={{ "--n": n }} />)}
        <g className="star"><path d={STAR} transform="translate(-32 -32)" fill="url(#gold)" /><path d={STAR} transform="translate(-20.5 -20.5) scale(.64)" fill="none" stroke="#9a5420" strokeWidth="1.6" /></g>
      </svg>
    </div>
  </>
);

/** `enter`: how the page takes the place of the last one. `extra`: screens that it stays locked while its big moment plays. */
export const SCENES = {
  "menu-photo": { Scene: Scan, enter: "slide", tone: "turmeric", extra: 1 },
  "table-code": { Scene: TableCode, enter: "circle", tone: "magenta", extra: 1 },
  marlo: { Scene: Marlo, enter: "slide", tone: "chilli" },
  order: { Scene: Order, enter: "split", tone: "char" },
  kitchen: { Scene: Kitchen, enter: "slide", tone: "fire", extra: 1 },
  games: { Scene: Games, enter: "wipe", tone: "mint" },
  "split-bill": { Scene: Split, enter: "slide", tone: "tomato", extra: 1 },
  loyalty: { Scene: Loyalty, enter: "circle", tone: "plum", extra: 1 },
};

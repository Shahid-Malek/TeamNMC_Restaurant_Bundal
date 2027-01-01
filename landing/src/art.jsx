// The drawn pictures of the eight features, 406 x 536. The lower third is quiet, because the words of a card go there.
// Gradients are in <Defs>, once for the whole page, so that the same picture can be on it several times.
import back from "../../web/public/bot/back.svg";
import bowl from "../../web/public/bot/bowl.svg";
import eyes from "../../web/public/bot/eyes.svg";
import mouth from "../../web/public/bot/mouth.svg";
import steam from "../../web/public/bot/steam.svg";

/** The eight-pointed star of the app, 64 x 64. */
export const STAR = "M64 32L54.6 41.4V54.6H41.4L32 64L22.6 54.6H9.4V41.4L0 32L9.4 22.6V9.4H22.6L32 0L41.4 9.4H54.6V22.6Z";

// A real code for the GitHub page, 29 x 29, made with segno: segno.make(REPO, error="m")
export const QR = "M0 0h7v1h-7zM9 0h1v1h-1zM11 0h4v1h-4zM18 0h1v1h-1zM22 0h7v1h-7zM0 1h1v1h-1zM6 1h1v1h-1zM8 1h3v1h-3zM12 1h3v1h-3zM16 1h1v1h-1zM18 1h1v1h-1zM20 1h1v1h-1zM22 1h1v1h-1zM28 1h1v1h-1zM0 2h1v1h-1zM2 2h3v1h-3zM6 2h1v1h-1zM8 2h2v1h-2zM12 2h1v1h-1zM15 2h2v1h-2zM18 2h1v1h-1zM22 2h1v1h-1zM24 2h3v1h-3zM28 2h1v1h-1zM0 3h1v1h-1zM2 3h3v1h-3zM6 3h1v1h-1zM8 3h3v1h-3zM13 3h1v1h-1zM16 3h2v1h-2zM20 3h1v1h-1zM22 3h1v1h-1zM24 3h3v1h-3zM28 3h1v1h-1zM0 4h1v1h-1zM2 4h3v1h-3zM6 4h1v1h-1zM10 4h1v1h-1zM12 4h2v1h-2zM16 4h5v1h-5zM22 4h1v1h-1zM24 4h3v1h-3zM28 4h1v1h-1zM0 5h1v1h-1zM6 5h1v1h-1zM14 5h1v1h-1zM18 5h1v1h-1zM22 5h1v1h-1zM28 5h1v1h-1zM0 6h7v1h-7zM8 6h1v1h-1zM10 6h1v1h-1zM12 6h1v1h-1zM14 6h1v1h-1zM16 6h1v1h-1zM18 6h1v1h-1zM20 6h1v1h-1zM22 6h7v1h-7zM8 7h2v1h-2zM12 7h1v1h-1zM15 7h2v1h-2zM0 8h1v1h-1zM6 8h1v1h-1zM8 8h1v1h-1zM11 8h4v1h-4zM17 8h1v1h-1zM19 8h1v1h-1zM21 8h2v1h-2zM25 8h3v1h-3zM2 9h2v1h-2zM5 9h1v1h-1zM9 9h1v1h-1zM13 9h3v1h-3zM18 9h2v1h-2zM21 9h1v1h-1zM23 9h2v1h-2zM26 9h2v1h-2zM2 10h1v1h-1zM4 10h1v1h-1zM6 10h5v1h-5zM13 10h4v1h-4zM20 10h1v1h-1zM24 10h1v1h-1zM2 11h4v1h-4zM11 11h2v1h-2zM14 11h1v1h-1zM18 11h2v1h-2zM21 11h1v1h-1zM25 11h1v1h-1zM0 12h5v1h-5zM6 12h1v1h-1zM8 12h1v1h-1zM11 12h1v1h-1zM16 12h1v1h-1zM18 12h2v1h-2zM22 12h2v1h-2zM28 12h1v1h-1zM0 13h1v1h-1zM2 13h2v1h-2zM5 13h1v1h-1zM7 13h2v1h-2zM10 13h2v1h-2zM14 13h5v1h-5zM20 13h1v1h-1zM22 13h3v1h-3zM27 13h2v1h-2zM0 14h1v1h-1zM2 14h1v1h-1zM5 14h2v1h-2zM12 14h4v1h-4zM20 14h2v1h-2zM24 14h3v1h-3zM0 15h1v1h-1zM2 15h1v1h-1zM4 15h1v1h-1zM9 15h1v1h-1zM19 15h1v1h-1zM23 15h2v1h-2zM26 15h1v1h-1zM28 15h1v1h-1zM0 16h2v1h-2zM3 16h2v1h-2zM6 16h5v1h-5zM13 16h3v1h-3zM19 16h1v1h-1zM21 16h1v1h-1zM23 16h1v1h-1zM25 16h2v1h-2zM0 17h2v1h-2zM3 17h1v1h-1zM5 17h1v1h-1zM7 17h4v1h-4zM14 17h1v1h-1zM16 17h4v1h-4zM22 17h3v1h-3zM26 17h3v1h-3zM0 18h2v1h-2zM3 18h1v1h-1zM5 18h2v1h-2zM8 18h1v1h-1zM10 18h1v1h-1zM14 18h2v1h-2zM17 18h1v1h-1zM19 18h1v1h-1zM24 18h2v1h-2zM28 18h1v1h-1zM0 19h1v1h-1zM4 19h2v1h-2zM7 19h1v1h-1zM14 19h3v1h-3zM20 19h1v1h-1zM22 19h1v1h-1zM0 20h1v1h-1zM2 20h1v1h-1zM4 20h1v1h-1zM6 20h1v1h-1zM8 20h1v1h-1zM10 20h1v1h-1zM17 20h1v1h-1zM19 20h6v1h-6zM26 20h3v1h-3zM8 21h2v1h-2zM12 21h1v1h-1zM14 21h3v1h-3zM18 21h1v1h-1zM20 21h1v1h-1zM24 21h2v1h-2zM0 22h7v1h-7zM9 22h1v1h-1zM11 22h1v1h-1zM15 22h2v1h-2zM18 22h3v1h-3zM22 22h1v1h-1zM24 22h3v1h-3zM0 23h1v1h-1zM6 23h1v1h-1zM10 23h1v1h-1zM15 23h1v1h-1zM19 23h2v1h-2zM24 23h1v1h-1zM27 23h1v1h-1zM0 24h1v1h-1zM2 24h3v1h-3zM6 24h1v1h-1zM11 24h4v1h-4zM16 24h1v1h-1zM19 24h7v1h-7zM27 24h1v1h-1zM0 25h1v1h-1zM2 25h3v1h-3zM6 25h1v1h-1zM12 25h1v1h-1zM15 25h7v1h-7zM25 25h2v1h-2zM28 25h1v1h-1zM0 26h1v1h-1zM2 26h3v1h-3zM6 26h1v1h-1zM10 26h1v1h-1zM13 26h1v1h-1zM15 26h2v1h-2zM19 26h9v1h-9zM0 27h1v1h-1zM6 27h1v1h-1zM10 27h3v1h-3zM18 27h1v1h-1zM22 27h2v1h-2zM25 27h2v1h-2zM28 27h1v1h-1zM0 28h7v1h-7zM8 28h1v1h-1zM10 28h2v1h-2zM13 28h1v1h-1zM15 28h1v1h-1zM17 28h1v1h-1zM19 28h1v1h-1zM22 28h3v1h-3zM26 28h1v1h-1z";

const range = (count) => Array.from({ length: count }, (_, i) => i);
const ink = "#1d1a1c", terra = "#C2410C", veg = "#15803D";
const serif = { fontFamily: "Gilda Display, Georgia, serif" };

export function Defs() {
  const down = (id, ...stops) => <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">{stops.map(([at, color, opacity = 1]) => <stop key={at} offset={at} stopColor={color} stopOpacity={opacity} />)}</linearGradient>;
  const glow = (id, ...stops) => <radialGradient id={id}>{stops.map(([at, color, opacity = 1]) => <stop key={at} offset={at} stopColor={color} stopOpacity={opacity} />)}</radialGradient>;
  return (
    <svg width="0" height="0" className="absolute" aria-hidden="true">
      <defs>
        {down("wood", [0, "#b0684d"], [0.6, "#8a4638"], [1, "#5b2b2c"])}
        {down("paper", [0, "#fffaf1"], [1, "#f4e2cd"])}
        {down("dusk", [0, "#5d4259"], [0.45, "#b4636a"], [0.75, "#ec9a72"], [1, "#8c4a50"])}
        {down("cloth", [0, "#fff3e6"], [1, "#d99a82"])}
        {down("ember", [0, "#d9602f"], [0.6, "#a93c17"], [1, "#6b2413"])}
        {down("dawn", [0, "#fbdcc4"], [0.6, "#f0a582"], [1, "#b65f55"])}
        {down("pass", [0, "#1d4f4d"], [0.6, "#12383a"], [1, "#0b2225"])}
        {down("steel", [0, "#f2f4f3"], [0.5, "#9fb0ae"], [1, "#5f7674"])}
        {down("arcade", [0, "#2c1524"], [0.6, "#1d1220"], [1, "#120c15"])}
        {down("sage", [0, "#d3e2d8"], [0.6, "#7faea4"], [1, "#2c6660"])}
        {down("plum", [0, "#7d5470"], [0.6, "#4d3049"], [1, "#2a1a2b"])}
        {down("gold", [0, "#ffe7ae"], [0.5, "#e6ab45"], [1, "#a86c18"])}
        {down("copper", [0, "#f0b287"], [0.5, "#c1683f"], [1, "#74331f"])}
        {down("tomato", [0, "#f58a55"], [1, "#c43f1c"])}
        {glow("light", [0, "#fff1cf"], [0.25, "#ffd594", 0.75], [1, "#ffb46a", 0])}
        {glow("red-light", [0, "#f0405a", 0.6], [1, "#d8243f", 0])}
        {glow("shade", [0, "#2a1210", 0.55], [1, "#2a1210", 0])}
        {glow("bowl-in", [0, "#f6a04d"], [0.7, "#d8591f"], [1, "#a63a12"])}
        {glow("white-light", [0, "#fff", 0.9], [1, "#fff", 0])}
      </defs>
    </svg>
  );
}

const Jali = ({ color, opacity, size = 58 }) => (
  <g fill="none" stroke={color} strokeWidth="1.8" opacity={opacity}>
    {range(Math.ceil(536 / size)).flatMap((row) => range(Math.ceil(406 / size)).map((column) => (
      <path key={`${row}-${column}`} d={STAR} transform={`translate(${column * size} ${row * size}) scale(${size / 64})`} />
    )))}
  </g>
);

const Mark = ({ x, y, meat }) => (
  <g transform={`translate(${x} ${y})`} stroke={meat ? "#9A3412" : veg} fill={meat ? "#9A3412" : veg}>
    <rect width="11" height="11" rx="2" fill="none" strokeWidth="1.6" />
    {meat ? <path d="M5.5 3L8.4 8H2.6Z" stroke="none" /> : <circle cx="5.5" cy="5.5" r="2.7" stroke="none" />}
  </g>
);

/** A bowl of curry from above. */
export const Bowl = ({ x, y, r }) => (
  <g transform={`translate(${x} ${y}) scale(${r / 50})`}>
    <ellipse cx="6" cy="12" rx="58" ry="54" fill="url(#shade)" />
    <circle r="50" fill="url(#gold)" /><circle r="45" fill="#8a4c17" /><circle r="43" fill="url(#bowl-in)" />
    {[[-16, -12, 20], [14, -16, -30], [2, 12, 40], [-20, 14, -12], [22, 12, 14]].map(([cx, cy, turn]) => (
      <rect key={turn} x={cx - 9} y={cy - 8} width="18" height="16" rx="4.5" fill="#fff0d2" stroke="#e1a25a" strokeWidth="1.5" transform={`rotate(${turn} ${cx} ${cy})`} />
    ))}
    {[[-2, -24, 30], [28, -2, 110], [-30, 0, 70], [6, 28, 200], [0, -4, 320]].map(([cx, cy, turn]) => (
      <path key={turn} d="M0 0C3 -6 9 -6 12 0C9 5 3 5 0 0Z" fill="#3f8f3c" transform={`translate(${cx} ${cy}) rotate(${turn})`} />
    ))}
    <path d="M-36 -22A43 43 0 0 1 -8 -42" fill="none" stroke="#fff" strokeWidth="3" strokeLinecap="round" opacity=".55" />
  </g>
);

function MenuPhoto() {
  const rows = [["Paneer Tikka", "220"], ["half", "130"], ["Masala Dosa", "120"], ["Dal Makhani", "190"], ["Garlic Naan", "60"], ["Sweet Lassi", "80"]];
  return (
    <>
      <rect width="406" height="536" fill="url(#wood)" />
      <g stroke="#4a201f" strokeOpacity=".35" fill="none">
        {[82, 176, 262, 344].map((x) => <path key={x} d={`M${x} 0V536`} strokeWidth="2.5" />)}
        {[20, 48, 120, 150, 210, 236, 300, 320, 378].map((x, i) => <path key={x} d={`M${x} ${i * 41 % 90}C${x + 9} 150 ${x - 8} 260 ${x + 5} 536`} strokeOpacity=".16" />)}
      </g>
      <circle cx="330" cy="20" r="250" fill="url(#light)" opacity=".5" />
      <g transform="rotate(-7 140 190)">
        <rect x="42" y="46" width="212" height="290" rx="4" fill="#2a1210" opacity=".35" />
        <rect x="34" y="36" width="212" height="290" rx="4" fill="url(#paper)" />
        <rect x="43" y="45" width="194" height="272" rx="2" fill="none" stroke="#b98a62" />
        <path d={STAR} transform="translate(130 54) scale(.32)" fill={terra} />
        <text x="140" y="103" textAnchor="middle" fontSize="27" fill={ink} style={serif}>Menu</text>
        {rows.map(([dish, price], row) => {
          const y = 136 + row * 31, half = dish === "half";
          return (
            <g key={dish} fontSize={half ? 12.5 : 14.5} fontWeight="600" fill={half ? "#7a5f52" : ink}>
              <text x={half ? 76 : 58} y={y}>{dish}</text>
              <path d={`M${half ? 106 : 152} ${y - 4}H190`} stroke="#b98a62" strokeWidth="1.5" strokeDasharray="1.5 4" />
              <text x="224" y={y} textAnchor="end">{price}</text>
            </g>
          );
        })}
      </g>
      <rect x="20" y="186" width="250" height="46" fill={terra} opacity=".16" /><path d="M20 232H270" stroke="#ff8a4c" strokeWidth="2.5" />
      <g fill="none" stroke="#fff" strokeWidth="4.5" strokeLinecap="round" strokeLinejoin="round">
        <path d="M18 62V26H54M238 26H274V62M274 304V340H238M54 340H18V304" />
      </g>
      <g>
        <rect x="246" y="208" width="140" height="134" rx="18" fill="#2a1210" opacity=".3" />
        <rect x="240" y="198" width="140" height="134" rx="18" fill="#fff" />
        <clipPath id="menu-dish"><rect x="248" y="206" width="124" height="66" rx="12" /></clipPath>
        <g clipPath="url(#menu-dish)"><rect x="248" y="206" width="124" height="66" fill="#f3c19f" /><Bowl x={310} y={244} r={38} /></g>
        <Mark x={252} y={282} /><text x="268" y="292" fontSize="13.5" fontWeight="700" fill={ink}>Paneer Tikka</text>
        <text x="252" y="316" fontSize="14" fontWeight="600" fill="#57534E">₹220</text>
        <circle cx="357" cy="312" r="12" fill={terra} /><path d="M351 312H363M357 306V318" stroke="#fff" strokeWidth="2.4" strokeLinecap="round" />
      </g>
    </>
  );
}

function TableCode() {
  return (
    <>
      <rect width="406" height="536" fill="url(#dusk)" />
      <circle cx="203" cy="200" r="230" fill="url(#light)" opacity=".55" />
      <g fill="#3f2a3d" opacity=".55"><path d="M0 250V150C0 90 36 62 62 52C88 62 124 90 124 150V250H106V152C106 104 80 82 62 74C44 82 18 104 18 152V250Z" /><path d="M282 250V150C282 90 318 62 344 52C370 62 406 90 406 150V250H388V152C388 104 362 82 344 74C326 82 300 104 300 152V250Z" /></g>
      <ellipse cx="203" cy="392" rx="270" ry="112" fill="#5d2e2f" /><ellipse cx="203" cy="380" rx="270" ry="112" fill="url(#cloth)" />
      <ellipse cx="206" cy="330" rx="124" ry="22" fill="url(#shade)" />
      <path d="M116 322L124 40H282L290 322Z" fill="#fffaf3" /><path d="M116 322L124 40H282L290 322Z" fill="none" stroke="#e5c7ac" />
      <path d="M290 322L282 40L300 52L318 316Z" fill="#d9b193" />
      <rect x="108" y="316" width="214" height="14" rx="5" fill="url(#copper)" />
      <text x="203" y="82" textAnchor="middle" fontSize="27" fill={ink} style={serif}>Table 3</text>
      <text x="203" y="103" textAnchor="middle" fontSize="13" fontWeight="600" fill="#57534E">Scan to see the menu</text>
      <rect x="132" y="112" width="142" height="142" fill="#fff" />
      <path d={QR} transform="translate(145 125) scale(4)" fill={ink} shapeRendering="crispEdges" />
      <text x="203" y="286" textAnchor="middle" fontSize="17" fontWeight="700" fill={terra}>The Bestro Cafe</text>
      <g>
        <circle cx="74" cy="266" r="78" fill="url(#light)" /><path d="M54 262H94L90 318C90 325 58 325 58 318Z" fill="#fff" opacity=".4" /><path d="M60 290H88L86 316C86 320 62 320 62 316Z" fill="#fff6e4" />
        <path d="M74 262C82 272 82 284 74 290C66 284 66 272 74 262Z" fill="#ffb545" /><path d="M74 272C78 278 78 284 74 288C70 284 70 278 74 272Z" fill="#fff6d8" />
      </g>
      <g transform="translate(352 300)"><ellipse cx="0" cy="52" rx="30" ry="8" fill="url(#shade)" /><path d="M-21 -36H21L16 44C16 51 -16 51 -16 44Z" fill="#fff" opacity=".35" /><path d="M-18.500 -10H18.500L15 42C15 47 -15 47 -15 42Z" fill="url(#tomato)" opacity=".9" /><ellipse cx="0" cy="-10" rx="18.500" ry="4" fill="#ffb07c" /></g>
    </>
  );
}

function Marlo() {
  return (
    <>
      <rect width="406" height="536" fill="url(#ember)" /><Jali color="#ffc48f" opacity=".28" />
      <circle cx="186" cy="230" r="220" fill="url(#light)" opacity=".75" />
      <ellipse cx="188" cy="352" rx="110" ry="16" fill="url(#shade)" />
      {[back, steam, eyes, mouth, bowl].map((layer) => <image key={layer} href={layer} x="84" y="88" width="207" height="264" />)}
      <g>
        <path d="M222 34H368A20 20 0 0 1 388 54V104A20 20 0 0 1 368 124H296L272 146V124H222A20 20 0 0 1 202 104V54A20 20 0 0 1 222 34Z" fill="#fff" />
        <text fontSize="19" fontWeight="600" fill={ink}><tspan x="222" y="72">Dinner for 4,</tspan><tspan x="222" y="100">veg and non-veg</tspan></text>
      </g>
      <g fontSize="15" fontWeight="700" fill={ink}>
        <rect x="18" y="150" width="104" height="34" rx="17" fill="#ffe9d2" /><text x="70" y="172" textAnchor="middle">Less spicy</text>
      </g>
    </>
  );
}

function Order() {
  const chip = (x, y, width, label, on) => (
    <g key={label}><rect x={x} y={y} width={width} height="28" rx="14" fill={on ? terra : "#fff"} stroke={on ? terra : "#d8cfc8"} strokeWidth="1.2" /><text x={x + width / 2} y={y + 19} textAnchor="middle" fontSize="13" fontWeight="700" fill={on ? "#fff" : ink}>{label}</text></g>
  );
  return (
    <>
      <rect width="406" height="536" fill="url(#dawn)" /><circle cx="203" cy="130" r="240" fill="url(#white-light)" opacity=".7" />
      <rect x="92" y="34" width="238" height="480" rx="38" fill="#2a1210" opacity=".28" />
      <rect x="84" y="20" width="238" height="480" rx="38" fill={ink} /><rect x="92" y="28" width="222" height="464" rx="31" fill="#FAF7F2" />
      <clipPath id="order-screen"><rect x="92" y="28" width="222" height="464" rx="31" /></clipPath>
      <g clipPath="url(#order-screen)">
        <rect x="92" y="28" width="222" height="140" fill="#f1b48f" /><Bowl x={203} y={112} r={62} />
      </g>
      <rect x="172" y="36" width="62" height="17" rx="8.500" fill={ink} />
      <Mark x={110} y={184} /><text x="128" y="196" fontSize="19" fill={ink} style={serif}>Paneer Tikka</text>
      <text x="110" y="222" fontSize="11.500" fontWeight="700" fill="#57534E">Size</text>{chip(110, 229, 78, "Half", false)}{chip(194, 229, 102, "Full", true)}
      <text x="110" y="276" fontSize="11.500" fontWeight="700" fill="#57534E">Spice</text>{chip(110, 283, 52, "Mild", false)}{chip(167, 283, 70, "Medium", false)}{chip(242, 283, 54, "Hot", true)}
      <rect x="110" y="324" width="186" height="40" rx="20" fill={terra} /><text x="203" y="349" textAnchor="middle" fontSize="15" fontWeight="700" fill="#fff">Add for ₹220.00</text>
    </>
  );
}

/** An order ticket with a torn lower edge. */
export const Ticket = ({ x, y, tone, title, table, rows, turn = 0, width = 116 }) => {
  const height = 62 + rows.length * 24;
  return (
    <g transform={`translate(${x} ${y}) rotate(${turn} ${width / 2} 0)`}>
      <path d={`M5 6H${width + 5}V${height + 6}H5Z`} fill="#03100f" opacity=".35" />
      <path d={`M0 0H${width}V${height}${range(8).map((i) => `l${-width / 16} 7l${-width / 16} -7`).join("")}V0Z`} fill="#fffaf3" />
      <rect width={width} height="42" fill={tone} />
      <text x="10" y="18" fontSize="14" fontWeight="800" fill={ink}>{title}</text><text x="10" y="34" fontSize="11.500" fontWeight="700" fill={ink}>{table}</text>
      {rows.map(([count, dish], row) => (
        <g key={dish} fontSize="12.500" fill={ink}><text x="10" y={64 + row * 24} fontWeight="800">{count}</text><text x="25" y={64 + row * 24} fontWeight="600">{dish}</text></g>
      ))}
      <rect x={width / 2 - 9} y="-12" width="18" height="20" rx="3" fill="url(#steel)" />
    </g>
  );
};

function Kitchen() {
  return (
    <>
      <rect width="406" height="536" fill="url(#pass)" />
      <g stroke="#7fb5ad" strokeOpacity=".16">{range(10).map((i) => <path key={i} d={`M0 ${i * 56}H406M${i * 56 - 20} 0V536`} />)}</g>
      {[86, 203, 320].map((x) => (
        <g key={x}><path d={`M${x - 24} 40L${x - 110} 400H${x + 110}L${x + 24} 40Z`} fill="#ffd594" opacity=".13" /><path d={`M${x} 0V16`} stroke="#0b2225" strokeWidth="5" /><path d={`M${x - 27} 42C${x - 27} 8 ${x + 27} 8 ${x + 27} 42Z`} fill="url(#copper)" /><ellipse cx={x} cy="42" rx="27" ry="5" fill="#fff1cf" /></g>
      ))}
      <rect x="0" y="78" width="406" height="11" fill="url(#steel)" />
      <Ticket x={16} y={90} turn={-3} tone="#0284C7" title="New" table="Table 2" rows={[["1", "Dal Makhani"], ["3", "Garlic Naan"]]} />
      <Ticket x={145} y={92} turn={1.5} tone="#D97706" title="Cooking" table="Table 5" rows={[["2", "Masala Dosa"], ["1", "Sweet Lassi"], ["1", "Tomato Soup"]]} />
      <Ticket x={274} y={90} turn={-1} tone="#16A34A" title="Ready" table="Table 4" rows={[["1", "Paneer Tikka"], ["2", "Noodles"]]} />
      <rect x="0" y="330" width="406" height="16" fill="url(#steel)" /><rect x="0" y="346" width="406" height="190" fill="#0b2225" opacity=".6" />
      <g transform="translate(90 312)"><ellipse cx="0" cy="14" rx="62" ry="9" fill="url(#steel)" /><path d="M-46 10A46 40 0 0 1 46 10Z" fill="url(#steel)" /><circle cy="-34" r="6" fill="url(#gold)" /></g>
      <g transform="translate(318 318)"><ellipse rx="54" ry="10" cy="8" fill="#fffaf3" /><ellipse rx="40" ry="17" cy="-1" fill="url(#tomato)" /><path d="M-20 -8C-8 -18 10 -18 22 -8" stroke="#3f8f3c" strokeWidth="4" fill="none" strokeLinecap="round" /></g>
    </>
  );
}

function Games() {
  const prizes = ["5%", "0%", "10%", "0%", "5%", "0%", "10%", "0%"], fills = ["#D8243F", "#191B20", "#F6AE2D", "#191B20"];
  return (
    <>
      <rect width="406" height="536" fill="url(#arcade)" /><circle cx="203" cy="170" r="260" fill="url(#red-light)" />
      <g transform="translate(203 176)">
        <circle r="138" fill="#0c080e" opacity=".5" cy="10" /><circle r="134" fill="url(#gold)" /><circle r="124" fill="#191B20" />
        {prizes.map((prize, i) => (
          <g key={i} transform={`rotate(${i * 45})`}>
            <path d="M0 0L-46.300 -111.800A121 121 0 0 1 46.300 -111.800Z" fill={fills[i % 4]} stroke="#F6AE2D" strokeWidth="1.5" />
            <text y="-82" textAnchor="middle" fontSize="23" fontWeight="800" fill={i % 4 === 2 ? "#1B1B1F" : "#F8FAFC"}>{prize}</text>
          </g>
        ))}
        {range(16).map((i) => <circle key={i} r="3.200" cy="-129" fill="#fff6d8" transform={`rotate(${i * 22.5 + 11})`} />)}
        <circle r="25" fill="url(#gold)" /><path d={STAR} transform="translate(-13 -13) scale(.41)" fill="#7a1a24" />
        <path d="M-14 -152H14L0 -118Z" fill="#F8FAFC" />
      </g>
      <g transform="translate(276 236) rotate(8 50 50)">
        <rect width="108" height="108" rx="16" fill="#22252C" stroke="#F6AE2D" strokeWidth="2" /><path d="M38 12V96M70 12V96M12 38H96M12 70H96" stroke="#fff" strokeOpacity=".25" strokeWidth="2.5" strokeLinecap="round" />
        <g fill="none" strokeWidth="6" strokeLinecap="round"><path d="M17 17L31 31M31 17L17 31M47 47L61 61M61 47L47 61M77 77L91 91M91 77L77 91" stroke="#F0405A" /><g stroke="#F6AE2D"><circle cx="54" cy="24" r="8" /><circle cx="24" cy="84" r="8" /></g></g>
      </g>
      <g transform="translate(24 300)" fill="none" strokeLinecap="round" strokeLinejoin="round"><path d="M0 40H42V14H76V34" stroke="#34D399" strokeWidth="14" /><circle cx="78" cy="31" r="2.600" fill="#0c080e" /><circle cx="98" cy="-32" r="8" fill="#F0405A" /><path d="M98 -40C98 -46 103 -48 106 -48" stroke="#34D399" strokeWidth="3" /></g>
    </>
  );
}

function SplitBill() {
  const rows = [["2 Masala Dosa", "240"], ["2 Paneer Tikka", "440"], ["4 Garlic Naan", "240"], ["1 Sweet Lassi", "80"]];
  return (
    <>
      <rect width="406" height="536" fill="url(#sage)" /><circle cx="203" cy="90" r="260" fill="url(#white-light)" opacity=".7" />
      <path d={`M98 24H316V226${range(10).map(() => "l-10.900 9l-10.900 -9").join("")}Z`} fill="#123f3c" opacity=".22" />
      <path d={`M92 14H310V218${range(10).map(() => "l-10.900 9l-10.900 -9").join("")}Z`} fill="url(#paper)" />
      <text x="201" y="48" textAnchor="middle" fontSize="23" fill={ink} style={serif}>The Bestro Cafe</text>
      <text x="201" y="66" textAnchor="middle" fontSize="12" fontWeight="600" fill="#57534E">Table 3, 3 guests</text>
      {rows.map(([dish, price], row) => <g key={dish} fontSize="13.500" fontWeight="600" fill={ink}><text x="110" y={92 + row * 21}>{dish}</text><text x="292" y={92 + row * 21} textAnchor="end">{price}</text></g>)}
      <path d="M110 170H292" stroke="#b98a62" strokeDasharray="2 4" strokeWidth="1.5" />
      <text x="110" y="202" fontSize="17" fontWeight="800" fill={ink}>Total</text><text x="292" y="202" textAnchor="end" fontSize="21" fontWeight="800" fill={terra}>₹1,000</text>
      {[["₹333.34", "#C2410C", 20, -5], ["₹333.33", "#0F766E", 144, 1.5], ["₹333.33", "#7d5470", 268, 5]].map(([share, tone, x, turn], i) => (
        <g key={x} transform={`translate(${x} ${i === 1 ? 250 : 244}) rotate(${turn} 59 45)`}>
          <rect x="4" y="8" width="118" height="92" rx="14" fill="#123f3c" opacity=".25" /><rect width="118" height="92" rx="14" fill="#fff" />
          <circle cx="24" cy="25" r="12" fill={tone} /><circle cx="24" cy="21.500" r="4" fill="#fff" /><path d="M16.500 31.500C18 26.500 30 26.500 31.500 31.500" fill="#fff" />
          <text x="43" y="30" fontSize="13" fontWeight="700" fill="#57534E">Guest {i + 1}</text><text x="12" y="71" fontSize="25" fontWeight="800" fill={ink}>{share}</text>
        </g>
      ))}
    </>
  );
}

function Loyalty() {
  return (
    <>
      <rect width="406" height="536" fill="url(#plum)" /><Jali color="#f0b287" opacity=".16" size={82} /><circle cx="300" cy="60" r="240" fill="url(#light)" opacity=".45" />
      <rect x="48" y="62" width="316" height="206" rx="22" fill="#0F766E" transform="rotate(7 203 180)" /><path d="M52 104H362" stroke="#fff" strokeOpacity=".2" strokeWidth="30" transform="rotate(7 203 180)" />
      <g transform="rotate(-6 203 190)">
        <rect x="44" y="82" width="326" height="226" rx="22" fill="#1b0f1c" opacity=".4" /><rect x="38" y="70" width="326" height="226" rx="22" fill="url(#tomato)" /><path d="M38 92A22 22 0 0 1 60 70H342A22 22 0 0 1 364 92V96C260 74 130 128 38 104Z" fill="#fff" opacity=".13" />
        <text x="62" y="112" fontSize="25" fill="#fff" style={serif}>The Bestro Cafe</text><text x="62" y="133" fontSize="13" fontWeight="600" fill="#fff">20% off after 8 visits</text>
        {range(8).map((i) => (
          <path key={i} d={STAR} transform={`translate(${66 + (i % 4) * 70} ${152 + Math.floor(i / 4) * 66}) scale(.84)`} fill={i < 5 ? "url(#gold)" : "#fff"} fillOpacity={i < 5 ? 1 : 0.14} stroke="#ffe7ae" strokeWidth="2" strokeOpacity={i < 5 ? 1 : 0.7} strokeDasharray={i < 5 ? undefined : "5 5"} />
        ))}
      </g>
    </>
  );
}

const ART = { "menu-photo": MenuPhoto, "table-code": TableCode, marlo: Marlo, order: Order, kitchen: Kitchen, games: Games, "split-bill": SplitBill, loyalty: Loyalty };

/** `view` is the part of the picture to show. */
export function Art({ id, view = "0 0 406 536", className }) {
  const Picture = ART[id];
  return <svg viewBox={view} preserveAspectRatio="xMidYMin slice" className={className} aria-hidden="true"><Picture /></svg>;
}
export { back, bowl, eyes, mouth, steam };

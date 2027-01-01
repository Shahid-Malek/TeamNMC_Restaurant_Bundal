// The three scenes of the hero, 1600 x 900. The sky behind the white words is always dark enough to read them.
import { Bowl, STAR, Ticket } from "./art.jsx";
import { dice } from "./rules.js";

const range = (count) => Array.from({ length: count }, (_, i) => i);

/** A row of houses as one path, and its lit windows as another. */
function houses(seed, ground, low, high, wide, lit) {
  const roll = dice(seed);
  let walls = `M-20 ${ground}`, windows = "";
  for (let x = -20; x < 1620;) {
    const width = Math.round(wide * (0.6 + roll())), top = Math.round(ground - low - (high - low) * roll() ** 2.2), kind = roll();
    const roof = kind < 0.18 ? `V${top}h${width * 0.2}v-16h${width * 0.25}v16h${width * 0.55}` // water tank
      : kind < 0.28 ? `V${top}c0 ${-width * 0.55} ${width * 0.42} ${-width * 0.5} ${width * 0.5} ${-width * 0.78}c${width * 0.08} ${width * 0.28} ${width * 0.5} ${width * 0.23} ${width * 0.5} ${width * 0.78}` // dome
      : kind < 0.42 ? `V${top}h${width * 0.5}v-26h3v26h${width * 0.5 - 3}` // mast
      : kind < 0.55 ? `V${top}h${width * 0.3}v-20h${width * 0.7}` // stairs on the roof
      : `V${top}h${width}`;
    walls += `H${x}${roof}`;
    if (lit) for (let wy = top + 12; wy < ground - 10; wy += 15) for (let wx = x + 8; wx < x + width - 9; wx += 13) if (roll() < lit) windows += `M${wx} ${wy}h5v7h-5z`;
    x += width;
  }
  return { walls: `${walls}V${ground}Z`, windows };
}

const far = houses(7, 560, 24, 150, 54), middle = houses(21, 574, 34, 176, 72, 0.2), near = houses(4, 592, 16, 92, 90, 0.32);

const Stop = (at, color, opacity = 1) => <stop key={at} offset={at} stopColor={color} stopOpacity={opacity} />;
const Down = ({ id, stops }) => <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">{stops.map((stop) => Stop(...stop))}</linearGradient>;
const Sky = ({ id }) => <Down id={id} stops={[[0, "#4a3650"], [0.28, "#7d4a62"], [0.52, "#bb5f63"], [0.76, "#ee9468"], [1, "#ffd59b"]]} />;

/** Lamps on a wire from one side to the other. */
const Lamps = ({ from, to, sag, count, y }) => {
  const at = (t) => [from + (to - from) * t, y + sag * 4 * t * (1 - t)];
  return (
    <g>
      <path d={`M${from} ${y}Q${(from + to) / 2} ${y + sag * 2} ${to} ${y}`} fill="none" stroke="#2c1b2c" strokeWidth="2.5" />
      {range(count).map((i) => { const [x, ly] = at((i + 0.5) / count); return <g key={i}><circle cx={x} cy={ly + 13} r="30" fill="url(#light)" opacity=".8" /><path d={`M${x} ${ly}v6`} stroke="#2c1b2c" strokeWidth="4" /><circle cx={x} cy={ly + 13} r="6.5" fill="#fff3d0" /></g>; })}
    </g>
  );
};

/** A paper menu in a wooden foot. */
const PaperMenu = ({ x, y }) => (
  <g transform={`translate(${x} ${y})`}>
    <ellipse cx="88" cy="262" rx="130" ry="15" fill="url(#shade)" />
    <path d="M6 10L170 0L178 250H0Z" fill="url(#paper)" /><path d="M170 0L182 8L190 250H178Z" fill="#c99d7e" />
    <path d="M18 21L160 13L167 238H13Z" fill="none" stroke="#b98a62" strokeWidth="1.5" />
    <path d={STAR} transform="translate(74 26) scale(.42)" fill="#C2410C" />
    <text x="88" y="84" textAnchor="middle" fontSize="31" fill="#1d1a1c" style={{ fontFamily: "Gilda Display, Georgia, serif" }}>Menu</text>
    {range(6).map((row) => <g key={row}><path d={`M30 ${108 + row * 21}h${[62, 74, 50, 68, 58, 70][row]}`} stroke="#5c4540" strokeWidth="5" strokeLinecap="round" /><path d={`M112 ${108 + row * 21}h18`} stroke="#b98a62" strokeWidth="2" strokeDasharray="1 4" /><path d={`M138 ${108 + row * 21}h15`} stroke="#C2410C" strokeWidth="5" strokeLinecap="round" /></g>)}
    <path d="M-12 240H202L194 264H-4Z" fill="#5b2b2c" /><path d="M-12 240H202L200 247H-10Z" fill="#a65c44" />
  </g>
);

/** The same menu on a phone. */
const Phone = ({ x, y }) => (
  <g transform={`translate(${x} ${y}) rotate(5 70 130)`}>
    <ellipse cx="74" cy="280" rx="96" ry="13" fill="url(#shade)" transform="rotate(-5 74 280)" />
    <circle cx="70" cy="130" r="210" fill="url(#light)" opacity=".4" />
    <rect x="0" y="0" width="142" height="284" rx="25" fill="#1d1a1c" /><rect x="6" y="6" width="130" height="272" rx="20" fill="#FAF7F2" /><rect x="47" y="12" width="48" height="11" rx="5.5" fill="#1d1a1c" />
    <text x="71" y="48" textAnchor="middle" fontSize="15" fill="#1d1a1c" style={{ fontFamily: "Gilda Display, Georgia, serif" }}>The Bestro Cafe</text>
    <rect x="16" y="58" width="46" height="18" rx="9" fill="#C2410C" /><text x="39" y="71" textAnchor="middle" fontSize="10" fontWeight="700" fill="#fff">Starters</text><text x="88" y="71" textAnchor="middle" fontSize="10" fontWeight="700" fill="#1d1a1c">Mains</text>
    {range(4).map((row) => (
      <g key={row} transform={`translate(14 ${86 + row * 46})`}>
        <rect width="114" height="40" rx="10" fill="#fff" stroke="#E7E5E4" /><Bowl x={21} y={20} r={14} />
        <path d={`M43 15h${[42, 34, 46, 38][row]}`} stroke="#1d1a1c" strokeWidth="5" strokeLinecap="round" /><path d="M43 27h22" stroke="#a8a29e" strokeWidth="4" strokeLinecap="round" />
        <circle cx="101" cy="20" r="8" fill="#C2410C" /><path d="M97 20h8M101 16v8" stroke="#fff" strokeWidth="1.8" strokeLinecap="round" />
      </g>
    ))}
  </g>
);

function Terrace() {
  return (
    <>
      <defs>
        <Sky id="sky-1" /><Down id="river" stops={[[0, "#f2a877"], [0.35, "#b5636a"], [1, "#5b3d57"]]} />
        <Down id="wall" stops={[[0, "#8a4c4b"], [0.5, "#55303f"], [1, "#35212f"]]} />
        <Down id="haze" stops={[[0, "#ffc58f", 0], [1, "#ffc58f", 0.75]]} />
      </defs>
      <rect width="1600" height="600" fill="url(#sky-1)" />
      <circle cx="860" cy="520" r="470" fill="url(#light)" opacity=".85" /><circle cx="860" cy="508" r="56" fill="#fff3cf" />
      <g fill="#ffdcb4" opacity=".28"><path d="M120 352C220 330 330 346 430 334C520 324 590 342 690 338C560 360 420 358 320 364C240 368 160 366 120 352Z" /><path d="M940 392C1060 372 1180 388 1300 374C1400 364 1480 380 1560 376C1440 402 1300 398 1180 404C1080 408 1000 406 940 392Z" /><path d="M520 436C600 424 700 432 780 426C720 444 600 448 520 436Z" /></g>
      <g fill="none" stroke="#3b2538" strokeWidth="3" strokeLinecap="round" opacity=".75"><path d="M1010 330q9 -9 17 0q9 -9 17 0M1062 352q7 -7 13 0q7 -7 13 0M980 366q6 -6 11 0q6 -6 11 0" /></g>
      <path d={far.walls} fill="#b9696a" /><rect y="400" width="1600" height="165" fill="url(#haze)" opacity=".7" />
      <path d={middle.walls} fill="#804863" /><path d={middle.windows} fill="#ffc98b" opacity=".85" /><rect y="450" width="1600" height="130" fill="url(#haze)" opacity=".45" />
      <rect y="586" width="1600" height="320" fill="url(#river)" />
      <g fill="none" stroke="#472c45"><path d="M1000 590V560H1620" strokeWidth="9" />{range(5).map((i) => <g key={i} transform={`translate(${1000 + i * 124} 560)`} strokeWidth="5"><path d="M0 0Q62 -74 124 0" /><path d="M20 -19V0M41 -31V0M62 -36V0M83 -31V0M104 -19V0" strokeWidth="2.5" /><path d="M0 0V44" strokeWidth="11" /></g>)}</g>
      <path d={near.walls} fill="#4a2e45" /><path d={near.windows} fill="#ffd79c" />
      <rect y="588" width="1600" height="8" fill="#3b2437" />
      <Lamps from={-60} to={1374} y={262} sag={36} count={16} /><Lamps from={1374} to={1760} y={262} sag={14} count={4} />
      <rect x="1368" y="240" width="13" height="400" fill="#2c1b2c" />
      <rect y="626" width="1600" height="280" fill="url(#wall)" /><rect y="612" width="1600" height="24" fill="#b9715c" /><rect y="612" width="1600" height="5" fill="#f3b48c" />
      <g fill="#2b1a28" opacity=".55">{range(21).map((i) => <path key={i} d={STAR} transform={`translate(${i * 80 - 14} 660) scale(1.1)`} />)}</g>
      <PaperMenu x={170} y={360} /><Phone x={430} y={338} />
      <g transform="translate(714 600)"><ellipse cy="14" rx="112" ry="15" fill="url(#shade)" /><ellipse rx="98" ry="17" fill="#fff5e8" /><ellipse cy="-4" rx="82" ry="11" fill="#e8c4a8" /><path d="M-58 -46H58C58 -14 34 2 0 2S-58 -14 -58 -46Z" fill="url(#gold)" /><ellipse cy="-46" rx="58" ry="12" fill="#8a4c17" /><ellipse cy="-47" rx="52" ry="10" fill="#e8762d" /><path d="M-26 -50q10 -9 20 0M6 -48q11 -8 21 1" stroke="#fff0d2" strokeWidth="7" fill="none" strokeLinecap="round" /><path d="M-6 -53q6 -7 13 -1" stroke="#3f8f3c" strokeWidth="5" fill="none" strokeLinecap="round" /></g>
    </>
  );
}

const ARCH = "M0 420V120C0 62 60 52 96 30C122 14 138 2 150 -14C162 2 178 14 204 30C240 52 300 62 300 120V420Z";

/** A small table with two chairs and its QR stand. */
const Table = ({ x, y, size }) => (
  <g transform={`translate(${x} ${y}) scale(${size})`}>
    <ellipse cy="112" rx="170" ry="18" fill="url(#shade)" />
    <g fill="none" stroke="#2f1c2b" strokeWidth="9" strokeLinecap="round"><path d="M-118 104L-128 20M-128 20C-136 -24 -138 -60 -132 -78M-74 104L-82 24M-128 22H-78" /><path d="M118 104L128 20M128 20C136 -24 138 -60 132 -78M74 104L82 24M128 22H78" /></g>
    <path d="M-7 0H7V96H-7ZM-46 108C-40 92 40 92 46 108Z" fill="#2f1c2b" />
    <ellipse rx="104" ry="17" cy="5" fill="#5d2e2f" /><ellipse rx="104" ry="17" fill="url(#cloth)" />
    <circle cy="-36" r="92" fill="url(#light)" opacity=".7" />
    <path d="M-25 -2L-22 -66H22L25 -2Z" fill="#fffaf3" /><path d="M-13 -56h10v10h-10zM3 -56h10v10h-10zM-13 -40h10v10h-10zM3 -40h4v4h-4zM9 -34h4v4h-4zM3 -30h4v4h-4zM-13 -24h26v4h-26z" fill="#1d1a1c" />
    <path d="M44 -32H62L60 0H46Z" fill="#fff" opacity=".45" /><path d="M45 -18H61L60 0H46Z" fill="#f08a4b" opacity=".85" /><ellipse cx="-60" cy="-2" rx="24" ry="5" fill="#fff" />
  </g>
);

function DiningRoom() {
  return (
    <>
      <defs>
        <Sky id="sky-2" />
        <Down id="ceiling" stops={[[0, "#33222f"], [1, "#6d4150"]]} /><Down id="room" stops={[[0, "#744558"], [0.6, "#8f5054"], [1, "#6a3a42"]]} /><Down id="floor" stops={[[0, "#c9785c"], [0.5, "#7e4348"], [1, "#4c2b37"]]} />
        <clipPath id="arches">{[130, 650, 1170].map((x) => <path key={x} d={ARCH} transform={`translate(${x} 202)`} />)}</clipPath>
        <pattern id="screen" width="44" height="44" patternUnits="userSpaceOnUse"><path d={STAR} transform="scale(.6875)" fill="none" stroke="#ffc48f" strokeWidth="3.4" /></pattern>
      </defs>
      <rect width="1600" height="900" fill="url(#room)" />
      <g clipPath="url(#arches)">
        <rect y="150" width="1600" height="470" fill="url(#sky-2)" /><circle cx="800" cy="520" r="420" fill="url(#light)" /><circle cx="800" cy="492" r="48" fill="#fff3cf" />
        <path d={far.walls} fill="#bd6c69" transform="translate(0 20)" /><path d={near.walls} fill="#6a3d57" transform="translate(0 2)" /><path d={near.windows} fill="#ffd79c" transform="translate(0 2)" />
        <path d="M0 560H1600" stroke="#4a2c3b" strokeWidth="7" />{range(54).map((i) => <path key={i} d={`M${i * 30} 560V612`} stroke="#4a2c3b" strokeWidth="4" />)}
        <g fill="#4d5a3c">{[150, 405, 1190, 1440].map((x, i) => <g key={x} transform={`translate(${x} 612) scale(${i % 2 ? -1 : 1} 1)`}>{range(7).map((leaf) => <path key={leaf} d="M0 0C-12 -40 -10 -84 4 -116C14 -80 14 -40 0 0Z" transform={`rotate(${leaf * 17 - 50})`} />)}</g>)}</g>
      </g>
      <g fill="none" stroke="#f3b48c" strokeWidth="7">{[130, 650, 1170].map((x) => <path key={x} d={ARCH} transform={`translate(${x} 202)`} />)}</g>
      <g fill="none" stroke="#4a2c3b" strokeWidth="3">{[130, 650, 1170].map((x) => <path key={x} d={ARCH} transform={`translate(${x + 13} 214) scale(.913 .972)`} />)}</g>
      {[[-4, 112], [452, 176], [972, 176], [1492, 112]].map(([x, width]) => <g key={x}><rect x={x} y="262" width={width} height="308" fill="#3d2433" /><rect x={x} y="262" width={width} height="308" fill="url(#screen)" opacity=".8" /><rect x={x} y="262" width={width} height="308" fill="none" stroke="#c9785c" strokeWidth="6" /></g>)}
      <path d="M0 0H1600V136L1480 162H120L0 136Z" fill="url(#ceiling)" /><g stroke="#2a1a26" strokeWidth="13">{range(9).map((i) => <path key={i} d={`M${i * 250 - 200} 0L${i * 172 + 112} 160`} />)}</g><path d="M0 136L120 162H1480L1600 136" stroke="#a65c52" strokeWidth="6" fill="none" />
      <path d="M0 612H1600V900H0Z" fill="url(#floor)" />
      <g fill="#ffcf94" opacity=".3"><path d="M150 614H440L330 900H-110Z" /><path d="M670 614H930L1010 900H590Z" /><path d="M1160 614H1450L1710 900H1270Z" /></g>
      <g stroke="#472834" strokeOpacity=".35" strokeWidth="2">{range(17).map((i) => <path key={i} d={`M${i * 100} 612L${(i * 100 - 800) * 2.4 + 800} 900`} />)}<path d="M0 640H1600M0 682H1600M0 744H1600" /></g>
      {[[360, 352], [800, 318], [1236, 352]].map(([x, y]) => <g key={x}><path d={`M${x} 120V${y - 40}`} stroke="#24161f" strokeWidth="4" /><circle cx={x} cy={y} r="150" fill="url(#light)" opacity=".8" /><path d={`M${x - 46} ${y}C${x - 46} ${y - 52} ${x + 46} ${y - 52} ${x + 46} ${y}Z`} fill="url(#copper)" /><ellipse cx={x} cy={y} rx="46" ry="8" fill="#fff3d0" /></g>)}
      <Table x={596} y={566} size={0.56} /><Table x={1010} y={566} size={0.56} /><Table x={300} y={592} size={1} /><Table x={1330} y={592} size={1} />
    </>
  );
}

function Pass() {
  const orders = [
    ["#0284C7", "New", "Table 2", [["1", "Dal Makhani"], ["3", "Garlic Naan"]]], ["#D97706", "Cooking", "Table 5", [["2", "Masala Dosa"], ["1", "Lassi"]]], ["#16A34A", "Ready", "Table 4", [["2", "Noodles"]]],
    ["#D97706", "Cooking", "Table 1", [["1", "Paneer Tikka"], ["2", "Naan"]]], ["#0284C7", "New", "Table 6", [["4", "Tomato Soup"]]], ["#16A34A", "Ready", "Table 3", [["1", "Biryani"], ["1", "Raita"]]],
  ];
  return (
    <>
      <defs>
        <Down id="tiles" stops={[[0, "#31414f"], [0.45, "#4a6670"], [0.8, "#7c8584"], [1, "#b98a72"]]} />
        <Down id="hood" stops={[[0, "#3b2230"], [0.55, "#8d4a3c"], [0.9, "#d58a5f"], [1, "#ffd2a2"]]} />
        <Down id="beam" stops={[[0, "#ffdfa6", 0.5], [1, "#ffdfa6", 0]]} />
      </defs>
      <rect width="1600" height="900" fill="url(#tiles)" />
      <g stroke="#dfe9e6" strokeOpacity=".13" strokeWidth="2">{range(25).map((i) => <path key={i} d={`M${i * 130 - 760} 0L${i * 68 - 10} 900`} />)}{range(13).map((i) => <path key={`r${i}`} d={`M0 ${18 + i * i * 2.1 + i * 30}H1600`} />)}</g>
      <circle cx="560" cy="640" r="560" fill="url(#light)" opacity=".5" />
      <path d="M860 0H1600V330L1500 352H1010Z" fill="url(#hood)" /><path d="M1010 352H1500L1600 330V366L1504 384H1004Z" fill="#2c1a24" /><path d="M1010 352L1500 352L1600 330" stroke="#ffe0b4" strokeWidth="5" fill="none" /><g fill="#ffe7bd" opacity=".5">{range(9).map((i) => <circle key={i} cx={1036 + i * 56} cy="340" r="4.5" />)}</g>
      <path d="M0 452H1040" stroke="#22323b" strokeWidth="15" /><path d="M0 448H1040" stroke="#dfe9e6" strokeWidth="5" />
      {orders.map(([tone, title, table, rows], i) => <Ticket key={i} x={118 + i * 148} y={462} tone={tone} title={title} table={table} rows={rows} turn={[-3, 2, -1, 3, -2, 1.5][i]} width={124} />)}
      <g transform="translate(1040 384)">{[[40, 1], [150, 0.82], [248, 0.92], [350, 0.72]].map(([x, size]) => <g key={x} transform={`translate(${x} 0) scale(${size})`}><path d="M0 0V26" stroke="#20141c" strokeWidth="5" /><path d="M0 26V112" stroke="#3b2a30" strokeWidth="11" strokeLinecap="round" /><circle cy="158" r="50" fill="url(#copper)" /><circle cy="158" r="40" fill="#74331f" opacity=".55" /><path d="M-32 138A38 38 0 0 1 4 121" stroke="#ffe0c0" strokeWidth="5" fill="none" strokeLinecap="round" /></g>)}</g>
      <rect y="648" width="1600" height="26" fill="url(#steel)" /><rect y="674" width="1600" height="230" fill="#2c3a42" />
      {[190, 470, 1512].map((x) => <g key={x} transform={`translate(${x} 640)`}><ellipse cy="8" rx="88" ry="12" fill="#fffaf3" /><path d="M-46 -34H46C46 -8 28 6 0 6S-46 -8 -46 -34Z" fill="url(#gold)" /><ellipse cy="-34" rx="46" ry="9" fill="#e8762d" /><path d="M-18 -37q8 -7 16 0M6 -36q8 -6 15 0" stroke="#fff0d2" strokeWidth="5" fill="none" strokeLinecap="round" /></g>)}
      <g transform="translate(1180 640)"><path d="M-110 -16H110L92 8H-92Z" fill="#20282d" /><path d="M108 -12L220 -40" stroke="#20282d" strokeWidth="15" strokeLinecap="round" /><path d="M-84 -18C-96 -70 -52 -78 -56 -126C-22 -104 -26 -70 -8 -62C0 -92 -8 -124 16 -158C26 -112 62 -104 50 -62C64 -70 68 -86 66 -98C92 -66 92 -36 80 -18Z" fill="#f08a3c" opacity=".92" /><path d="M-52 -18C-58 -50 -30 -52 -30 -84C-8 -66 -6 -44 4 -40C14 -60 10 -74 20 -94C32 -62 52 -48 44 -18Z" fill="#ffd67a" /></g>
    </>
  );
}

const SCENES = [Terrace, DiningRoom, Pass];

export function Scene({ number, className }) {
  const Picture = SCENES[number];
  return <svg viewBox="0 0 1600 900" preserveAspectRatio="xMidYMid slice" className={className} aria-hidden="true"><Picture /></svg>;
}

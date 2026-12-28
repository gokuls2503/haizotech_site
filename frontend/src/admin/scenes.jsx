/* Small moving pictures for the admin's page banners. Loops are CSS (index.css); base styles are the finished
   picture, so they stand still for reduced motion. Each is drawn on a 200 x 110 board in the page's own colour (--accent). */
const at = (s) => ({ animationDelay: `${s}s` });
const A = "var(--accent)";
const SOFT = "color-mix(in srgb, var(--accent) 22%, transparent)";
const PAPER = "fill-white/[0.08]", INK = "fill-white/25";

const Board = () => [0, 1, 2].map((c) => (
  <g key={c} transform={`translate(${12 + c * 62} 8)`}>
    <rect width="54" height="94" rx="8" className={PAPER} /><rect x="8" y="8" width="24" height="5" rx="2.5" className={INK} />
    {Array.from({ length: 3 - c }, (_, i) => <rect key={i} x="7" y={20 + i * 23} width="40" height="18" rx="5" fill={[A, "#35c8f5", "#10b981"][c]} className="svc-drop" style={at(c * 0.5 + (2 - i) * 0.25)} />)}
  </g>
));

const Checklist = () => (
  <>
    <rect x="38" y="4" width="124" height="102" rx="12" className={PAPER} />
    {[0, 1, 2, 3].map((i) => (
      <g key={i} transform={`translate(54 ${24 + i * 22})`}>
        <circle r="8" fill={SOFT} /><path d="m-3.5 0 3 3.5 5-6" pathLength="1" stroke={A} strokeWidth="3" className="svc-draw" style={at(i * 0.45)} />
        <rect x="18" y="-3" width={[72, 52, 64, 40][i]} height="6" rx="3" className={INK} />
      </g>
    ))}
  </>
);

const Funnel = () => (
  <>
    <path d="M36 28h128l-42 42v28l-44-14V70z" fill={SOFT} /><path d="M36 28h128l-14 14H50z" fill={A} fillOpacity=".55" />
    {[0, 1, 2, 3, 4].map((i) => <circle key={i} cx={64 + i * 18} cy="14" r="5" fill={["#35c8f5", A, "#ffc94d"][i % 3]} className="adm-fall" style={{ "--fx": `${(2 - i) * 18}px`, ...at(i * 0.55) }} />)}
    <circle cx="100" cy="99" r="8" fill="#10b981" className="svc-node" />
  </>
);

const People = () => [[52, "#35c8f5", 0.3], [148, "#ffb454", 0.6], [100, A, 0]].map(([x, c, d], i) => (
  <g key={x} className="soft-bob" style={at(-d * 4)}>
    {i === 2 && <circle cx={x} cy="58" r="40" fill={c} className="soft-pulse" />}
    <circle cx={x} cy="58" r={i === 2 ? 34 : 25} fill={c} /><circle cx={x} cy={i === 2 ? 49 : 52} r={i === 2 ? 11 : 8} fill="#fff" />
    <path d={i === 2 ? `M${x - 19} 78a19 16 0 0 1 38 0q-19 10-38 0z` : `M${x - 14} 73a14 12 0 0 1 28 0q-14 7-28 0z`} fill="#fff" />
  </g>
));

/** Renewals: a calendar inside a turning loop. */
const Renew = () => (
  <>
    <g className="svc-spin" style={{ animationDuration: "9s" }}>
      <circle cx="100" cy="55" r="48" stroke={SOFT} strokeWidth="6" /><path d="M100 7a48 48 0 0 1 48 48" stroke={A} strokeWidth="6" /><path d="M100 103a48 48 0 0 1-48-48" stroke="#35c8f5" strokeWidth="6" />
    </g>
    <rect x="74" y="32" width="52" height="46" rx="8" fill="#fff" /><path d="M74 40a8 8 0 0 1 8-8h36a8 8 0 0 1 8 8v6H74z" fill={A} />
    {[0, 1, 2, 3, 4, 5].map((i) => <rect key={i} x={81 + (i % 3) * 14} y={52 + Math.floor(i / 3) * 12} width="10" height="8" rx="2" fill={i === 4 ? "#ffc94d" : "#cfd8ee"} className={i === 4 ? "svc-node" : undefined} />)}
    {[[22, 30, "#ffc94d"], [176, 34, "#35c8f5"], [170, 88, "#10b981"]].map(([x, y, c], i) => <circle key={i} cx={x} cy={y} r="8" fill={c} className="soft-bob" style={at(-i)} />)}
  </>
);

const Resume = () => (
  <>
    <rect x="92" y="14" width="64" height="86" rx="8" className={PAPER} transform="rotate(10 124 57)" />
    <g className="soft-bob">
      <rect x="54" y="8" width="70" height="94" rx="9" fill="#fff" /><circle cx="74" cy="28" r="9" fill={A} /><rect x="90" y="21" width="24" height="5" rx="2.5" fill="#8fa0c4" /><rect x="90" y="31" width="16" height="4" rx="2" fill="#cfd8ee" />
      {[0, 1, 2, 3].map((i) => <rect key={i} x="65" y={48 + i * 11} width={[48, 38, 46, 28][i]} height="5" rx="2.5" fill={i === 0 ? A : "#cfd8ee"} className="svc-type" style={at(i * 0.4)} />)}
    </g>
    <g className="adm-scan"><circle cx="134" cy="66" r="17" fill={SOFT} stroke="#ffc94d" strokeWidth="5" /><path d="m147 79 14 14" stroke="#ffc94d" strokeWidth="7" /></g>
  </>
);

const Page = () => (
  <>
    <rect x="12" y="5" width="176" height="100" rx="9" className={PAPER} />
    {["#ff6b5e", "#ffc94d", "#34d399"].map((f, i) => <circle key={f} cx={24 + i * 11} cy="16" r="3.5" fill={f} />)}
    <rect x="24" y="30" width="70" height="62" rx="7" fill={A} className="svc-drop" /><path d="M30 86l20-20 12 11 10-9 16 18z" fill="#fff" fillOpacity=".75" className="svc-drop" />
    <rect x="106" y="34" width="68" height="8" rx="4" fill="#35c8f5" className="svc-type" style={at(0.5)} />
    {[60, 48, 64].map((w, i) => <rect key={i} x="106" y={52 + i * 13} width={w} height="6" rx="3" className={`svc-type ${INK}`} style={at(0.9 + i * 0.35)} />)}
  </>
);

const cog = (cx, cy, r, n) => Array.from({ length: n }, (_, i) => <rect key={i} x={cx - r * 0.19} y={cy - r * 1.27} width={r * 0.38} height={r * 0.5} rx="2" transform={`rotate(${(i * 360) / n} ${cx} ${cy})`} />);
const Gears = () => (
  <>
    <g fill={A} className="svc-spin" style={{ animationDuration: "12s" }}>{cog(78, 58, 32, 10)}<circle cx="78" cy="58" r="32" /><circle cx="78" cy="58" r="13" fill="#fff" fillOpacity=".85" /></g>
    <g fill="#35c8f5" className="svc-spin" style={{ animationDuration: "7.6s", animationDirection: "reverse" }}>{cog(136, 38, 20, 8)}<circle cx="136" cy="38" r="20" /><circle cx="136" cy="38" r="8" fill="#fff" fillOpacity=".85" /></g>
    <g fill="#ffc94d" className="svc-spin" style={{ animationDuration: "6s" }}>{cog(133, 86, 14, 8)}<circle cx="133" cy="86" r="14" /><circle cx="133" cy="86" r="5" fill="#fff" fillOpacity=".85" /></g>
  </>
);

const Cube = ({ x, y, c }) => <><path d={`M${x} ${y}l24 12-24 12-24-12z`} fill={c} /><path d={`M${x - 24} ${y + 12}l24 12v26l-24-12z`} fill={c} fillOpacity=".7" /><path d={`M${x + 24} ${y + 12}l-24 12v26l24-12z`} fill={c} fillOpacity=".45" /></>;
const Cubes = () => [[72, 54, "#35c8f5", 0], [128, 54, "#ffc94d", 0.35], [100, 18, A, 0.7]].map(([x, y, c, d]) => <g key={c} className="svc-drop" style={at(d)}><Cube x={x} y={y} c={c} /></g>);

const Trophy = () => (
  <>
    <circle cx="100" cy="50" r="46" fill={SOFT} className="adm-glow" />
    <path d="M74 26H58q0 28 22 30M126 26h16q0 28-22 30" stroke="#ffc94d" strokeWidth="6" />
    <path d="M72 16h56v22a28 28 0 0 1-56 0z" fill="#ffc94d" /><path d="M95 64h10v16H95z" fill="#e0a92e" /><rect x="78" y="80" width="44" height="14" rx="4" fill={A} />
    <path d="m100 24 4 9 10 1-7 7 2 10-9-5-9 5 2-10-7-7 10-1z" fill="#fff" className="svc-node" />
    {[[40, 24], [162, 30], [34, 76], [168, 80]].map(([x, y], i) => <path key={i} d={`M${x} ${y - 7}l2 5 5 2-5 2-2 5-2-5-5-2 5-2z`} fill={i % 2 ? "#35c8f5" : A} className="soft-blink" style={at(i * 0.4)} />)}
  </>
);

const Write = () => (
  <>
    <rect x="46" y="6" width="96" height="98" rx="10" className={PAPER} /><rect x="58" y="18" width="50" height="9" rx="4.5" fill={A} />
    {[72, 60, 68, 42].map((w, i) => <rect key={i} x="58" y={40 + i * 14} width={w} height="6" rx="3" className={`svc-type ${INK}`} style={at(i * 0.55)} />)}
    <g className="adm-pen"><path d="m128 70 26-34 10 8-26 34-13 5z" fill="#ffc94d" /><path d="m128 70 10 8-13 5z" fill="#fff" /><path d="m154 36 4-5a6 6 0 0 1 10 8l-4 5z" fill={A} /></g>
  </>
);

const Chat = () => (
  <>
    <g className="soft-bob"><path d="M34 10h86a12 12 0 0 1 12 12v30a12 12 0 0 1-12 12H62L46 78V64H34a12 12 0 0 1-12-12V22a12 12 0 0 1 12-12z" fill={A} /><path d="M46 44V34q0-8 9-9M64 44V34q0-8 9-9" stroke="#fff" strokeWidth="6" /></g>
    <g className="soft-bob" style={at(-1.8)}><path d="M88 52h78a12 12 0 0 1 12 12v18a12 12 0 0 1-12 12h-8v12l-14-12H88a12 12 0 0 1-12-12V64a12 12 0 0 1 12-12z" fill="#fff" />
      {[0, 1, 2, 3, 4].map((i) => <path key={i} d={`m${95 + i * 16} 65 2.3 5 5.5.6-4 3.8 1.1 5.5-4.9-2.7-4.9 2.7 1.1-5.5-4-3.8 5.5-.6z`} fill="#ffc94d" className="soft-blink" style={at(i * 0.2)} />)}</g>
  </>
);

const Money = () => (
  <>
    {[30, 46, 38, 62, 80].map((h, i) => <rect key={i} x={18 + i * 24} y={98 - h} width="15" height={h} rx="4" fill={i === 4 ? A : SOFT} className="svc-drop" style={at(i * 0.25)} />)}
    <path d="M12 100h126" strokeWidth="4" className="stroke-white/25" />
    {[0, 1, 2, 3].map((i) => <g key={i} className="svc-drop" style={at(0.6 + i * 0.3)}><rect x="148" y={86 - i * 13} width="40" height="12" rx="6" fill="#ffc94d" /><rect x="156" y={90 - i * 13} width="24" height="4" rx="2" fill="#e0a92e" /></g>)}
    <circle cx="168" cy="22" r="13" fill="#ffc94d" className="soft-bob" /><path d="M163 16h10M163 21h10M165 16c7 0 7 9-1 9l6 5" stroke="#8a5a00" strokeWidth="2" className="soft-bob" />
  </>
);

const Bill = () => (
  <>
    <path d="M54 6h92v92l-11.500-8-11.500 8-11.500-8-11.500 8-11.500-8-11.500 8-11.500-8L54 98z" className={PAPER} /><rect x="66" y="18" width="38" height="9" rx="4.5" fill={A} />
    {[40, 32, 46].map((w, i) => <g key={i}><rect x="66" y={38 + i * 12} width={w} height="5" rx="2.5" className={`svc-type ${INK}`} style={at(i * 0.45)} /><rect x="120" y={38 + i * 12} width="14" height="5" rx="2.5" fill="#35c8f5" className="svc-type" style={at(0.2 + i * 0.45)} /></g>)}
    <g className="soft-bob"><circle cx="150" cy="74" r="19" fill="#10b981" /><path d="m141 74 6 7 12-13" pathLength="1" stroke="#fff" strokeWidth="5" className="svc-draw" style={at(0.9)} /></g>
  </>
);

const SCENES = { board: Board, checklist: Checklist, funnel: Funnel, people: People, renew: Renew, resume: Resume, page: Page, gears: Gears, boxes: Cubes, trophy: Trophy, write: Write, chat: Chat, money: Money, bill: Bill };

export function Scene({ name, className }) {
  const S = SCENES[name] || Board;
  return <svg viewBox="0 0 200 110" className={className} fill="none" strokeLinecap="round" strokeLinejoin="round" aria-hidden><S /></svg>;
}

/** An empty inbox waiting for something to land in it. */
export function EmptyScene({ icon: I }) {
  return (
    <div aria-hidden className="relative h-20 w-24">
      <div className="soft-bob absolute inset-x-0 top-0 mx-auto grid h-12 w-12 place-items-center rounded-2xl bg-brand/15 text-cyan"><I className="h-6 w-6" /></div>
      <svg viewBox="0 0 96 40" className="absolute inset-x-0 bottom-0" fill="none" strokeLinejoin="round"><path d="M10 14h22l6 9h20l6-9h22v16a7 7 0 0 1-7 7H17a7 7 0 0 1-7-7z" strokeWidth="2.5" className="fill-white/[0.04] stroke-white/20" /></svg>
    </div>
  );
}

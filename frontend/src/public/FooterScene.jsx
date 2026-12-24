/* The little town along the bottom of every page, a quiet echo of the one in the hero. Decorative.
   Loops are CSS (index.css); base styles are the finished picture for reduced motion. */

// [x, width, height, roof]
const BUILDINGS = [
  [10, 70, 46], [92, 48, 72, "mast"], [152, 84, 38, "gable"], [252, 56, 60], [320, 74, 44, "columns"], [412, 50, 78, "mast"], [474, 80, 40, "gable"],
  [572, 58, 64], [642, 88, 42, "columns"], [744, 52, 76, "mast"], [808, 72, 50], [896, 82, 38, "gable"], [992, 54, 68], [1060, 78, 44, "columns"],
  [1152, 48, 78, "mast"], [1214, 82, 40, "gable"], [1310, 56, 62], [1378, 56, 46],
];
const GROUND = 114;
/** Messages hopping between the tall buildings. */
const HOPS = [[116, 437], [437, 770], [770, 1176]];

function Building({ b: [x, w, h, roof], n }) {
  const top = GROUND - h, cols = Math.floor((w - 12) / 14), rows = roof === "columns" ? 1 : Math.floor((h - 10) / 14);
  const pad = (w - cols * 14 + 6) / 2;
  return (
    <g>
      <rect x={x} y={top} width={w} height={h} rx="3" className="fill-white/[0.07]" />
      {roof === "gable" && <path d={`M${x - 5} ${top + 1} ${x + w / 2} ${top - 18} ${x + w + 5} ${top + 1}z`} className="fill-white/[0.12]" />}
      {roof === "columns" && <><path d={`M${x - 4} ${top + 1} ${x + w / 2} ${top - 15} ${x + w + 4} ${top + 1}z`} className="fill-white/[0.12]" />{[0, 1, 2, 3].map((i) => <rect key={i} x={x + 9 + (i * (w - 26)) / 3} y={top + 20} width="8" height={h - 20} className="fill-white/[0.09]" />)}</>}
      {roof === "mast" && <><path d={`M${x + w / 2} ${top}v-10`} strokeWidth="2.5" className="stroke-white/20" /><circle cx={x + w / 2} cy={top - 12} r="3" className="soft-blink fill-cyan" style={{ animationDelay: `${n * -0.37}s` }} /></>}
      {Array.from({ length: rows * cols }, (_, i) => {
        const lit = (i * 7 + n * 5) % 4; // scattered, but the same on every visit
        return <rect key={i} x={x + pad + (i % cols) * 14} y={top + 8 + Math.floor(i / cols) * 14} width="8" height="8" rx="1.5"
          className={lit === 0 ? "footer-window fill-amber" : lit === 1 ? "footer-window fill-cyan/70" : "fill-white/[0.08]"} style={lit < 2 ? { animationDelay: `${((i * 5 + n * 3) % 11) * -0.9}s` } : undefined} />;
      })}
    </g>
  );
}

/** About 60 x 32, plus the headlight beam. */
export const VanShape = ({ body, cab }) => (
  <>
    <path d="M58 21 74 16v10z" fill="#ffc94d" opacity=".4" />
    <rect x="2" y="4" width="36" height="21" rx="4" fill={body} /><path d="M38 10h10a4 4 0 0 1 3.5 2l5.5 8v5H38z" fill={cab} /><path d="M42 13h5.5l4 6H42z" fill="#d9ecff" />
    {[14, 46].map((x) => <g key={x}><circle cx={x} cy="26" r="5.5" fill="#1b2440" /><circle cx={x} cy="26" r="2.2" fill="#c9d9f2" /></g>)}
  </>
);
const Van = (p) => <svg viewBox="0 0 60 32" className="h-7 w-[52px]"><VanShape {...p} /></svg>;

export default function FooterScene() {
  return (
    <div aria-hidden className="pointer-events-none relative h-28 overflow-hidden sm:h-32 xl:h-36">
      <svg viewBox="0 0 1440 124" preserveAspectRatio="xMidYMax slice" className="absolute inset-0 h-full w-full" fill="none">
        {HOPS.map(([a, b], i) => {
          const d = `M${a} 24Q${(a + b) / 2} -14 ${b} 24`;
          return <g key={a}><path d={d} strokeWidth="1.5" strokeDasharray="2 7" className="stroke-white/20" /><path d={d} pathLength="1" className="svc-signal" style={{ animationDelay: `${i * 0.75}s` }} /></g>;
        })}
        {BUILDINGS.map((b, i) => <Building key={b[0]} b={b} n={i} />)}
        <path d="M0 114h1440v10H0z" className="fill-white/[0.05]" />
        <path d="M0 119h1440" strokeWidth="1.5" strokeDasharray="16 14" className="stroke-white/25" />
      </svg>
      <div className="footer-drive absolute bottom-0.5 left-0"><Van body="#1e82e8" cab="#35c8f5" /></div>
      <div className="footer-drive footer-drive-back absolute bottom-2 left-0"><div className="-scale-x-100"><Van body="#6366f1" cab="#a5b4fc" /></div></div>
    </div>
  );
}

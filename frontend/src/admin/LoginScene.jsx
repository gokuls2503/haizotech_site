import { motion } from "framer-motion";

/* Decorative parts of the sign-in page. Loops are CSS (index.css); base styles are the finished picture for reduced motion. */
const at = (s) => ({ animationDelay: `${s}s` });
const soft = { type: "spring", stiffness: 260, damping: 18 };

/**
 * The padlock on top of the form. It reads along with the email, looks away from the password (or peeks if it's shown),
 * frowns at an error and springs open when the sign-in works.
 * `mood`: idle | reading | hiding | peeking | waiting | error | open. `look` is -1 (left) to 1 (right).
 */
export function LockBuddy({ mood, look = 0, still }) {
  const open = mood === "open", bad = mood === "error";
  const shut = [mood === "hiding" || open, mood === "hiding" || mood === "peeking" || open];
  const t = still ? { duration: 0 } : soft;
  const [px, py] = mood === "reading" ? [look * 4.5, 3.5] : mood === "waiting" ? [0, -3.5] : [0, 0];
  const mouth = open ? "M50 91q10 11 20 0" : bad ? "M52 95q8-7 16 0" : mood === "hiding" || mood === "peeking" ? "M57 92h6" : "M53 91q7 6 14 0";
  return (
    <svg viewBox="0 0 120 112" className="h-24 w-auto overflow-visible" fill="none" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <defs>
        <linearGradient id="lock-body" x1="20" y1="44" x2="100" y2="112" gradientUnits="userSpaceOnUse"><stop stopColor="#2f9bff" /><stop offset="1" stopColor="#5b5ff0" /></linearGradient>
      </defs>
      <motion.path d="M38 54V34a22 22 0 0 1 44 0v20" strokeWidth="10" className="stroke-slate-400" style={{ transformOrigin: "82px 54px" }} initial={false} animate={open ? { y: -13, rotate: 24 } : { y: 0, rotate: 0 }} transition={t} />
      <motion.g style={{ transformOrigin: "60px 112px" }} initial={false} animate={open && !still ? { scaleY: [1, 0.9, 1.06, 1] } : { scaleY: 1 }} transition={{ duration: 0.45 }}>
        <rect x="18" y="46" width="84" height="66" rx="18" fill="url(#lock-body)" />
        {[["#f43f5e", bad], ["#10b981", open]].map(([c, on]) => <motion.rect key={c} x="18" y="46" width="84" height="66" rx="18" fill={c} initial={false} animate={{ opacity: on ? 1 : 0 }} transition={{ duration: still ? 0 : 0.25 }} />)}
        {[44, 76].map((x, i) => (
          <g key={x} className={shut[i] ? undefined : "lock-blink"}>
            <motion.g initial={false} animate={{ scaleY: shut[i] ? 0 : 1 }} transition={{ duration: still ? 0 : 0.14 }} style={{ transformOrigin: `${x}px 74px` }}>
              <circle cx={x} cy="74" r="10" fill="#fff" />
              <motion.circle cx={x} cy="74" r="5" fill="#101a4a" initial={false} animate={{ x: px, y: py }} transition={t} />
            </motion.g>
            <motion.path d={open ? `M${x - 8} 77q8-9 16 0` : `M${x - 8} 74q8 6 16 0`} stroke="#fff" strokeWidth="4" initial={false} animate={{ opacity: shut[i] ? 1 : 0 }} transition={{ duration: still ? 0 : 0.14 }} />
          </g>
        ))}
        <path d={mouth} stroke="#fff" strokeWidth="4" />
      </motion.g>
      {open && !still && Array.from({ length: 10 }, (_, i) => {
        const a = (i / 10) * Math.PI * 2;
        return <motion.circle key={i} cx="60" cy="66" r="3.5" fill={["#35c8f5", "#ffc94d", "#818cf8"][i % 3]} initial={{ x: 0, y: 0, opacity: 1 }} animate={{ x: Math.cos(a) * 84, y: Math.sin(a) * 62, opacity: 0 }} transition={{ duration: 0.75, ease: "easeOut" }} />;
      })}
    </svg>
  );
}

/** Tasks dropping into the columns of a board. */
const Board = () => [0, 1, 2].map((c) => (
  <g key={c} transform={`translate(${12 + c * 62} 14)`}>
    <rect width="54" height="92" rx="8" className="fill-white/[0.06]" /><rect x="8" y="8" width="24" height="5" rx="2.5" className="fill-white/25" />
    {Array.from({ length: 3 - c }, (_, i) => <rect key={i} x="7" y={20 + i * 23} width="40" height="18" rx="5" fill={["#1e82e8", "#818cf8", "#10b981"][c]} className="svc-drop" style={at(c * 0.5 + (2 - i) * 0.25)} />)}
  </g>
));

/** People being added and marked as contacted. */
const People = () => [0, 1, 2].map((i) => (
  <g key={i} transform={`translate(14 ${16 + i * 32})`}>
    <circle cx="13" cy="12" r="12" fill={["#ffb454", "#35c8f5", "#818cf8"][i]} /><circle cx="13" cy="9" r="4" fill="#fff" /><path d="M6 18a7 6 0 0 1 14 0z" fill="#fff" />
    <rect x="36" y="4" width={[78, 60, 70][i]} height="6" rx="3" className="svc-type fill-white/30" style={at(i * 0.5)} /><rect x="36" y="15" width={[50, 72, 44][i]} height="5" rx="2.5" className="svc-type fill-white/15" style={at(0.2 + i * 0.5)} />
    <path d="m150 12 5 6 11-12" pathLength="1" stroke="#10b981" strokeWidth="4" className="svc-draw" style={at(i * 0.5)} />
  </g>
));

/** A page filling with content. */
const Page = () => (
  <>
    <rect x="12" y="10" width="176" height="100" rx="9" className="fill-white/[0.06]" />
    {["#ff6b5e", "#ffc94d", "#34d399"].map((f, i) => <circle key={f} cx={24 + i * 11} cy="21" r="3.5" fill={f} />)}
    <rect x="24" y="36" width="70" height="60" rx="7" fill="#1e82e8" className="svc-drop" /><circle cx="44" cy="56" r="7" fill="#ffc94d" className="svc-drop" /><path d="M30 90l20-20 12 11 10-9 16 18z" fill="#fff" fillOpacity=".75" className="svc-drop" />
    <rect x="106" y="40" width="68" height="8" rx="4" fill="#35c8f5" className="svc-type" style={at(0.5)} />
    {[60, 48, 64].map((w, i) => <rect key={i} x="106" y={58 + i * 13} width={w} height="6" rx="3" className="svc-type fill-white/25" style={at(0.9 + i * 0.35)} />)}
  </>
);

/** Numbers going the right way. */
const Chart = () => (
  <>
    <path d="M14 104h172" strokeWidth="2.5" className="stroke-white/20" />
    {[24, 36, 30, 50, 58, 74].map((h, i) => <rect key={i} x={20 + i * 28} y={102 - h} width="18" height={h} rx="4" fill={i === 5 ? "#35c8f5" : "#5b5ff0"} fillOpacity={i === 5 ? 1 : 0.6} className="svc-grow" style={at(i * 0.12)} />)}
    <path d="m29 66 28-14 28 6 28-22 28-8 28-16" pathLength="1" stroke="#ffb454" strokeWidth="4" className="svc-draw" />
  </>
);

const CARDS = [
  [Board, "left-[5%] top-[14%] xl:left-[11%]", -5, "M23 28C34 30 34 44 41 47"], [Chart, "bottom-[13%] left-[7%] xl:left-[14%]", 4, "M25 76C34 74 34 62 41 58"],
  [People, "right-[5%] top-[17%] xl:right-[11%]", 5, "M77 30C67 32 67 45 59 47"], [Page, "bottom-[11%] right-[7%] xl:right-[14%]", -4, "M75 77C66 75 66 62 59 58"],
];

/** What's behind the door: small moving views of the admin around the form, on screens with room for them. */
export function Workspace({ still, open }) {
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0 hidden lg:block">
      <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-0 h-full w-full" fill="none">
        {CARDS.map(([, , , d], i) => (
          <g key={i}><path d={d} vectorEffect="non-scaling-stroke" strokeWidth="1.5" strokeDasharray="3 7" className="flok-link stroke-cyan/50" /></g>
        ))}
      </svg>
      {CARDS.map(([Scene, place, tilt], i) => (
        <motion.div key={i} className={`absolute w-44 xl:w-56 ${place}`} initial={still ? false : { opacity: 0, scale: 0.5, x: i < 2 ? 160 : -160, rotate: 0 }} animate={open ? { opacity: 0, scale: 1.2 } : { opacity: 1, scale: 1, x: 0, rotate: tilt }}
          transition={{ type: "spring", stiffness: 70, damping: 14, delay: open ? 0 : 0.35 + i * 0.12 }}>
          <div className="soft-bob card bg-panel/80 p-2 backdrop-blur" style={at(i * -0.9)}><svg viewBox="0 0 200 120" className="block h-auto w-full" fill="none" strokeLinecap="round" strokeLinejoin="round"><Scene /></svg></div>
        </motion.div>
      ))}
    </div>
  );
}

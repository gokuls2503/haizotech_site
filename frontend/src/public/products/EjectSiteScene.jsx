import { useRef } from "react";
import { motion, useInView, useReducedMotion } from "framer-motion";
import { useAutoCycle } from "../../lib/useAutoCycle";
import { cn } from "../../lib/utils";

/* EjectSite: blocks lift off a published page and land as lines of code, once per export mode. */
const K = "#6d5df0", T = "#12b5a5", S = "#f59a3c", G = "#b9bfdc"; // keyword, tag, string, plain
const MODES = [
  { label: "HTML", file: "index.html", rows: [[0, 74, T], [14, 118, G], [14, 92, S], [28, 128, K], [28, 84, G], [14, 60, T], [0, 74, T]] },
  { label: "React + Vite", file: "App.jsx", rows: [[0, 132, K], [0, 104, S], [0, 150, K], [14, 70, T], [28, 122, S], [28, 98, T], [14, 70, T]] },
  { label: "Next.js", file: "app/page.tsx", rows: [[0, 110, K], [0, 160, K], [14, 126, G], [14, 82, T], [28, 112, S], [28, 136, T], [14, 82, T]] },
];
// where each block sits on the page: x, y, w, h, colour
const BLOCKS = [
  [40, 142, 92, 62, "#8f83ff"], [142, 146, 82, 12, "#2c2f63"], [142, 166, 66, 8, "#c3c7e6"], [142, 184, 46, 18, "#ff8a5c"],
  [40, 218, 56, 74, "#5cc8f2"], [104, 218, 56, 74, "#ffc65c"], [168, 218, 56, 74, "#58cfae"],
];
const ROW = (i) => 148 + i * 21;
const EASE = [0.5, 0, 0.2, 1];

export default function EjectSiteScene({ interactive }) {
  const ref = useRef(null);
  const reduce = useReducedMotion();
  const inView = useInView(ref, { amount: 0.3 });
  const { active, pick, pauseProps } = useAutoCycle(MODES.length, { ms: 4200, enabled: inView });
  const mode = MODES[active];
  const still = reduce ? false : undefined; // `initial={false}` renders the finished state

  return (
    <div ref={ref} className="absolute inset-0 bg-[linear-gradient(150deg,#8b7dff,#5546e0_55%,#33289e)]" {...(interactive ? pauseProps : {})}>
      <svg viewBox="0 0 560 420" preserveAspectRatio="xMidYMid slice" className="h-full w-full" role="img"
        aria-label={`A published page turning into ${mode.label} source code`}>
        <circle cx="280" cy="220" r="150" fill="#fff" opacity="0.07" /><circle cx="280" cy="220" r="230" fill="#fff" opacity="0.05" />

        {/* the published page */}
        <rect x="30" y="112" width="212" height="206" rx="14" fill="#1a1257" opacity="0.3" />
        <rect x="24" y="102" width="216" height="206" rx="14" fill="#fff" />
        <path d="M24 116a14 14 0 0 1 14-14h188a14 14 0 0 1 14 14v14H24z" fill="#e8e6ff" />
        {["#ff6b6b", "#ffc65c", "#58cfae"].map((c, i) => <circle key={c} cx={40 + i * 13} cy="116" r="4" fill={c} />)}
        <rect x="86" y="110" width="126" height="12" rx="6" fill="#fff" />

        {/* the code window */}
        <rect x="326" y="112" width="216" height="206" rx="14" fill="#1a1257" opacity="0.3" />
        <rect x="320" y="102" width="216" height="206" rx="14" fill="#fff" />
        <path d="M320 116a14 14 0 0 1 14-14h188a14 14 0 0 1 14 14v14H320z" fill="#221a6b" />
        <text x="336" y="121.500" fontSize="14" fontWeight="600" fill="#fff">{mode.file}</text>

        <path d="M250 205h52m-13-13 13 13-13 13" fill="none" stroke="#fff" strokeWidth="7" strokeLinecap="round" strokeLinejoin="round" className="eject-arrow" />

        <g key={active}>
          {BLOCKS.map(([x, y, w, h, c], i) => (
            <g key={i}>
              <rect x={x + 1.5} y={y + 1.5} width={w - 3} height={h - 3} rx={Math.min(7, h / 2 - 1.5)} fill="none" stroke={c} strokeWidth="1.5" strokeDasharray="4 4" opacity="0.6" />
              <motion.rect x={x} y={y} width={w} height={h} rx={Math.min(8, h / 2)} fill={c}
                initial={still} animate={reduce ? {} : { opacity: [1, 1, 0.12, 0.12, 1], scale: [1, 1.06, 0.9, 0.9, 1] }}
                transition={{ duration: 3.9, delay: i * 0.1, times: [0, 0.06, 0.14, 0.8, 0.9] }} />
            </g>
          ))}
          {mode.rows.map(([indent, w, c], i) => (
            <g key={i}>
              <text x="342" y={ROW(i) + 8} fontSize="10" textAnchor="middle" fill="#a5a9cc">{i + 1}</text>
              <motion.rect x={356 + indent * 0.8} y={ROW(i)} height="9" rx="4.500" fill={c} initial={reduce ? false : { width: 0 }} animate={{ width: w }}
                transition={{ delay: 0.95 + i * 0.16, duration: 0.4, ease: "easeOut" }} />
            </g>
          ))}
          {/* in flight */}
          {!reduce && BLOCKS.map(([x, y, w, h, c], i) => {
            const from = [x + w / 2, y + h / 2], to = [362 + mode.rows[i][0], ROW(i) + 4];
            return (
              <motion.rect key={i} x="-9" y="-9" width="18" height="18" rx="5" fill={c} stroke="#fff" strokeWidth="2"
                initial={{ x: from[0], y: from[1], opacity: 0, scale: 1.3, rotate: 0 }}
                animate={{ x: [from[0], (from[0] + to[0]) / 2, to[0]], y: [from[1], Math.min(from[1], to[1]) - 46, to[1]], opacity: [0, 1, 1, 0], scale: [1.3, 1, 0.5], rotate: 200 }}
                transition={{ delay: 0.25 + i * 0.13, duration: 0.95, ease: EASE, opacity: { delay: 0.25 + i * 0.13, duration: 0.95, times: [0, 0.1, 0.88, 1] } }} />
            );
          })}
          <motion.g initial={reduce ? false : { opacity: 0, scale: 0 }} animate={{ opacity: 1, scale: 1 }} transition={{ delay: 2.4, type: "spring", stiffness: 300, damping: 14 }}>
            <circle cx="528" cy="302" r="20" fill="#12b57f" stroke="#fff" strokeWidth="4" />
            <path d="m519 302 7 7 12-13" fill="none" stroke="#fff" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
          </motion.g>
        </g>
      </svg>
      {interactive && (
        <div className="absolute left-1/2 top-1.5 flex sm:top-3 -translate-x-1/2 gap-1 rounded-xl bg-[#1a1257]/50 p-1" role="group" aria-label="Export format">
          {MODES.map((m, i) => (
            <button key={m.label} type="button" aria-pressed={i === active} onClick={() => pick(i)}
              className={cn("min-h-9 whitespace-nowrap rounded-lg px-3 text-[13px] font-semibold transition", i === active ? "bg-[#fff] text-[#33289e]" : "text-on-accent hover:bg-[#fff]/15")}>
              {m.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

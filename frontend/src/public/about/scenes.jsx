import { useRef } from "react";
import { motion, useInView, useReducedMotion } from "framer-motion";
import { Telescope } from "lucide-react";

/* Small decorative scenes for the About page. Loops are CSS (index.css), so the site-wide
   reduced-motion rule stops them; every scene still reads as a finished picture when still. */

/** Header: an idea's sparks land and stack up into a product. */
export function IdeaScene() {
  const reduce = useReducedMotion();
  const layer = (y) => `M140 ${y}l84 42-84 42-84-42z`;
  const LAYERS = [["#162278", "#0f1857", 236], ["#6366f1", "#4245c4", 208], ["#1e82e8", "#1560b5", 180]];
  return (
    <svg viewBox="0 0 280 340" className="h-auto w-full" aria-hidden>
      {LAYERS.map(([top, side, y], i) => (
        <motion.g key={y} initial={reduce ? false : { opacity: 0, y: -46 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.6 + i * 0.3, type: "spring", stiffness: 190, damping: 15 }}>
          <path d={`M56 ${y + 42}l84 42 84-42v14l-84 42-84-42z`} fill={side} />
          <path d={layer(y)} fill={top} />
        </motion.g>
      ))}
      <path d="M112 222l28-14 28 14-28 14z" fill="#fff" opacity="0.9" className="soft-blink" />
      {[0, 1, 2, 3].map((i) => <rect key={i} x={122 + i * 12} y="122" width="7" height="7" rx="2" fill={["#f59e0b", "#02a1f2", "#6366f1", "#f59e0b"][i]} className="idea-spark" style={{ animationDelay: `${-i * 0.55}s` }} />)}
      <g className="soft-bob">
        {[-60, -30, 0, 30, 60].map((a) => <path key={a} d="M140 4v12" transform={`rotate(${a} 140 66)`} stroke="#f59e0b" strokeWidth="5" strokeLinecap="round" className="soft-blink" style={{ animationDelay: `${Math.abs(a) / 90}s` }} />)}
        <path d="M140 28a36 36 0 0 0-21 65c4 3 6 7 6 12h30c0-5 2-9 6-12a36 36 0 0 0-21-65z" fill="#ffc94d" />
        <path d="M121 55a22 22 0 0 1 15-13" fill="none" stroke="#fff" strokeWidth="5" strokeLinecap="round" opacity="0.8" />
        <path d="M129 82v-14l11 8 11-8v14" fill="none" stroke="#b36b00" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
        <rect x="126" y="107" width="28" height="7" rx="3.5" fill="#64748b" /><rect x="130" y="116" width="20" height="6" rx="3" fill="#64748b" />
      </g>
    </svg>
  );
}

/** The slot reshapes itself to take the ball: software that fits you. */
export function FitScene() {
  return (
    <div aria-hidden className="relative h-24 w-24 shrink-0 overflow-hidden rounded-2xl bg-[linear-gradient(135deg,#2c8bf2,#1b48b8)]">
      <span className="fit-slot absolute left-7 top-[42px] h-10 w-10 bg-[#0d2a6b]" />
      <span className="fit-ball absolute left-[30px] top-[45px] h-[34px] w-[34px] rounded-full bg-[#fff] shadow-md" />
    </div>
  );
}

/** A wobbling pile pulls itself into a solid stack. */
export function StackScene() {
  return (
    <div aria-hidden className="relative flex h-24 w-24 shrink-0 flex-col items-center justify-end gap-1 overflow-hidden rounded-2xl bg-[linear-gradient(135deg,#7b72f5,#4038b5)] pb-4">
      {["#ffc94d", "#9be7d8", "#fff"].map((c, i) => <span key={c} className={`pile pile-${i} block h-[18px] w-12 rounded-[5px]`} style={{ background: c }} />)}
    </div>
  );
}

/** An arrow landing in the bullseye. */
export function TargetScene() {
  return (
    <svg viewBox="0 0 200 160" className="h-full w-full overflow-visible" aria-hidden>
      <circle cx="122" cy="84" r="62" fill="#fff" className="soft-pulse" />
      {[[62, "#fff"], [46, "#7db8fb"], [30, "#fff"], [14, "#ff7d5c"]].map(([r, c]) => <circle key={r} cx="122" cy="84" r={r} fill={c} />)}
      <g className="arrow-hit" stroke="#0d2257" strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" fill="none">
        <path d="M120 82 38 30" /><path d="m38 30-20 0M38 30l-6-19" stroke="#ffc94d" /><path d="m56 41-20 1M56 41l-6-19" stroke="#ffc94d" />
      </g>
    </svg>
  );
}

const STARS = [[84, 62], [112, 28], [146, 50], [182, 22], [176, 84], [146, 50]];

/** A telescope finding a constellation, star by star. */
export function VisionScene() {
  return (
    <svg viewBox="0 0 200 160" className="h-full w-full" aria-hidden>
      <path d={`M${STARS.map((p) => p.join(" ")).join("L")}`} pathLength="1" fill="none" stroke="#fff" strokeOpacity="0.75" strokeWidth="2.5" strokeLinejoin="round" className="constellation" />
      {STARS.slice(0, 5).map(([x, y], i) => (
        <path key={i} transform={`translate(${x} ${y})`} d="M0-11 3-3 11 0 3 3 0 11-3 3-11 0-3-3z" fill={i === 3 ? "#ffc94d" : "#fff"} className="soft-blink" style={{ animationDelay: `${i * 0.35}s` }} />
      ))}
      <g className="scope"><Telescope x={4} y={76} width={82} height={82} color="#fff" strokeWidth={1.6} /></g>
    </svg>
  );
}

/** Map pin that lands, with ripples. */
export function PinScene() {
  const reduce = useReducedMotion();
  // watch the box, not the pin: the pin starts outside its card, where it never counts as visible
  const ref = useRef(null);
  const seen = useInView(ref, { once: true, amount: 0.6 });
  return (
    <div ref={ref} aria-hidden className="relative h-40 w-40">
      {[0, 1, 2].map((i) => <span key={i} className="pin-ripple absolute bottom-0 left-1/2 h-14 w-36 rounded-[50%] border-2 border-cyan" style={{ animationDelay: `${-i}s` }} />)}
      <motion.svg viewBox="0 0 80 104" className="absolute bottom-7 left-1/2 h-28 -translate-x-1/2" initial={reduce ? false : { y: -90, opacity: 0 }} animate={seen || reduce ? { y: 0, opacity: 1 } : {}}
        transition={{ type: "spring", stiffness: 240, damping: 13, delay: 0.25 }}>
        <path d="M40 102S6 66 6 38a34 34 0 0 1 68 0c0 28-34 64-34 64z" fill="#1e82e8" />
        <path d="M40 102s34-36 34-64A34 34 0 0 0 40 4z" fill="#1560b5" />
        <circle cx="40" cy="38" r="20" fill="#fff" />
        <image href="/logo.svg" x="26" y="26.500" width="28" height="23" />
      </motion.svg>
    </div>
  );
}

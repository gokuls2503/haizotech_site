import { motion, useReducedMotion } from "framer-motion";
import { Code2, Lightbulb, Palette, UserRound } from "lucide-react";

/* Decorative scenes for the Careers page. Loops are CSS (index.css), so the site-wide
   reduced-motion rule stops them; base styles are the finished picture. */

const RAD = Math.PI / 180;

/** Gear outline centred on 0,0. `phase` is the angle of one tooth, in degrees. */
function gearPath(teeth, r, phase) {
  const step = 360 / teeth;
  const at = (radius, deg) => `${(radius * Math.cos(deg * RAD)).toFixed(2)} ${(radius * Math.sin(deg * RAD)).toFixed(2)}`;
  return Array.from({ length: teeth }, (_, i) => {
    const a = phase + i * step;
    return `${i ? "L" : "M"}${at(r - 6, a - step * 0.3)}L${at(r + 5, a - step * 0.15)}L${at(r + 5, a + step * 0.15)}L${at(r - 6, a + step * 0.3)}`;
  }).join("") + "Z";
}

// Pitch radius is 3.6 x teeth, so all three share a tooth size. Each driven gear sits at an angle
// where the first has a tooth, and is phased to have a gap there; speeds are inverse to teeth.
const PITCH = 3.6;
const A = { n: 16, x: 105, y: 132, phase: 0, color: "#1e82e8", icon: Code2, size: 34 };
const mesh = (n, angle, rest) => {
  const d = (A.n + n) * PITCH;
  return { n, x: A.x + d * Math.cos(angle * RAD), y: A.y + d * Math.sin(angle * RAD), phase: angle + 180 - 180 / n, back: true, ...rest };
};
const GEARS = [
  A,
  mesh(12, -45, { color: "#f59e0b", icon: Lightbulb, size: 26 }),
  mesh(14, 67.5, { color: "#6366f1", icon: Palette, size: 30 }),
];

/** Engineering, product and design as gears that only turn together. */
export function GearsScene() {
  const reduce = useReducedMotion();
  return (
    <svg viewBox="30 8 220 284" className="ml-auto h-auto w-[82%]" aria-hidden>
      {GEARS.map(({ n, x, y, phase, color, back, icon: I, size }, i) => {
        const r = n * PITCH;
        return (
          <motion.g key={n} initial={reduce ? false : { opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.3 + i * 0.25, duration: 0.6 }}>
            <g transform={`translate(${x} ${y})`}>
              <g className="gear" style={{ animationDuration: `${n * 1.5}s`, animationDirection: back ? "reverse" : "normal" }}>
                <path d={gearPath(n, r, phase)} fill={color} strokeLinejoin="round" stroke={color} strokeWidth="2" />
                <circle r={r * 0.72} fill="none" stroke="#fff" strokeOpacity="0.35" strokeWidth="3" strokeDasharray={`${r * 0.5} ${r * 0.254}`} />
              </g>
              <circle r={r * 0.52} fill="#fff" />
              <I x={-size / 2} y={-size / 2} width={size} height={size} color={color} />
            </g>
          </motion.g>
        );
      })}
    </svg>
  );
}

/** A conversation, back and forth. */
export function TalkScene() {
  return (
    <svg viewBox="0 0 200 120" className="h-full w-full" aria-hidden>
      <g className="chat chat-a"><path d="M22 14h88a12 12 0 0 1 12 12v18a12 12 0 0 1-12 12H40L24 68V56h-2a12 12 0 0 1-12-12V26a12 12 0 0 1 12-12z" fill="#fff" />
        <rect x="26" y="27" width="66" height="6" rx="3" fill="#9cc4f7" /><rect x="26" y="39" width="42" height="6" rx="3" fill="#9cc4f7" /></g>
      <g className="chat chat-b"><path d="M104 62h74a12 12 0 0 1 12 12v16a12 12 0 0 1-12 12h-2v12l-16-12h-56a12 12 0 0 1-12-12V74a12 12 0 0 1 12-12z" fill="#ffc94d" />
        {[0, 1, 2].map((i) => <circle key={i} cx={125 + i * 16} cy="82" r="5" fill="#7a4d00" className="soft-blink" style={{ animationDelay: `${i * 0.25}s` }} />)}</g>
    </svg>
  );
}

/** Five days, then something ships. */
export function ShipScene() {
  return (
    <svg viewBox="0 0 200 120" className="h-full w-full" aria-hidden>
      {[0, 1, 2, 3, 4].map((i) => {
        const last = i === 4;
        return (
          <g key={i} transform={`translate(${10 + i * 37} 42)`}>
            <rect width="32" height="40" rx="8" fill="#fff" opacity="0.28" />
            <g className="day" style={{ animationDelay: `${i * 0.45}s` }}>
              <rect width="32" height="40" rx="8" fill={last ? "#ffc94d" : "#fff"} />
              {last
                ? <path d="M16 30V11m-8 8 8-8 8 8" fill="none" stroke="#7a4d00" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
                : <path d="m9 21 5 5 9-11" fill="none" stroke="#0f8276" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />}
            </g>
          </g>
        );
      })}
    </svg>
  );
}

/** Planting your flag on what you built. */
export function OwnScene() {
  return (
    <svg viewBox="0 0 200 120" className="h-full w-full" aria-hidden>
      <rect x="98" y="8" width="5" height="62" rx="2.5" fill="#fff" />
      <path d="M103 11c14-7 24 6 42 0v27c-18 6-28-7-42 0z" fill="#ffc94d" className="flag" />
      <path d="M100 58l44 17-44 17-44-17z" fill="#fff" /><path d="M56 75l44 17v26l-44-17z" fill="#d6d3ff" /><path d="M144 75l-44 17v26l44-17z" fill="#b1abfb" />
      <rect x="98" y="50" width="5" height="25" rx="2.5" fill="#fff" />
    </svg>
  );
}

/** One team, in one circle. */
export function TeamScene() {
  return (
    <div aria-hidden className="relative mx-auto h-full w-32">
      <div className="absolute inset-3 rounded-full border-2 border-dashed border-white/40" />
      <div className="absolute inset-[38px] grid place-items-center rounded-full bg-[#fff]"><img src="/logo.svg" alt="" className="h-6 w-auto" /></div>
      <div className="orbit absolute inset-0">
        {["#ffc94d", "#ff9b7a", "#9be7d8", "#c9c5ff"].map((c, i) => (
          <span key={c} className="absolute -translate-x-1/2 -translate-y-1/2" style={{ left: `${50 + 41 * Math.cos((i * Math.PI) / 2 + 0.785)}%`, top: `${50 + 41 * Math.sin((i * Math.PI) / 2 + 0.785)}%` }}>
            <span className="orbit-item grid h-9 w-9 place-items-center rounded-full text-[#162278] shadow-md" style={{ background: c }}><UserRound className="h-5 w-5" /></span>
          </span>
        ))}
      </div>
    </div>
  );
}

const CONFETTI = Array.from({ length: 14 }, (_, i) => ({ a: (i / 14) * Math.PI * 2, d: 62 + (i % 3) * 18, c: ["#1e82e8", "#f59e0b", "#10b981", "#6366f1"][i % 4] }));

/** Drawn tick with a burst, for a sent application. */
export function SentScene() {
  const reduce = useReducedMotion();
  return (
    <svg viewBox="0 0 220 160" className="mx-auto h-36" aria-hidden>
      {!reduce && CONFETTI.map(({ a, d, c }, i) => (
        <motion.rect key={i} x="106" y="76" width="8" height="8" rx="2" fill={c} initial={{ x: 0, y: 0, opacity: 0, scale: 0.4 }}
          animate={{ x: Math.cos(a) * d, y: Math.sin(a) * d * 0.8, opacity: [0, 1, 1, 0], scale: 1, rotate: 200 }} transition={{ delay: 0.35, duration: 1.1, ease: "easeOut" }} />
      ))}
      <motion.circle cx="110" cy="80" r="40" fill="#10b981" initial={reduce ? false : { scale: 0 }} animate={{ scale: 1 }} transition={{ type: "spring", stiffness: 240, damping: 14 }} />
      <motion.path d="m92 81 13 13 24-27" fill="none" stroke="#fff" strokeWidth="8" strokeLinecap="round" strokeLinejoin="round" initial={reduce ? false : { pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ delay: 0.25, duration: 0.4 }} />
    </svg>
  );
}

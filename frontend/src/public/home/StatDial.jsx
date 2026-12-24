import { motion, useReducedMotion } from "framer-motion";

const R = 24;
const track = <circle cx="30" cy="30" r={R} strokeWidth="5" className="stroke-white/10" />;

/**
 * A small moving picture chosen from how the number is written, so any stat set in the admin gets one:
 * "100%" fills a ring, "24/7" circles without stopping, "<24h" is a ticking clock, the rest are growing bars.
 */
export default function StatDial({ value, delay = 0 }) {
  const reduce = useReducedMotion();
  const v = String(value);
  const percent = v.match(/(\d+(?:\.\d+)?)\s*%/);
  const enter = (from, to, d, duration) => ({
    initial: reduce ? false : from, whileInView: to, viewport: { once: true }, transition: { delay: delay + d, duration, ease: [0.22, 1, 0.36, 1] },
  });
  let art;
  if (percent) {
    const part = Math.min(1, percent[1] / 100);
    art = (
      <>
        {track}
        {/* nothing to fill at 0%: the ring empties instead */}
        <motion.circle cx="30" cy="30" r={R} strokeWidth="5" stroke="url(#stat-ring)" transform="rotate(-90 30 30)"
          {...enter({ pathLength: part ? 0 : 1, opacity: 1 }, { pathLength: part, opacity: part ? 1 : 0 }, 0.1, 1.6)} />
        <motion.path d="m21 31 6 6 12-13" strokeWidth="4.5" className="stroke-cyan" {...enter({ pathLength: 0, opacity: 0 }, { pathLength: 1, opacity: 1 }, 1.4, 0.4)} />
      </>
    );
  } else if (/\d\s*\/\s*\d/.test(v)) {
    art = (
      <>
        {track}
        <g className="stat-spin"><path d="M30 6a24 24 0 0 1 24 24" strokeWidth="5" stroke="url(#stat-ring)" /><circle cx="54" cy="30" r="5" className="fill-cyan" /></g>
        <circle cx="30" cy="30" r="9" className="soft-pulse fill-cyan" /><circle cx="30" cy="30" r="6" className="fill-cyan" />
      </>
    );
  } else if (/\d\s*(h|hr|hrs|hours?|m|min|mins|minutes?|days?)\b/i.test(v)) {
    art = (
      <>
        <circle cx="30" cy="30" r={R} strokeWidth="5" stroke="url(#stat-ring)" />
        <path d="M30 30V20" strokeWidth="4.5" className="stat-hand stat-hand-slow stroke-white" />
        <path d="M30 30V15" strokeWidth="3" className="stat-hand stroke-cyan" />
        <circle cx="30" cy="30" r="3" className="fill-cyan" />
      </>
    );
  } else {
    art = [18, 28, 22, 40].map((h, i) => <rect key={i} x={8 + i * 12} y={50 - h} width="8" height={h} rx="3" fill="url(#stat-ring)" className="svc-grow" style={{ animationDelay: `${i * 0.15}s` }} />);
  }
  return (
    <svg viewBox="0 0 60 60" className="h-12 w-12 sm:h-14 sm:w-14" fill="none" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <defs><linearGradient id="stat-ring" x1="0" y1="0" x2="60" y2="60" gradientUnits="userSpaceOnUse"><stop stopColor="#02a1f2" /><stop offset="1" stopColor="#818cf8" /></linearGradient></defs>
      {art}
    </svg>
  );
}

import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { motion, useReducedMotion, useSpring } from "framer-motion";
import { ArrowLeft } from "lucide-react";
import { useSection } from "../../lib/content";
import { cn } from "../../lib/utils";
import { Reveal } from "../../components/motion";
import { VanShape } from "../FooterScene";
import { LetterName } from "../products/ProductSections";

const drop = { hidden: { opacity: 0, y: -160, rotate: -14 }, show: { opacity: 1, y: 0, rotate: 0, transition: { type: "spring", stiffness: 190, damping: 13 } } };

/** The zero. Its needle searches for the way home by itself, or follows a mouse once there is one. */
function Compass() {
  const ref = useRef(null);
  const reduce = useReducedMotion();
  const [led, setLed] = useState(false);
  const angle = useSpring(180, { stiffness: 90, damping: 9 });
  useEffect(() => {
    if (reduce) return;
    let last = 180;
    const onMove = (e) => {
      if (e.pointerType !== "mouse" || !ref.current) return;
      const r = ref.current.getBoundingClientRect();
      const to = (Math.atan2(e.clientX - r.left - r.width / 2, r.top + r.height / 2 - e.clientY) * 180) / Math.PI;
      last += ((((to - last) % 360) + 540) % 360) - 180; // the short way round
      angle.set(last);
      setLed(true);
    };
    window.addEventListener("pointermove", onMove);
    return () => window.removeEventListener("pointermove", onMove);
  }, [reduce, angle]);
  return (
    <svg ref={ref} viewBox="-90 -90 180 180" className="h-[0.86em] w-[0.86em]">
      <defs><linearGradient id="lost-rim" x1="0" y1="0" x2="1" y2="1"><stop stopColor="#35c8f5" /><stop offset="1" stopColor="#6366f1" /></linearGradient></defs>
      <circle r="78" fill="none" stroke="url(#lost-rim)" strokeWidth="17" />
      <circle r="69" fill="var(--color-panel)" />
      {[...Array(24)].map((_, i) => <path key={i} d={`M0-63v${i % 6 ? 5 : 11}`} stroke={i % 6 ? "#94a3b8" : "#02a1f2"} strokeOpacity={i % 6 ? 0.5 : 1} strokeWidth={i % 6 ? 2 : 4} strokeLinecap="round" transform={`rotate(${i * 15})`} />)}
      <motion.g style={{ rotate: angle, originX: "0px", originY: "0px", transformBox: "view-box" }}>
        <g className={cn(!led && "lost-search")}>
          <path d="M0-52 13 0h-26z" fill="#ff6b5e" /><path d="M0 52 13 0h-26z" fill="#dbe7fb" />
          <circle r="9" fill="#0f2f7a" /><circle r="3.5" fill="#fff" />
        </g>
      </motion.g>
    </svg>
  );
}

function LostVan() {
  return (
    <svg aria-hidden viewBox="0 0 600 120" className="mx-auto block w-full max-w-xl [mask-image:linear-gradient(90deg,transparent,#000_14%,#000_86%,transparent)]">
      <path d="M0 106h600" strokeWidth="2" className="stroke-white/20" /><path d="M0 114h600" strokeWidth="2" strokeDasharray="18 14" className="stroke-white/20" />
      <rect x="337" y="14" width="6" height="92" rx="3" fill="#94a3b8" />
      {[["M300 18h62l12 9-12 9h-62z", "#1e82e8"], ["M380 42h-62l-12 9 12 9h62z", "#8b5cf6"], ["M304 66h56l12 9-12 9h-56z", "#10b981"]].map(([d, c], i) => (
        <g key={c} className="lost-board" style={{ animationDelay: `${i * 0.35}s` }}><path d={d} fill={c} /><path d={`M${316 + (i === 1 ? 6 : 0)} ${27 + i * 24}h34`} stroke="#fff" strokeOpacity=".75" strokeWidth="4" strokeLinecap="round" /></g>
      ))}
      <g className="lost-van">
        <g transform="translate(0 66) scale(1.25)"><VanShape body="#1e82e8" cab="#35c8f5" /></g>
        {[[20, 0, 0], [42, -14, 0.25], [64, 0, 0.5]].map(([x, y, s], i) => (
          <text key={x} x={x} y={56 + y} textAnchor="middle" fontSize={i === 1 ? 30 : 20} fontWeight="700" fill="#f59e0b" className="lost-ask font-display" style={{ animationDelay: `${s}s` }}>?</text>
        ))}
      </g>
    </svg>
  );
}

export default function NotFound() {
  const c = useSection("global", "notfound");
  const reduce = useReducedMotion();
  return (
    <section className="relative isolate grid min-h-[88vh] place-items-center overflow-hidden pb-10 pt-28 text-center">
      <div aria-hidden className="absolute inset-0 -z-10 [mask-image:linear-gradient(#000_50%,transparent)]">
        <div className="grid-bg absolute inset-0" />
        <div className="absolute left-1/2 top-10 h-[380px] w-[720px] -translate-x-1/2 rounded-full bg-brand/20 blur-[120px]" />
        <div className="drift absolute right-[12%] top-28 h-56 w-56 rounded-full bg-violet/20 blur-3xl" />
      </div>
      <div className="container-x w-full min-w-0">
        <motion.div aria-hidden className="flex items-center justify-center gap-1 font-display text-[7.5rem] font-bold leading-none sm:gap-3 sm:text-[13rem]"
          initial={reduce ? false : "hidden"} animate="show" variants={{ show: { transition: { staggerChildren: 0.14 } } }}>
          {["4", null, "4"].map((n, i) => (
            <motion.span key={i} variants={drop} whileHover={reduce ? undefined : { y: -10, rotate: i - 1 ? (i - 1) * 6 : 0 }} className={cn("inline-block", n && "text-gradient")}>{n || <Compass />}</motion.span>
          ))}
        </motion.div>
        <LetterName name={c.title || ""} step={0.03} className="!mt-3 text-2xl sm:text-4xl" />
        <Reveal delay={0.4}><p className="mx-auto mt-3 max-w-md text-slate-400">{c.body}</p></Reveal>
        <Reveal delay={0.5}><Link to="/" className="btn-primary group mt-7"><ArrowLeft className="h-4 w-4 transition-transform group-hover:-translate-x-1" /> {c.button}</Link></Reveal>
        <div className="mt-10"><LostVan /></div>
      </div>
    </section>
  );
}

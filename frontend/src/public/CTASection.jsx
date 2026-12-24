import { useRef } from "react";
import { useLocation } from "react-router-dom";
import { motion, useInView, useReducedMotion } from "framer-motion";
import { ArrowRight, ArrowUpRight, CheckCircle2 } from "lucide-react";
import { Magnetic, Reveal } from "../components/motion";
import { ContentLink, useSection } from "../lib/content";

const TANGLE = "M22 62C40 4 112 8 96 60S28 102 50 44 142 18 130 76 58 96 86 34 178 28 160 72 108 92 134 50C158 12 204 56 250 56H486";

/** A tangled line that straightens out and ends in a tick: the problem, then the solution. */
function Untangle({ play, reduce }) {
  const t = (delay, duration) => (reduce ? { duration: 0 } : { delay, duration, ease: "easeInOut" });
  return (
    <svg viewBox="0 0 560 112" className="relative mx-auto block h-auto w-full max-w-[460px]" fill="none" strokeLinecap="round" aria-hidden>
      <defs>
        <linearGradient id="untangle" x1="0" x2="560" y1="0" y2="0" gradientUnits="userSpaceOnUse">
          <stop stopColor="#ff9b7a" /><stop offset=".38" stopColor="#8f9bff" /><stop offset="1" stopColor="#35c8f5" />
        </linearGradient>
      </defs>
      <motion.path d={TANGLE} stroke="url(#untangle)" strokeWidth="5" initial={{ pathLength: 0 }} animate={{ pathLength: play ? 1 : 0 }} transition={t(0.2, 2)} />
      {play && !reduce && <path d={TANGLE} pathLength="1" stroke="#fff" strokeWidth="7" className="untangle-spark" />}
      <motion.g initial={{ scale: 0 }} animate={{ scale: play ? 1 : 0 }} transition={reduce ? { duration: 0 } : { delay: 2.1, type: "spring", stiffness: 260, damping: 13 }}>
        <circle cx="514" cy="56" r="27" fill="#35c8f5" />
        <motion.path d="m502 57 8 8 16-17" stroke="#0b1a55" strokeWidth="6" strokeLinejoin="round" initial={{ pathLength: 0 }} animate={{ pathLength: play ? 1 : 0 }} transition={t(2.3, 0.3)} />
      </motion.g>
    </svg>
  );
}

/** The bottom banner: shared text from the admin, unless the page brings its own title or paragraph. */
export default function CTASection({ title: ownTitle, children }) {
  const c = useSection("global", "cta");
  const title = ownTitle || c.title;
  const ref = useRef(null);
  const reduce = useReducedMotion();
  const play = useInView(ref, { once: true, amount: 0.45 });
  const words = title.split(" ");
  // on the page the second button points to, it would link nowhere: use the alternative
  const here = useLocation().pathname.replace(/\/$/, "") === c.second_to;
  const [to, label] = here ? [c.alt_to, c.alt] : [c.second_to, c.second];
  return (
    <section className="container-x mt-32">
      <Reveal>
        <div ref={ref} className="force-dark noise relative isolate overflow-hidden rounded-3xl border border-line-strong bg-gradient-to-br from-navy via-[#0d2a6b] to-ink-2 px-6 py-12 text-center sm:px-16 sm:py-14">
          <div className="drift pointer-events-none absolute -right-40 -top-52 -z-10 h-[520px] w-[520px] bg-[radial-gradient(circle,rgb(2_161_242/0.4),transparent_65%)]" />
          <div className="drift drift-b pointer-events-none absolute -bottom-60 -left-40 -z-10 h-[560px] w-[560px] bg-[radial-gradient(circle,rgb(99_102_241/0.45),transparent_65%)]" />
          <Untangle play={play} reduce={reduce} />
          <h2 className="relative mt-5 text-3xl font-bold sm:text-5xl" aria-label={title}>
            {words.map((w, i) => (
              <span key={i} aria-hidden>
                <motion.span className="inline-block" initial={reduce ? false : { opacity: 0, y: 26 }} animate={play || reduce ? { opacity: 1, y: 0 } : {}}
                  transition={{ delay: 0.25 + i * 0.09, duration: 0.55, ease: [0.22, 1, 0.36, 1] }}>{w}</motion.span>{i < words.length - 1 && " "}
              </span>
            ))}
          </h2>
          <p className="relative mx-auto mt-5 max-w-xl text-slate-300">
            {children || c.body}
          </p>
          <div className="relative mt-8 flex flex-wrap justify-center gap-3">
            {c.button && <Magnetic>
              <ContentLink to={c.button_to} className="btn-primary cta-shine group relative overflow-hidden bg-white text-ink shadow-none hover:bg-slate-100">
                {c.button} <ArrowUpRight className="h-4 w-4 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
              </ContentLink>
            </Magnetic>}
            {label && <ContentLink to={to} className="btn-ghost group">{label} <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" /></ContentLink>}
          </div>
          <div className="relative mt-8 flex flex-wrap justify-center gap-x-6 gap-y-2 text-sm text-slate-300">
            {c.points.map((t, i) => (
              <motion.span key={t} className="flex items-center gap-2" initial={reduce ? false : { opacity: 0, y: 12 }} animate={play || reduce ? { opacity: 1, y: 0 } : {}} transition={{ delay: 0.7 + i * 0.14, duration: 0.45 }}>
                <CheckCircle2 className="h-4 w-4 text-cyan" />{t}
              </motion.span>
            ))}
          </div>
        </div>
      </Reveal>
    </section>
  );
}

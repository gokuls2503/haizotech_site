import { useRef } from "react";
import { motion, useInView, useReducedMotion, useScroll, useSpring, useTransform } from "framer-motion";
import { Check } from "lucide-react";
import { Stagger, staggerItem } from "../../components/motion";
import { Icon } from "../../lib/icons";
import { useAutoCycle } from "../../lib/useAutoCycle";
import { cn } from "../../lib/utils";
import { TechChips } from "../components";
import ProductVisual from "./ProductVisual";

/** The accent, darkened enough for white text to stay readable on any colour set in the admin. */
const fill = (accent) => `linear-gradient(135deg, color-mix(in srgb, ${accent} 62%, #0b1550), #162278)`;

/** Title that springs in letter by letter; screen readers get it whole. */
export function LetterName({ name, step = 0.05, className = "text-5xl sm:text-7xl" }) {
  const reduce = useReducedMotion();
  return (
    <motion.h1 aria-label={name} className={cn("mt-6 font-bold", className)} initial={reduce ? false : "hidden"} animate="show" variants={{ show: { transition: { staggerChildren: step, delayChildren: 0.1 } } }}>
      {/* letters are grouped by word, so a long name still wraps between words */}
      {name.split(" ").map((word, w) => (
        <span key={w} aria-hidden>
          {w > 0 && " "}
          <span className="inline-block">
            {[...word].map((l, i) => (
              <motion.span key={i} className="inline-block" variants={{ hidden: { opacity: 0, y: 40, rotate: 12 }, show: { opacity: 1, y: 0, rotate: 0, transition: { type: "spring", stiffness: 260, damping: 16 } } }}>{l}</motion.span>
            ))}
          </span>
        </span>
      ))}
    </motion.h1>
  );
}

/** The big picture leans back and stands up as the page is scrolled. */
export function Stage({ p }) {
  const ref = useRef(null);
  const reduce = useReducedMotion();
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start end", "center center"] });
  const eased = useSpring(scrollYProgress, { stiffness: 120, damping: 24 });
  const rotateX = useTransform(eased, [0, 1], [22, 0]);
  const scale = useTransform(eased, [0, 1], [0.9, 1]);
  return (
    <div ref={ref} className="container-x">
      <motion.div className="relative mx-auto w-full max-w-5xl" style={reduce ? undefined : { rotateX, scale, transformPerspective: 1200 }}>
        <div aria-hidden className="glow-breathe absolute inset-x-8 -bottom-6 top-10 -z-10 rounded-full blur-3xl" style={{ background: p.accent }} />
        <ProductVisual product={p} className="aspect-[4/3] w-full rounded-3xl sm:aspect-[16/9]" />
        {p.highlight && (
          <motion.div className="pointer-events-none absolute -bottom-5 left-1/2 w-max max-w-[90%]" style={{ x: "-50%" }} initial={reduce ? false : { opacity: 0, scale: 0.6 }} whileInView={{ opacity: 1, scale: 1 }}
            viewport={{ once: true }} transition={{ type: "spring", stiffness: 220, damping: 16, delay: 0.5 }}>
            <div className="soft-bob flex items-center gap-2.5 rounded-full px-5 py-2.5 text-sm font-semibold text-on-accent shadow-xl" style={{ background: fill(p.accent) }}>
              <span aria-hidden className="relative h-2 w-2 shrink-0 rounded-full bg-[#fff]"><span className="live-ping absolute inset-0 rounded-full bg-[#fff]" /></span>
              {p.highlight}
            </div>
          </motion.div>
        )}
      </motion.div>
    </div>
  );
}

/** Features light up in turn, or whichever one is hovered. */
export function Features({ title, items = [], accent }) {
  const ref = useRef(null);
  const inView = useInView(ref, { amount: 0.4 });
  const { active, setActive, pauseProps } = useAutoCycle(items.length, { ms: 2800, enabled: inView });
  if (!items.length) return null;
  return (
    <section ref={ref} {...pauseProps} className="container-x mt-24">
      {title && <h2 className="text-center text-2xl font-bold sm:text-3xl">{title}</h2>}
      <Stagger gap={0.12} className={cn("mt-8 grid gap-4", items.length % 3 === 0 ? "md:grid-cols-3" : "sm:grid-cols-2 lg:grid-cols-4")}>
        {items.map((f, i) => {
          const on = i === active;
          return (
            <motion.div key={i} variants={staggerItem} onPointerEnter={() => setActive(i)} className={cn("relative min-w-0 rounded-2xl border border-line p-6", on ? "force-dark" : "bg-panel/60")}>
              {on && <motion.div layoutId="feature-glow" className="absolute -inset-px rounded-2xl shadow-xl" style={{ background: fill(accent) }} transition={{ type: "spring", stiffness: 260, damping: 30 }} />}
              <div className="relative">
                <div className="flex items-center justify-between">
                  <motion.span className={cn("grid h-10 w-10 place-items-center rounded-xl transition-colors duration-300", on ? "bg-white/20 text-white" : "bg-cyan/10 text-cyan")}
                    animate={on ? { rotate: [0, -12, 9, 0], scale: [1, 1.18, 1.06] } : { rotate: 0, scale: 1 }} transition={{ duration: 0.55 }}><Check aria-hidden className="h-5 w-5" /></motion.span>
                  <span aria-hidden className={cn("font-mono text-sm transition-colors", on ? "text-white/70" : "text-slate-500")}>{String(i + 1).padStart(2, "0")}</span>
                </div>
                <p className="mt-5 font-semibold text-white">{f}</p>
              </div>
            </motion.div>
          );
        })}
      </Stagger>
    </section>
  );
}

/** What it's built with, circling the icon or the first letter. `narrow` stacks it for a side column. */
export function BuiltWith({ title, p, narrow }) {
  const ref = useRef(null);
  const inView = useInView(ref);
  const tools = (p.tech || []).filter((t) => t.length <= 11).slice(0, 6);
  if (!p.tech?.length) return null;
  return (
    <div ref={ref} className={cn("card grid items-center gap-6 overflow-hidden p-4", !narrow && "mx-auto max-w-4xl sm:grid-cols-2 sm:gap-10")}>
      <div aria-hidden className={cn("force-dark relative grid h-72 place-items-center overflow-hidden rounded-2xl", !inView && "scene-paused")} style={{ background: fill(p.accent) }}>
        <div className="drift absolute -right-10 -top-16 h-40 w-40 rounded-full bg-white/15 blur-2xl" />
        <div className="relative h-60 w-60">
          <div className="absolute inset-6 rounded-full border border-dashed border-white/35" />
          <div className="soft-pulse absolute inset-16 rounded-full bg-white/40" />
          <div className="absolute inset-[78px] grid place-items-center rounded-3xl bg-[#fff] font-display text-4xl font-bold text-[#162278] shadow-xl">{p.icon ? <Icon name={p.icon} className="h-10 w-10 text-[#1e6fe0]" /> : p.name[0]}</div>
          <div className="orbit absolute inset-0">
            {tools.map((t, i) => {
              const a = (i / tools.length) * Math.PI * 2 - Math.PI / 2;
              return (
                <span key={t} className="absolute -translate-x-1/2 -translate-y-1/2" style={{ left: `${50 + 40 * Math.cos(a)}%`, top: `${50 + 40 * Math.sin(a)}%` }}>
                  <span className="orbit-item block whitespace-nowrap rounded-full bg-[#fff] px-3 py-1.5 text-xs font-semibold text-[#162278] shadow-lg">{t}</span>
                </span>
              );
            })}
          </div>
        </div>
      </div>
      <div className="min-w-0 px-2 pb-3 sm:p-0">
        {title && <h2 className="text-2xl font-bold">{title}</h2>}
        <TechChips animated items={p.tech} className="mt-4 gap-2 [&>span]:px-3 [&>span]:py-1.5 [&>span]:text-sm" />
      </div>
    </div>
  );
}

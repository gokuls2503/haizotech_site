import { motion, useReducedMotion } from "framer-motion";
import { CheckCircle2 } from "lucide-react";
import { Reveal, staggerItem } from "../components/motion";
import { useSection } from "../lib/content";
import { cn } from "../lib/utils";
import CTASection from "./CTASection";

/** `aside` is an optional illustration, shown beside the title on wide screens only. */
export function PageHeader({ eyebrow, title, highlight, aside, children }) {
  return (
    <section className="relative overflow-hidden pt-36 pb-16 sm:pt-44">
      <div className="grid-bg absolute inset-0 -z-10" />
      <div className="absolute left-1/2 top-0 -z-10 h-[420px] w-[820px] -translate-x-1/2 rounded-full bg-brand/20 blur-[120px]" />
      <div className="container-x relative">
        {aside && <div className="absolute -top-10 right-8 hidden w-[250px] xl:block">{aside}</div>}
        {eyebrow && <Reveal><span className="eyebrow">{eyebrow}</span></Reveal>}
        <Reveal delay={0.05}>
          <h1 className="mt-6 max-w-4xl text-4xl font-bold leading-[1.05] sm:text-6xl">
            {title} {highlight && <span className="text-gradient">{highlight}</span>}
          </h1>
        </Reveal>
        {children && (
          <Reveal delay={0.1}><div className="mt-6 max-w-2xl text-lg text-slate-400">{children}</div></Reveal>
        )}
      </div>
    </section>
  );
}

/** Words rise one after another, then the coloured part comes into focus. */
function MovingTitle({ c }) {
  const reduce = useReducedMotion();
  const words = c.title.split(" ").filter(Boolean);
  return (
    <motion.h2 aria-label={[c.title, c.highlight].filter(Boolean).join(" ")} className="mt-5 text-3xl font-bold leading-tight sm:text-5xl"
      initial={reduce ? false : "hidden"} whileInView="show" viewport={{ once: true, margin: "-60px" }} variants={{ show: { transition: { staggerChildren: 0.09 } } }}>
      {words.map((w, i) => (
        <span key={i} aria-hidden>
          <motion.span className="inline-block" variants={{ hidden: { opacity: 0, y: 34, rotate: 5 }, show: { opacity: 1, y: 0, rotate: 0, transition: { type: "spring", stiffness: 210, damping: 19 } } }}>{w}</motion.span>{" "}
        </span>
      ))}
      {c.highlight && <motion.span aria-hidden className="text-gradient" variants={{ hidden: { opacity: 0, filter: "blur(14px)" }, show: { opacity: 1, filter: "blur(0px)", transition: { duration: 0.8 } } }}>{c.highlight}</motion.span>}
    </motion.h2>
  );
}

/** Pass `moving` with a section's content to have its title come in word by word. */
export function SectionHeading({ eyebrow, title, moving, children, center, className }) {
  return (
    <div className={cn("max-w-3xl", center && "mx-auto text-center", className)}>
      {eyebrow && <Reveal><span className="eyebrow">{eyebrow}</span></Reveal>}
      {moving?.title && <MovingTitle c={moving} />}
      {title && <Reveal delay={0.05}><h2 className="mt-5 text-3xl font-bold leading-tight sm:text-5xl">{title}</h2></Reveal>}
      {children && <Reveal delay={0.1}><p className="mt-5 text-lg text-slate-400">{children}</p></Reveal>}
    </div>
  );
}

/** One after another as the list scrolls into view; `false` leaves the list still. */
const inTurn = (on, gap) => (on ? { initial: "hidden", whileInView: "show", viewport: { once: true, margin: "-40px" }, variants: { show: { transition: { staggerChildren: gap, delayChildren: 0.15 } } } } : {});
const pop = { hidden: { opacity: 0, scale: 0.6 }, show: { opacity: 1, scale: 1, transition: { type: "spring", stiffness: 320, damping: 18 } } };

export function TechChips({ items = [], className, animated = false }) {
  return (
    <motion.div className={cn("flex flex-wrap gap-1.5", className)} {...inTurn(animated, 0.05)}>
      {items.map((t) => (
        <motion.span key={t} variants={pop} className="rounded-md border border-line bg-white/[0.03] px-2 py-1 text-xs text-slate-400">{t}</motion.span>
      ))}
    </motion.div>
  );
}

export function CheckList({ items = [], className, animated = false }) {
  return (
    <motion.ul className={cn("space-y-2.5", className)} {...inTurn(animated, 0.14)}>
      {items.map((b) => (
        <motion.li key={b} variants={staggerItem} className="flex gap-2.5 text-sm text-slate-300">
          <motion.span variants={pop} className="mt-0.5 shrink-0"><CheckCircle2 className="h-4 w-4 text-cyan" /></motion.span> {b}
        </motion.li>
      ))}
    </motion.ul>
  );
}

export function Skeleton({ className }) {
  return <div className={cn("animate-pulse rounded-2xl bg-white/[0.04]", className)} />;
}

export { CTASection };

/** The bottom banner with this page's own text, if it has any. */
export function PageCTA({ page }) {
  const c = useSection(page, "cta");
  return <CTASection title={c.title}>{c.body}</CTASection>;
}

/** The page header with the text set in the admin. */
export function EditableHeader({ page, aside, children }) {
  const c = useSection(page, "header");
  return (
    <PageHeader eyebrow={c.eyebrow} title={c.title} highlight={c.highlight} aside={aside}>
      {(c.body || children) && <>{c.body}{children}</>}
    </PageHeader>
  );
}

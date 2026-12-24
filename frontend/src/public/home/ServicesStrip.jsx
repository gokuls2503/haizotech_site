import { useRef, useState } from "react";
import { Link } from "react-router-dom";
import { AnimatePresence, motion, useInView } from "framer-motion";
import { ArrowRight, Plus } from "lucide-react";
import { Reveal, Stagger, staggerItem } from "../../components/motion";
import { Icon } from "../../lib/icons";
import { ContentLink, useSection } from "../../lib/content";
import { useAutoCycle } from "../../lib/useAutoCycle";
import { useServices } from "../../lib/usePublic";
import { useWide } from "../../lib/useWide";
import { cn } from "../../lib/utils";
import { SectionHeading, Skeleton } from "../components";
import { FILLS } from "../services/scenes";

const EASE = [0.22, 1, 0.36, 1];
const MS = 4500;

/** Services with their own page link there; the rest go to the contact form. */
function ServiceLink({ s }) {
  return (
    <Link to={s.is_core ? `/services/${s.slug}` : "/contact"}
      className="group/link inline-flex min-h-11 items-center gap-2 rounded-xl bg-white/15 px-4 text-sm font-semibold text-white ring-1 ring-white/25 transition hover:bg-white/25">
      {s.is_core ? "Explore" : "Talk to us"}
      <ArrowRight className="h-4 w-4 transition-transform group-hover/link:translate-x-1" />
    </Link>
  );
}

/** Service icon with a few of its tools circling it. Decorative. */
function Orbit({ s }) {
  const tools = [...(s.tech || [])].filter((t) => t.length <= 11).slice(0, 4);
  return (
    <div aria-hidden className="relative h-56 w-56 shrink-0">
      <div className="absolute inset-4 rounded-full border border-dashed border-white/30" />
      <div className="absolute inset-14 rounded-full bg-white/10" />
      <motion.div className="absolute inset-0 grid place-items-center text-white" initial={{ scale: 0.4, rotate: -25 }} animate={{ scale: 1, rotate: 0 }}
        transition={{ type: "spring", stiffness: 170, damping: 13, delay: 0.2 }}>
        <Icon name={s.icon} className="h-14 w-14" />
      </motion.div>
      <div className="orbit absolute inset-0">
        {tools.map((t, i) => {
          const a = (i / tools.length) * Math.PI * 2 - Math.PI / 4;
          return (
            <span key={t} className="absolute -translate-x-1/2 -translate-y-1/2" style={{ left: `${50 + 43 * Math.cos(a)}%`, top: `${50 + 43 * Math.sin(a)}%` }}>
              <span className="orbit-item block whitespace-nowrap rounded-full bg-white px-2.5 py-1 text-xs font-semibold text-[#162278] shadow-lg">{t}</span>
            </span>
          );
        })}
      </div>
    </div>
  );
}

/** Desktop: a row of slim panels; the active one slides open. */
function Panels({ services, cycle }) {
  const { active, setActive, pick, pauseProps, running } = cycle;
  return (
    <Stagger className="flex h-[320px] gap-2">
      {services.map((s, i) => {
        const on = i === active;
        return (
          <motion.div key={s.id} variants={staggerItem} {...pauseProps}
            onPointerEnter={() => { pauseProps.onPointerEnter(); setActive(i); }}
            className="group relative min-w-0 basis-0 overflow-hidden rounded-2xl border border-line bg-panel transition-[flex-grow] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)]"
            style={{ flexGrow: on ? 6.5 : 1 }}>
            <div className={cn("absolute inset-0 transition-opacity duration-500", on ? "opacity-100" : "opacity-0")} style={{ background: FILLS[i % FILLS.length] }} />
            {/* stays mounted when open, so keyboard focus is never lost */}
            <button type="button" aria-expanded={on} aria-label={s.title} onClick={() => pick(i)} className="absolute inset-0 rounded-2xl focus-visible:-outline-offset-4" />

            <div aria-hidden className={cn("pointer-events-none absolute inset-0 flex flex-col items-center justify-between py-5 transition-opacity", on ? "opacity-0 duration-150" : "opacity-100 delay-200 duration-300")}>
              <Icon name={s.icon} className="h-6 w-6 text-cyan transition-transform duration-300 group-hover:-translate-y-1" />
              <span className="rotate-180 whitespace-nowrap text-sm font-semibold text-slate-300 [writing-mode:vertical-rl]">{s.title}</span>
            </div>

            <AnimatePresence>
              {on && (
                <motion.div className="force-dark pointer-events-none absolute inset-0 flex items-center justify-between gap-6 p-8"
                  initial={{ opacity: 0 }} animate={{ opacity: 1, transition: { delay: 0.22, duration: 0.3 } }} exit={{ opacity: 0, transition: { duration: 0.1 } }}>
                  <motion.div className="min-w-0" initial={{ y: 18 }} animate={{ y: 0 }} transition={{ delay: 0.22, duration: 0.45, ease: EASE }}>
                    <Icon name={s.icon} className="h-8 w-8 text-white xl:hidden" />
                    <h3 className="mt-4 text-2xl font-bold leading-tight xl:mt-0">{s.title}</h3>
                    <p className="mt-3 text-[15px] text-slate-200">{s.summary}</p>
                    <div className="pointer-events-auto mt-6 w-fit"><ServiceLink s={s} /></div>
                  </motion.div>
                  <div className="hidden xl:block"><Orbit s={s} /></div>
                </motion.div>
              )}
            </AnimatePresence>
            {on && running && (
              <motion.div className="absolute bottom-0 left-0 h-1 w-full origin-left bg-white/60" initial={{ scaleX: 0 }} animate={{ scaleX: 1 }} transition={{ duration: MS / 1000, ease: "linear" }} />
            )}
          </motion.div>
        );
      })}
    </Stagger>
  );
}

/** Phones and tablets: tap a row to open it. */
function Accordion({ services }) {
  const [open, setOpen] = useState(0);
  return (
    <Stagger className="space-y-2">
      {services.map((s, i) => {
        const on = i === open;
        return (
          <motion.div key={s.id} variants={staggerItem} className={cn("relative overflow-hidden rounded-xl border border-line bg-panel", on && "force-dark")}>
            <div className={cn("absolute inset-0 transition-opacity duration-300", on ? "opacity-100" : "opacity-0")} style={{ background: FILLS[i % FILLS.length] }} />
            <button type="button" aria-expanded={on} onClick={() => setOpen(on ? -1 : i)} className="relative flex min-h-13 w-full items-center gap-3 px-4 py-3 text-left">
              <motion.span animate={{ rotate: on ? [0, -14, 10, 0] : 0, scale: on ? 1.15 : 1 }} transition={{ duration: 0.45 }}>
                <Icon name={s.icon} className={cn("h-5 w-5", on ? "text-white" : "text-cyan")} />
              </motion.span>
              <span className="min-w-0 flex-1 font-semibold text-white">{s.title}</span>
              <Plus className={cn("h-4 w-4 shrink-0 text-slate-400 transition-transform duration-300", on && "rotate-45 text-white")} />
            </button>
            <AnimatePresence initial={false}>
              {on && (
                <motion.div className="relative overflow-hidden" initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.35, ease: EASE }}>
                  <div className="px-4 pb-4">
                    <p className="text-sm text-slate-200">{s.summary}</p>
                    <div className="mt-3"><ServiceLink s={s} /></div>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </motion.div>
        );
      })}
    </Stagger>
  );
}

export default function ServicesStrip() {
  const c = useSection("home", "services");
  const { data: services = [], isLoading } = useServices();
  const wide = useWide();
  const ref = useRef(null);
  const inView = useInView(ref, { amount: 0.4 });
  const cycle = useAutoCycle(services.length, { ms: MS, enabled: wide && inView });
  if (!isLoading && services.length === 0) return null;
  return (
    <section className="container-x mt-24 sm:mt-28">
      <div className="flex flex-wrap items-end justify-between gap-6">
        <SectionHeading eyebrow={c.eyebrow} moving={c}>{c.body}</SectionHeading>
        {c.button && <Reveal><ContentLink to={c.button_to} className="btn-ghost">{c.button} <ArrowRight className="h-4 w-4" /></ContentLink></Reveal>}
      </div>
      <div ref={ref} className="mt-10">
        {isLoading ? <Skeleton className="h-[320px]" /> : wide ? <Panels services={services} cycle={cycle} /> : <Accordion services={services} />}
      </div>
    </section>
  );
}

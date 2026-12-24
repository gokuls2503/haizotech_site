import { useRef } from "react";
import { Link } from "react-router-dom";
import { motion, useInView } from "framer-motion";
import { ArrowRight } from "lucide-react";
import { Title, useSection } from "../lib/content";
import { Icon } from "../lib/icons";
import { useAutoCycle } from "../lib/useAutoCycle";
import { useWide } from "../lib/useWide";
import { cn } from "../lib/utils";
import { CheckList, SectionHeading } from "./components";
import { ScenePanel } from "./services/scenes";

const EASE = [0.22, 1, 0.36, 1];
const MS = 7000;

function Panel({ S, i, on }) {
  return (
    <motion.div initial={on ? { opacity: 0, x: 24 } : false} animate={{ opacity: 1, x: 0 }} transition={{ duration: 0.45, ease: EASE }}
      className="card group relative grid h-full content-start gap-6 overflow-hidden p-5 sm:p-8 xl:grid-cols-[minmax(0,1fr)_300px] xl:content-center xl:gap-8">
      <div className="absolute -right-20 -top-20 h-72 w-72 rounded-full bg-brand/20 blur-[90px]" />
      <div className="h-44 min-w-0 sm:h-56 xl:order-last xl:h-72">{on && <ScenePanel icon={S.icon} i={i} className="h-full" />}</div>
      <div className="relative min-w-0">
        <h3 className="text-2xl font-bold sm:text-3xl">{S.name}</h3>
        <p className="mt-3 max-w-2xl text-slate-400 sm:text-lg">{S.body}</p>
        <div className="mt-5 flex flex-wrap gap-2">
          {S.combines.map((c) => <span key={c} className="rounded-full bg-cyan/10 px-3 py-1 text-xs font-medium text-cyan ring-1 ring-cyan/30">{c}</span>)}
        </div>
        <CheckList items={S.points} animated={on} className="mt-6" />
        {S.button && <Link to={`/contact?service=${S.service}`} className="btn-primary mt-8">{S.button} <ArrowRight className="h-4 w-4" /></Link>}
      </div>
    </motion.div>
  );
}

/** Our services grouped by the problem being solved. Shown on the services page; plays through the tabs on wide screens. */
export default function SolutionsSection() {
  const c = useSection("services", "solutions");
  const wide = useWide();
  const ref = useRef(null);
  const inView = useInView(ref, { amount: 0.4 });
  const { active: current, pick, pauseProps, running } = useAutoCycle(c.items.length, { ms: MS, enabled: wide && inView });
  const active = c.items[current] ? current : 0;
  if (!c.items.length) return null;
  return (
    <section id="solutions" className="container-x mt-24 scroll-mt-24 sm:mt-32">
      <SectionHeading eyebrow={c.eyebrow} title={<Title c={c} />}>{c.body}</SectionHeading>
      <div ref={ref} {...pauseProps} className="mt-12 grid gap-6 lg:grid-cols-[320px_minmax(0,1fr)]">
        <div className="scroll-x flex min-w-0 gap-2 pb-2 lg:flex-col lg:overflow-visible">
          {c.items.map((s, i) => {
            const on = i === active;
            return (
              <button key={i} type="button" aria-pressed={on} onClick={() => pick(i)}
                className={cn("relative flex min-w-[220px] items-center gap-4 overflow-hidden rounded-xl border p-4 text-left transition lg:min-w-0",
                  on ? "border-brand/50" : "border-line hover:border-line-strong lg:hover:translate-x-1")}>
                {on && <motion.span layoutId="solution-tab" className="absolute inset-0 bg-brand/10" transition={{ type: "spring", stiffness: 260, damping: 30 }} />}
                <motion.span className="relative shrink-0" animate={on ? { rotate: [0, -12, 9, 0], scale: [1, 1.2, 1.1] } : { rotate: 0, scale: 1 }} transition={{ duration: 0.55 }}>
                  <Icon name={s.icon} className={cn("h-6 w-6", on ? "text-cyan" : "text-slate-500")} />
                </motion.span>
                <span className="relative min-w-0">
                  <span className={cn("block font-semibold", on ? "text-white" : "text-slate-300")}>{s.name}</span>
                  <span className="block text-xs text-slate-500">{s.short}</span>
                </span>
                {on && running && <motion.span className="absolute bottom-0 left-0 h-0.5 w-full origin-left bg-cyan" initial={{ scaleX: 0 }} animate={{ scaleX: 1 }} transition={{ duration: MS / 1000, ease: "linear" }} />}
              </button>
            );
          })}
        </div>
        {/* all panels share one cell, so the block keeps its height and the page below never jumps */}
        <div className="grid min-w-0">
          {c.items.map((S, i) => (
            <div key={i} className={cn("col-start-1 row-start-1 min-w-0", i !== active && "invisible")} aria-hidden={i !== active}>
              <Panel key={i === active ? "on" : "off"} S={S} i={i} on={i === active} />
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

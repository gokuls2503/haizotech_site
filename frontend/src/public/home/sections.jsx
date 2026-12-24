import { useRef } from "react";
import { Link } from "react-router-dom";
import { AnimatePresence, motion, useInView, useReducedMotion } from "framer-motion";
import { ArrowUpRight, Quote } from "lucide-react";
import { Counter, Marquee, Stagger, Tilt } from "../../components/motion";
import { Icon } from "../../lib/icons";
import { useSection } from "../../lib/content";
import { useAutoCycle } from "../../lib/useAutoCycle";
import { useIndustries, useProducts, useSettings, useTestimonials } from "../../lib/usePublic";
import { cn } from "../../lib/utils";
import { SectionHeading, TechChips } from "../components";
import ProductVisual from "../products/ProductVisual";
import IndustryScene from "./IndustryScene";
import StatDial from "./StatDial";

const EASE = [0.22, 1, 0.36, 1];
const rise = { hidden: { opacity: 0, y: 24 }, show: { opacity: 1, y: 0, transition: { duration: 0.5, ease: EASE } } };
const slide = { hidden: { opacity: 0, x: -32 }, show: { opacity: 1, x: 0, transition: { type: "spring", stiffness: 180, damping: 20 } } };

/* ---------------------------------------------------------------- ribbon */
export function TagRibbon() {
  const { tags } = useSection("home", "ribbon");
  if (!tags.length) return null;
  return (
    <div className="border-y border-line bg-ink-2/50 py-5">
      <Marquee>
        {tags.map((t, i) => (
          <span key={t} className="flex items-center gap-4 whitespace-nowrap font-display text-lg text-slate-500 transition-colors duration-300 hover:text-white">
            {t} <span aria-hidden className="star-turn inline-block text-cyan" style={{ animationDelay: `${(i % 5) * -0.9}s` }}>✦</span>
          </span>
        ))}
      </Marquee>
    </div>
  );
}

/* ----------------------------------------------------------------- stats */
export function StatsBand() {
  const { data: s } = useSettings();
  return s?.stats?.length ? <Stats stats={s.stats} /> : null;
}

/* Mounted only once there is content: useInView never starts if its element is missing on the first render. */
function Stats({ stats }) {
  const ref = useRef(null);
  const inView = useInView(ref);
  return (
    <section ref={ref} className={cn("container-x mt-24", !inView && "scene-paused")}>
      <Stagger gap={0.14} className="relative grid grid-cols-2 gap-px overflow-hidden rounded-2xl border border-line bg-line lg:grid-cols-4">
        {stats.map((st, i) => (
          <motion.div key={st.label} variants={rise} className="group min-w-0 bg-ink-2 p-5 sm:p-8">
            <div className="w-fit transition-transform duration-300 group-hover:-translate-y-1 group-hover:scale-110"><StatDial value={st.value} delay={i * 0.14} /></div>
            <Counter value={st.value} className="mt-5 block font-display text-4xl font-bold tabular-nums text-white sm:text-5xl" />
            <div className="mt-2 text-sm text-slate-400">{st.label}</div>
          </motion.div>
        ))}
        <span aria-hidden className="stat-light absolute inset-x-0 top-0 h-px" />
      </Stagger>
    </section>
  );
}

/* ------------------------------------------------------------ industries */
const MS = 4500;

export function IndustriesExplorer() {
  const { data } = useIndustries();
  return data?.length ? <Industries industries={data} /> : null;
}

function Industries({ industries }) {
  const c = useSection("home", "industries");
  const reduce = useReducedMotion();
  const ref = useRef(null);
  const inView = useInView(ref, { amount: 0.25 });
  const { active, setActive, pick, running, pauseProps } = useAutoCycle(industries.length, { ms: MS, enabled: inView });
  const cur = industries[active] || industries[0];
  return (
    <section className="container-x mt-32">
      <SectionHeading eyebrow={c.eyebrow} moving={c}>{c.body}</SectionHeading>
      <div ref={ref} {...pauseProps} className="mt-14 grid gap-6 lg:grid-cols-[minmax(0,1fr)_1.4fr]">
        <Stagger gap={0.09} className="flex min-w-0 flex-col gap-2">
          {industries.map((ind, i) => {
            const on = i === active;
            return (
              <motion.button
                key={ind.id}
                type="button"
                aria-pressed={on}
                variants={slide}
                onClick={() => pick(i)}
                onPointerEnter={(e) => e.pointerType === "mouse" && setActive(i)}
                className={cn("group relative flex items-center gap-4 overflow-hidden rounded-xl border px-5 py-4 text-left transition-colors", on ? "border-brand/50" : "border-line hover:border-line-strong hover:bg-white/[0.02]")}
              >
                {on && <motion.span layoutId="industry-glow" className="absolute inset-0 bg-gradient-to-r from-brand/25 to-brand/5" transition={{ type: "spring", stiffness: 320, damping: 32 }} />}
                <motion.span className="relative shrink-0" animate={on && !reduce ? { rotate: [0, -14, 10, 0], scale: [1, 1.35, 1.15] } : { rotate: 0, scale: 1 }} transition={{ duration: 0.55 }}>
                  <Icon name={ind.icon} className={cn("h-5 w-5 transition-colors", on ? "text-cyan" : "text-slate-500")} />
                </motion.span>
                <span className={cn("relative min-w-0 flex-1 font-medium transition duration-300", on ? "translate-x-1 text-white" : "text-slate-300")}>{ind.name}</span>
                <span className="relative text-xs text-slate-500">{ind.tag}</span>
                {on && running && (
                  <motion.span key={`bar-${active}`} className="absolute inset-x-0 bottom-0 h-0.5 origin-left bg-cyan" initial={{ scaleX: 0 }} animate={{ scaleX: 1 }} transition={{ duration: MS / 1000, ease: "linear" }} />
                )}
              </motion.button>
            );
          })}
        </Stagger>
        <motion.div className={cn("force-dark relative isolate min-h-[400px] overflow-hidden rounded-2xl bg-ink", !inView && "scene-paused")}
          initial={reduce ? false : { opacity: 0, scale: 0.92, y: 40 }} whileInView={{ opacity: 1, scale: 1, y: 0 }} viewport={{ once: true, margin: "-60px" }} transition={{ type: "spring", stiffness: 80, damping: 17 }}>
          {/* every photo stays mounted, so switching never shows an empty block while one loads */}
          {industries.map((ind, i) => ind.image && (
            <div key={ind.id} className={cn("absolute inset-0 transition duration-1000 ease-out", i === active ? "scale-100 opacity-100" : "scale-[1.15] opacity-0")}>
              <img src={ind.image} alt="" loading="lazy" decoding="async" className="photo-drift h-full w-full object-cover" />
            </div>
          ))}
          <div className="absolute inset-x-0 bottom-0 h-3/4 bg-gradient-to-t from-ink via-ink/70 to-transparent" />
          <AnimatePresence initial={false}>
            <motion.div key={`scene-${cur.id}`} className="absolute right-4 top-4 w-40 sm:right-6 sm:top-6 sm:w-52"
              initial={reduce ? false : { opacity: 0, x: 40, rotate: 6 }} animate={{ opacity: 1, x: 0, rotate: 0 }} exit={{ opacity: 0, y: -24, transition: { duration: 0.25 } }} transition={{ type: "spring", stiffness: 170, damping: 18, delay: 0.15 }}>
              <div className="soft-bob rounded-2xl border border-white/15 bg-[#0b1550]/80 p-3 shadow-2xl backdrop-blur-md sm:p-4"><IndustryScene icon={cur.icon} /></div>
            </motion.div>
          </AnimatePresence>
          <AnimatePresence initial={false}>
            <motion.div key={cur.id} className="absolute inset-x-0 bottom-0 p-6 sm:p-8" initial={reduce ? false : "hidden"} animate="show" exit={{ opacity: 0, transition: { duration: 0.2 } }} variants={{ show: { transition: { staggerChildren: 0.09, delayChildren: 0.12 } } }}>
              {cur.tag && <motion.span variants={rise} className="inline-block rounded-full bg-ink/70 px-3 py-1 text-xs font-medium text-cyan ring-1 ring-cyan/40">{cur.tag}</motion.span>}
              <motion.h3 variants={rise} className="mt-4 text-3xl font-bold">{cur.name}</motion.h3>
              <motion.p variants={rise} className="mt-2 max-w-md text-slate-200">{cur.description}</motion.p>
            </motion.div>
          </AnimatePresence>
        </motion.div>
      </div>
    </section>
  );
}

/* -------------------------------------------------------------- products */
export function ProductShowcase() {
  const c = useSection("home", "products");
  const reduce = useReducedMotion();
  const { data: products = [] } = useProducts();
  if (!products.length) return null;
  return (
    <section className="container-x mt-32">
      <SectionHeading eyebrow={c.eyebrow} moving={c}>{c.body}</SectionHeading>
      <div className="mt-14 grid gap-6 lg:grid-cols-2">
        {products.map((p, i) => (
          <motion.div key={p.id} className="min-w-0" initial={reduce ? false : "hidden"} whileInView="show" viewport={{ once: true, margin: "-80px" }}
            variants={{ hidden: { opacity: 0, y: 80, scale: 0.92, rotate: i % 2 ? 3 : -3 }, show: { opacity: 1, y: 0, scale: 1, rotate: 0, transition: { type: "spring", stiffness: 75, damping: 16, delay: (i % 2) * 0.15, delayChildren: 0.25 + (i % 2) * 0.15, staggerChildren: 0.1 } } }}>
            <Tilt max={4}>
              <Link to={`/products/${p.slug}`} className="group block">
                <div className="relative overflow-hidden rounded-3xl border border-line bg-panel p-8" style={{ boxShadow: `0 30px 80px -40px ${p.accent}` }}>
                  <div className="absolute -right-24 -top-24 h-64 w-64 rounded-full blur-[80px] glow-breathe" style={{ background: p.accent }} />
                  <div className="relative flex items-center justify-between">
                    {p.status_label ? <span className="inline-flex items-center gap-2 rounded-full border border-line px-3 py-1 text-xs text-slate-400"><span aria-hidden className="relative h-1.5 w-1.5 rounded-full" style={{ background: p.accent }}><span className="live-ping absolute inset-0 rounded-full" style={{ background: p.accent }} /></span>{p.status_label}</span> : <span />}
                    <ArrowUpRight className="h-5 w-5 text-slate-500 transition group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-white" />
                  </div>
                  <motion.h3 variants={rise} className="relative mt-8 text-4xl font-bold">{p.name}</motion.h3>
                  <motion.p variants={rise} className="relative mt-2 text-lg" style={{ color: p.accent }}>{p.tagline}</motion.p>
                  <motion.p variants={rise} className="relative mt-4 text-slate-400">{p.summary}</motion.p>
                  <div className="mt-8 transition-transform duration-500 group-hover:scale-[1.025]"><ProductVisual product={p} interactive={false} className="aspect-[16/9] w-full rounded-xl" /></div>
                  <TechChips animated items={p.tech} className="relative mt-6" />
                </div>
              </Link>
            </Tilt>
          </motion.div>
        ))}
      </div>
    </section>
  );
}

/* ---------------------------------------------------------- testimonials */
export function Testimonials() {
  const c = useSection("home", "testimonials");
  const { data = [] } = useTestimonials();
  if (!data.length) return null;
  // enough cards to fill a wide screen even with one or two quotes
  const row = Array.from({ length: Math.ceil(6 / data.length) }, () => data).flat();
  return (
    <section className="mt-32">
      <div className="container-x"><SectionHeading center eyebrow={c.eyebrow} moving={c}>{c.body}</SectionHeading></div>
      <Marquee className="mt-12 py-3">
        {row.map((t, i) => (
          <figure key={i} aria-hidden={i >= data.length || undefined} className="card w-[290px] shrink-0 p-6 transition duration-300 hover:-translate-y-1.5 hover:border-line-strong sm:w-[380px]">
            <Quote className="icon-hop h-6 w-6 text-cyan" style={{ animationDelay: `${(i % 4) * -0.9}s` }} />
            <blockquote className="mt-4 text-slate-300">{t.quote}</blockquote>
            <figcaption className="mt-5 text-sm"><span className="font-semibold text-white">{t.name}</span><span className="text-slate-500"> · {t.role}{t.company && `, ${t.company}`}</span></figcaption>
          </figure>
        ))}
      </Marquee>
    </section>
  );
}

import { useRef } from "react";
import { motion, useInView, useReducedMotion } from "framer-motion";
import { Mail, Phone } from "lucide-react";
import { Counter, Reveal, Stagger, Tilt, staggerItem } from "../../components/motion";
import { Sections, Title, useSection } from "../../lib/content";
import { Icon } from "../../lib/icons";
import { useAutoCycle } from "../../lib/useAutoCycle";
import { useSettings } from "../../lib/usePublic";
import { cn } from "../../lib/utils";
import { FitScene, IdeaScene, PinScene, StackScene, TargetScene, VisionScene } from "../about/scenes";
import { EditableHeader, PageCTA, SectionHeading } from "../components";
import { Testimonials } from "../home/sections";

const REFUSAL_SCENES = { fit: FitScene, stack: StackScene };
const PURPOSE_SCENES = {
  target: { Scene: TargetScene, fill: "linear-gradient(135deg,#1f74e6,#173f9f)" },
  vision: { Scene: VisionScene, fill: "linear-gradient(135deg,#5b54ea,#25237d)" },
};

/** Things we won't do: each title gets struck out as it comes into view. */
function Refusal({ title: t, body: b, scene, i }) {
  const Scene = REFUSAL_SCENES[scene] || FitScene;
  const reduce = useReducedMotion();
  return (
    <motion.div className="card flex items-center gap-5 p-5 sm:p-6" initial={reduce ? false : { opacity: 0, x: 40 }} whileInView={{ opacity: 1, x: 0 }}
      viewport={{ once: true, margin: "-60px" }} transition={{ delay: i * 0.15, duration: 0.6, ease: [0.22, 1, 0.36, 1] }}>
      <Scene />
      <div className="min-w-0">
        <h3 className="font-semibold">
          <motion.span className="bg-[linear-gradient(var(--color-rose),var(--color-rose))] bg-[position:0_55%] bg-no-repeat" initial={reduce ? false : { backgroundSize: "0% 2px" }}
            whileInView={{ backgroundSize: "100% 2px" }} viewport={{ once: true, margin: "-60px" }} transition={{ delay: 0.7 + i * 0.3, duration: 0.6, ease: "easeInOut" }}>{t}</motion.span>
        </h3>
        <p className="mt-1.5 text-sm text-slate-400">{b}</p>
      </div>
    </motion.div>
  );
}

/** Values light up in turn, or whichever one is hovered. */
function Values() {
  const { items } = useSection("about", "values");
  const ref = useRef(null);
  const inView = useInView(ref, { amount: 0.4 });
  const { active, setActive, pauseProps } = useAutoCycle(items.length, { ms: 2800, enabled: inView && items.length > 1 });
  return (
    <div ref={ref} {...pauseProps}>
      <Stagger className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {items.map((v, i) => {
          const on = i === active;
          return (
            <motion.div key={i} variants={staggerItem} onPointerEnter={() => setActive(i)}
              className={cn("relative rounded-2xl border border-line bg-panel/60 p-6", on && "force-dark")}>
              {on && <motion.div layoutId="value-glow" className="absolute -inset-px rounded-2xl bg-[linear-gradient(135deg,#1e6fe0,#162278)] shadow-xl shadow-brand/25" transition={{ type: "spring", stiffness: 260, damping: 30 }} />}
              <div className="relative">
                <motion.div className={cn("grid h-12 w-12 place-items-center rounded-xl transition-colors duration-300", on ? "bg-white/20 text-white" : "bg-cyan/10 text-cyan")}
                  animate={on ? { rotate: [0, -12, 9, 0], scale: [1, 1.16, 1.08] } : { rotate: 0, scale: 1 }} transition={{ duration: 0.55 }}>
                  <Icon name={v.icon} className="h-6 w-6" />
                </motion.div>
                <h3 className="mt-5 font-semibold">{v.title}</h3>
                <p className={cn("mt-2 text-sm transition-colors duration-300", on ? "text-slate-200" : "text-slate-400")}>{v.body}</p>
              </div>
            </motion.div>
          );
        })}
      </Stagger>
    </div>
  );
}

function Story() {
  const c = useSection("about", "story");
  return (
      <section className={cn("container-x grid gap-10", c.refusals.length > 0 && "lg:grid-cols-2")}>
        <Reveal className="card p-8 sm:p-10">
          <h2 className="text-2xl font-bold">{c.title}</h2>
          {c.body.split(/\n\s*\n/).filter((p) => p.trim()).map((p, i) => <p key={i} className="mt-4 text-slate-400">{p}</p>)}
        </Reveal>
        <div className="grid gap-4 [&>*]:min-w-0">
          {c.refusals.map((r, i) => <Refusal key={i} {...r} i={i} />)}
        </div>
      </section>
  );
}

function Purpose() {
  const c = useSection("about", "purpose");
  if (!c.items.length) return null;
  return (
      <section className="container-x mt-24 grid gap-6 md:grid-cols-2">
        {c.items.map(({ title: t, body: b, scene }, i) => {
          const { Scene, fill } = PURPOSE_SCENES[scene] || PURPOSE_SCENES.target;
          return (
          <Reveal key={i} delay={i * 0.12}>
            <Tilt max={4} className="h-full">
              <div className="force-dark flex h-full flex-col gap-4 overflow-hidden rounded-3xl p-7 sm:p-8" style={{ background: fill }}>
                <div className="h-36 w-44"><Scene /></div>
                <div>
                  <h3 className="text-base font-semibold text-slate-200">{t}</h3>
                  <p className="mt-2 text-xl font-semibold text-white sm:text-2xl">{b}</p>
                </div>
              </div>
            </Tilt>
          </Reveal>
          );
        })}
      </section>
  );
}

function Numbers() {
  const { data: s } = useSettings();
  if (!s?.stats?.length) return null;
  return (
        <section className="container-x mt-24 grid grid-cols-2 gap-6 lg:grid-cols-4">
          {s.stats.map((st, i) => (
            <Reveal key={st.label} delay={i * 0.1} className="relative pl-5">
              <motion.span aria-hidden className="absolute inset-y-0 left-0 w-1 origin-top rounded-full bg-gradient-to-b from-cyan to-violet" initial={{ scaleY: 0 }} whileInView={{ scaleY: 1 }}
                viewport={{ once: true }} transition={{ delay: 0.2 + i * 0.12, duration: 0.8, ease: [0.22, 1, 0.36, 1] }} />
              <Counter value={st.value} className="font-display text-5xl font-bold text-white" />
              <div className="mt-2 text-sm text-slate-400">{st.label}</div>
            </Reveal>
          ))}
        </section>
  );
}

function Team() {
  const c = useSection("about", "team");
  const { data: s } = useSettings();
  return (
      <section className={cn("container-x mt-28 grid gap-10", c.show_location && "lg:grid-cols-2")}>
        <div>
          <SectionHeading eyebrow={c.eyebrow} title={<Title c={c} />}>{c.body}</SectionHeading>
          <div className="mt-10 grid gap-4 sm:grid-cols-2">
            {c.people.map((m, i) => (
              <Reveal key={i} delay={i * 0.12}>
                <div className="card group flex items-center gap-4 p-5 transition-transform duration-300 hover:-translate-y-1">
                  <div className="relative grid h-16 w-16 shrink-0 place-items-center">
                    <span aria-hidden className="absolute inset-0 animate-[spin_7s_linear_infinite] rounded-full group-hover:[animation-duration:2s]" style={{ background: `conic-gradient(${m.color}, transparent 35%, ${m.color} 50%, transparent 85%, ${m.color})` }} />
                    <span className="relative grid h-14 w-14 place-items-center overflow-hidden rounded-full border-2 border-panel font-display text-lg font-bold text-on-accent" style={{ background: `linear-gradient(135deg, ${m.color}, #162278)` }}>
                      {m.photo ? <img src={m.photo} alt="" className="h-full w-full object-cover" /> : m.name.split(" ").map((p) => p[0]).join("").slice(0, 3)}
                    </span>
                  </div>
                  <div className="min-w-0"><div className="font-semibold text-white">{m.name}</div><div className="text-sm text-slate-400">{m.role}</div></div>
                </div>
              </Reveal>
            ))}
          </div>
        </div>
        {c.show_location && <Reveal className="card relative overflow-hidden p-8">
          <div className="grid-bg absolute inset-0 opacity-60" />
          <div className="relative -mt-2 mb-4 sm:absolute sm:bottom-6 sm:right-6 sm:m-0"><PinScene /></div>
          <div className="relative sm:pr-44">
            <h3 className="text-2xl font-bold">{c.location}</h3>
            <p className="mt-2 text-slate-400">{s?.address}</p>
            <div className="mt-6 space-y-3 text-sm">
              {s?.email && <a href={`mailto:${s.email}`} className="group flex w-fit items-center gap-3 hover:text-white"><Mail className="h-4 w-4 text-cyan transition-transform group-hover:-rotate-12 group-hover:scale-125" />{s.email}</a>}
              {s?.phone && <a href={`tel:${s.phone.replace(/\s/g, "")}`} className="group flex w-fit items-center gap-3 hover:text-white"><Phone className="h-4 w-4 text-cyan transition-transform group-hover:rotate-12 group-hover:scale-125" />{s.phone}</a>}
            </div>
          </div>
        </Reveal>}
      </section>
  );
}

export default function About() {
  const v = useSection("about", "values");
  return (
    <>
      <EditableHeader page="about" aside={<IdeaScene />} />
      <Sections page="about" map={{
        story: <Story />,
        purpose: <Purpose />,
        stats: <Numbers />,
        values: (
      <section className="container-x mt-28">
        <SectionHeading eyebrow={v.eyebrow} title={<Title c={v} />}>{v.body}</SectionHeading>
        <Values />
      </section>
        ),
        team: <Team />,
        testimonials: <Testimonials />,
        cta: <PageCTA page="about" />,
      }} />
    </>
  );
}

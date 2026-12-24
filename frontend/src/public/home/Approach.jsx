import { useRef } from "react";
import { AnimatePresence, motion, useInView, useReducedMotion } from "framer-motion";
import { Check, CreditCard, Database, FileText, KeyRound, Lock, Plug, Smartphone, Webhook } from "lucide-react";
import { Reveal } from "../../components/motion";
import { useSection } from "../../lib/content";
import { useAutoCycle } from "../../lib/useAutoCycle";
import { cn } from "../../lib/utils";
import { SectionHeading } from "../components";

const MS = 5000;
const EASE = [0.22, 1, 0.36, 1];
const pop = (delay) => ({
  initial: { opacity: 0, scale: 0.4 }, animate: { opacity: 1, scale: 1 },
  transition: { delay, type: "spring", stiffness: 260, damping: 16 },
});

/** White tile with an icon, centred on (x, y). */
function Tile({ x, y, size = 40, icon: I, color, delay = 0 }) {
  return (
    <motion.g {...pop(delay)}>
      <rect x={x - size / 2} y={y - size / 2} width={size} height={size} rx={size * 0.28} fill="#fff" />
      <I x={x - size * 0.27} y={y - size * 0.27} width={size * 0.54} height={size * 0.54} color={color} />
    </motion.g>
  );
}

/* Requests spread evenly over servers that join one by one. */
function ScaleScene() {
  return (
    <>
      {[35, 75, 115].map((y) => <path key={y} d={`M58 ${y}C110 ${y} 110 75 168 75`} className="flow-dash" />)}
      {[0, 1, 2, 3].map((i) => <path key={i} d={`M208 75C250 75 250 ${27 + i * 32} 300 ${27 + i * 32}`} className="flow-dash" />)}
      {[35, 75, 115].map((y, i) => <Tile key={y} x={46} y={y} size={30} icon={Smartphone} color="#1e6fe0" delay={i * 0.08} />)}
      <Tile x={188} y={75} size={50} icon={Database} color="#1e6fe0" delay={0.25} />
      {[0, 1, 2, 3].map((i) => (
        <motion.g key={i} {...pop(0.45 + i * 0.22)}>
          <rect x="300" y={15 + i * 32} width="140" height="24" rx="7" fill="#fff" />
          <circle cx="314" cy={27 + i * 32} r="4" fill="#12b57f" className="soft-blink" style={{ animationDelay: `${i * 0.35}s` }} />
          <rect x="328" y={23 + i * 32} width="98" height="8" rx="4" fill="#dbe7fb" />
          <rect x="328" y={23 + i * 32} width={62} height="8" rx="4" fill="#1e6fe0" className="load-bar" style={{ animationDelay: `${-i * 0.7}s` }} />
        </motion.g>
      ))}
    </>
  );
}

/* Outside systems plugged into one hub. */
function ConnectScene() {
  const apps = [[70, 38, CreditCard], [70, 112, Webhook], [410, 38, KeyRound], [410, 112, FileText]];
  return (
    <>
      {apps.map(([x, y], i) => {
        const side = x < 240 ? 1 : -1;
        return <path key={i} d={`M${x + side * 24} ${y}C${x + side * 95} ${y} ${240 - side * 95} 75 ${240 - side * 34} 75`} className={i % 2 ? "flow-dash" : "flow-dash flow-dash-back"} />;
      })}
      <circle cx="240" cy="75" r="46" fill="#fff" className="soft-pulse" />
      <Tile x={240} y={75} size={62} icon={Plug} color="#5b54ea" delay={0.1} />
      {apps.map(([x, y, I], i) => (
        <g key={i} className="soft-bob" style={{ animationDelay: `${-i * 0.9}s` }}><Tile x={x} y={y} size={44} icon={I} color="#5b54ea" delay={0.3 + i * 0.12} /></g>
      ))}
    </>
  );
}

/* Threats fade out at the ring; what's inside stays put. */
function SecureScene() {
  return (
    <>
      {[38, 52, 66].map((r, i) => <circle key={r} cx="240" cy="75" r={r} fill="none" stroke="#fff" strokeWidth="2" className="soft-blink" opacity="0.55" style={{ animationDelay: `${i * 0.4}s` }} />)}
      {[[30, 30], [60, 118], [12, 78]].map(([x, y], i) => <circle key={`l${i}`} cx={x} cy={y} r="7" fill="#ff8f7a" className="threat" style={{ "--tx": `${166 - x}px`, "--ty": `${(75 - y) * 0.75}px`, animationDelay: `${-i * 0.9}s` }} />)}
      {[[450, 30], [420, 118], [468, 78]].map(([x, y], i) => <circle key={`r${i}`} cx={x} cy={y} r="7" fill="#ff8f7a" className="threat" style={{ "--tx": `${314 - x}px`, "--ty": `${(75 - y) * 0.75}px`, animationDelay: `${-0.45 - i * 0.9}s` }} />)}
      <motion.path {...pop(0.1)} d="M240 36l30 11v24c0 20-13 33-30 41-17-8-30-21-30-41V47z" fill="#fff" />
      <motion.g {...pop(0.35)}><Lock x={226} y={58} width={28} height={28} color="#0f8276" /></motion.g>
    </>
  );
}

const SCENES = {
  scale: { Scene: ScaleScene, fill: "linear-gradient(135deg,#2c8bf2,#1b48b8)" },
  connect: { Scene: ConnectScene, fill: "linear-gradient(135deg,#7b72f5,#4038b5)" },
  secure: { Scene: SecureScene, fill: "linear-gradient(135deg,#17a594,#0d5f6b)" },
};

/** Checklist that ticks itself off, top to bottom, the first time it's seen. */
function DayOne({ title, list }) {
  const ref = useRef(null);
  const reduce = useReducedMotion();
  const seen = useInView(ref, { once: true, amount: 0.35 });
  const done = seen || reduce;
  const at = (i) => (reduce ? 0 : 0.3 + i * 0.28);
  return (
    <div ref={ref} className="card relative flex h-full flex-col overflow-hidden p-6 sm:p-10">
      <div className="drift pointer-events-none absolute -right-24 -top-24 h-80 w-80 bg-[radial-gradient(circle,rgb(99_102_241/0.22),transparent_65%)]" />
      <h3 className="relative text-2xl font-bold">{title}</h3>
      <ul className="relative mt-7 flex flex-1 flex-col justify-between gap-4">
        <span aria-hidden className="absolute bottom-4 left-[15px] top-4 w-0.5 rounded bg-line-strong" />
        <motion.span aria-hidden className="absolute bottom-4 left-[15px] top-4 w-0.5 origin-top rounded bg-mint"
          initial={{ scaleY: 0 }} animate={{ scaleY: done ? 1 : 0 }} transition={{ duration: reduce ? 0 : list.length * 0.28, delay: reduce ? 0 : 0.3, ease: "linear" }} />
        {list.map((d, i) => (
          <li key={i} className="group relative flex items-center gap-4">
            <span className="relative grid h-8 w-8 shrink-0 place-items-center rounded-full border-2 border-line-strong bg-panel transition-transform duration-300 group-hover:scale-110">
              <motion.span className="absolute -inset-0.5 rounded-full bg-mint" initial={{ scale: 0 }} animate={{ scale: done ? 1 : 0 }} transition={{ delay: at(i), type: "spring", stiffness: 320, damping: 15 }} />
              <svg viewBox="0 0 24 24" className="relative h-4 w-4" fill="none" stroke="#fff" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                <motion.path d="m5 12.500 4.500 4.500L19 7.500" initial={{ pathLength: 0, opacity: 0 }} animate={done ? { pathLength: 1, opacity: 1 } : {}} transition={{ delay: at(i) + 0.12, duration: reduce ? 0 : 0.25 }} />
              </svg>
            </span>
            <span className="min-w-0 text-slate-300 transition-transform duration-300 group-hover:translate-x-1 group-hover:text-white">{d}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

export default function Approach() {
  const c = useSection("home", "approach");
  const { pillars } = c;
  const ref = useRef(null);
  const inView = useInView(ref, { amount: 0.4 });
  const { active, pick, pauseProps, running } = useAutoCycle(pillars.length, { ms: MS, enabled: inView && pillars.length > 1 });
  const cur = pillars[active] || pillars[0];
  const P = SCENES[cur?.scene] || SCENES.scale;
  return (
    <section className="container-x mt-32">
      <SectionHeading eyebrow={c.eyebrow} moving={c}>{c.body}</SectionHeading>
      <div className={cn("mt-10 grid gap-6 [&>*]:min-w-0", cur && c.list.length > 0 && "lg:grid-cols-2")}>
        {cur && <Reveal>
          <div ref={ref} {...pauseProps}>
            <div className="flex flex-wrap gap-2">
              {pillars.map((p, i) => (
                <button key={i} type="button" aria-pressed={i === active} onClick={() => pick(i)}
                  className={cn("relative min-h-11 rounded-full px-4 text-sm font-medium transition-colors", i === active ? "text-on-accent" : "text-slate-400 hover:text-white")}>
                  {i === active && (
                    <motion.span layoutId="approach-pill" className="absolute inset-0 overflow-hidden rounded-full bg-brand-600" transition={{ type: "spring", stiffness: 380, damping: 32 }}>
                      {running && <motion.span key={active} className="absolute inset-0 origin-left bg-brand" initial={{ scaleX: 0 }} animate={{ scaleX: 1 }} transition={{ duration: MS / 1000, ease: "linear" }} />}
                    </motion.span>
                  )}
                  <span className="relative">{p.title}</span>
                </button>
              ))}
            </div>
            <div className="card mt-4 overflow-hidden">
              <div className="relative aspect-[480/170] overflow-hidden" aria-hidden>
                <AnimatePresence initial={false}>
                  <motion.div key={active} className="absolute inset-0" style={{ background: P.fill }}
                    initial={{ clipPath: "circle(0% at 15% 0%)" }} animate={{ clipPath: "circle(140% at 15% 0%)" }} exit={{ opacity: 0.99 }} transition={{ duration: 0.7, ease: EASE }}>
                    <svg viewBox="0 -10 480 170" className="h-full w-full"><P.Scene /></svg>
                  </motion.div>
                </AnimatePresence>
              </div>
              <ul key={active} className="grid gap-x-4 gap-y-3 p-6 sm:grid-cols-2 sm:p-7">
                {cur.points.map((it, i) => (
                  <motion.li key={i} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.12 + i * 0.07, duration: 0.35, ease: EASE }} className="flex items-center gap-2.5 text-sm">
                    <Check className="h-4 w-4 shrink-0 text-cyan" /> {it}
                  </motion.li>
                ))}
              </ul>
            </div>
          </div>
        </Reveal>}
        {c.list.length > 0 && <Reveal delay={0.12}><DayOne title={c.list_title} list={c.list} /></Reveal>}
      </div>
    </section>
  );
}

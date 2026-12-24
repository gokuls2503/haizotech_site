import { useRef } from "react";
import Markdown from "react-markdown";
import { motion, useReducedMotion, useScroll, useSpring } from "framer-motion";
import { Ban, Clock, Copyright, Cookie, FileText, Globe, Handshake, Mail, MapPin, MessageSquareText, Scale, ShieldCheck, UserCheck } from "lucide-react";
import { useSection } from "../../lib/content";
import { Reveal } from "../../components/motion";
import Contents from "../Contents";
import LegalScene from "../LegalScene";
import { ARTICLE } from "../markdown";
import { LetterName } from "../products/ProductSections";

// The text is written in the admin, so a section's icon is chosen from the words in its heading.
const ICONS = [
  [/cookie/i, Cookie], [/map|location/i, MapPin], [/how long|keep|retention/i, Clock], [/right/i, UserCheck], [/collect|information/i, MessageSquareText],
  [/website|site/i, Globe], [/copyright|property/i, Copyright], [/engagement|agreement|contract|payment/i, Handshake],
  [/contact|question/i, Mail], [/secur|protect|\buse\b|share/i, ShieldCheck], [/liab|law|dispute/i, Scale], [/prohibit|not allowed/i, Ban],
];
const iconFor = (heading) => ICONS.find(([re]) => re.test(heading))?.[1] || FileText;

function Part({ text }) {
  const reduce = useReducedMotion();
  const Icon = iconFor(text.split("\n")[0]);
  return (
    <div className="group relative pb-12 pl-14 last:pb-0 sm:pl-20">
      <motion.span aria-hidden className="absolute left-0 top-0 grid h-10 w-10 place-items-center rounded-xl border border-line-strong bg-panel text-cyan sm:h-12 sm:w-12"
        initial={reduce ? false : "off"} whileInView="on" viewport={{ once: true, margin: "0px 0px -22% 0px" }} variants={{ off: { scale: 0.7, rotate: -25 }, on: { scale: 1, rotate: 0, transition: { type: "spring", stiffness: 260, damping: 13 } } }}>
        <Icon className="h-5 w-5 text-slate-500" />
        <motion.span className="absolute -inset-px grid place-items-center rounded-xl bg-gradient-to-br from-cyan to-brand" variants={{ off: { opacity: 0 }, on: { opacity: 1 } }}>
          <Icon className="h-5 w-5 text-on-accent transition-transform duration-300 group-hover:-rotate-12 group-hover:scale-110" />
        </motion.span>
        <motion.span className="absolute inset-0 rounded-xl border-2 border-cyan" variants={{ off: { opacity: 0.8, scale: 1 }, on: { opacity: 0, scale: 1.7, transition: { duration: 0.8 } } }} />
      </motion.span>
      <div className="prose-hz min-w-0 break-words pt-1 [&_h2]:!mt-0 [&_h2]:scroll-mt-28 sm:pt-2"><Markdown components={ARTICLE}>{text}</Markdown></div>
    </div>
  );
}

function Page({ kind }) {
  const c = useSection("legal", kind);
  const body = useRef(null);
  const { scrollYProgress } = useScroll({ target: body, offset: ["start 70%", "end 70%"] });
  const read = useSpring(scrollYProgress, { stiffness: 120, damping: 25 });
  const parts = (c.body || "").split(/^(?=## )/m).filter((t) => t.trim());
  const intro = parts[0] && !parts[0].startsWith("## ") ? parts.shift() : null;
  return (
    <>
      <section className="relative overflow-hidden pb-14 pt-32 sm:pt-40">
        <div aria-hidden className="absolute inset-0 -z-10 overflow-hidden [mask-image:linear-gradient(#000_45%,transparent)]">
          <div className="grid-bg absolute inset-0" />
          <div className="absolute left-1/2 top-0 h-[420px] w-[820px] -translate-x-1/2 rounded-full bg-brand/20 blur-[120px]" />
          <div className="drift absolute right-[8%] top-28 h-56 w-56 rounded-full bg-violet/20 blur-3xl" />
        </div>
        <div className="container-x grid items-center gap-10 md:grid-cols-[minmax(0,1fr)_minmax(0,24rem)]">
          <div className="min-w-0">
            {c.eyebrow && <Reveal><span className="eyebrow">{c.eyebrow}</span></Reveal>}
            <LetterName name={c.title || ""} step={0.03} className="text-4xl leading-[1.05] sm:text-6xl" />
            {intro && <Reveal delay={0.4}><div className="mt-6 max-w-xl text-lg text-slate-400"><Markdown>{intro}</Markdown></div></Reveal>}
          </div>
          <Reveal delay={0.2} className="mx-auto w-full max-w-[17rem] sm:max-w-sm"><LegalScene kind={kind} className="w-full" /></Reveal>
        </div>
      </section>
      <div className="container-x mt-6 grid gap-12 lg:grid-cols-[14rem_minmax(0,1fr)]">
        <div className="hidden lg:block"><Contents body={body} text={c.body} /></div>
        <div ref={body} className="relative min-w-0 max-w-3xl">
          {parts.length > 1 && (
            <div aria-hidden className="absolute bottom-0 left-5 top-2 w-px bg-line-strong sm:left-6">
              <motion.div className="absolute inset-0 -left-px w-[3px] origin-top rounded-full bg-gradient-to-b from-cyan to-brand" style={{ scaleY: read }} />
            </div>
          )}
          {parts.map((t, i) => <Part key={i} text={t} />)}
        </div>
      </div>
    </>
  );
}

export default function Legal({ kind }) {
  return <Page key={kind} kind={kind} />; // the two pages share a layout; start fresh when moving between them
}

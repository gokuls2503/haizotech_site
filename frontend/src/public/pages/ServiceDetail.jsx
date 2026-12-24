import { Link, useParams } from "react-router-dom";
import Markdown from "react-markdown";
import { motion, useReducedMotion } from "framer-motion";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { Reveal, Stagger, Tilt, staggerItem } from "../../components/motion";
import { ContentLink, usePages, useSection } from "../../lib/content";
import { useDetail, useServices } from "../../lib/usePublic";
import { cn } from "../../lib/utils";
import { CTASection, Skeleton } from "../components";
import { LISTS } from "../markdown";
import { BuiltWith, Features, LetterName } from "../products/ProductSections";
import { ScenePanel } from "../services/scenes";
import NotFound from "./NotFound";

const ACCENTS = ["#1e82e8", "#6366f1", "#02a1f2", "#10b981"]; // same order as the scene colours

export default function ServiceDetail() {
  const { slug } = useParams();
  const reduce = useReducedMotion();
  const c = useSection("services", "detail");
  const banner = usePages().services.sections.cta.visible;
  const { data: s, isLoading, isError } = useDetail("services", slug);
  const { data: all = [], isLoading: listLoading } = useServices();
  if (isError) return <NotFound />;
  if (isLoading || listLoading || !s) return <div className="container-x pt-40"><Skeleton className="h-96" /></div>;
  // numbered the way the Services page does, so each service keeps its colour
  const group = all.filter((o) => o.is_core === s.is_core);
  const at = Math.max(0, group.findIndex((o) => o.slug === slug));
  const others = all.filter((o) => o.is_core).map((o, i) => ({ ...o, i })).filter((o) => o.slug !== slug);
  const accent = ACCENTS[at % ACCENTS.length];
  const about = { name: s.title, icon: s.icon, tech: s.tech, accent };

  return (
    <>
      <section className="relative overflow-x-clip pt-32 pb-6 sm:pt-40">
        <div aria-hidden className="absolute inset-0 -z-10 [mask-image:linear-gradient(#000_55%,transparent)]">
          <div className="grid-bg absolute inset-0" />
          <div className="absolute left-1/2 top-0 h-[420px] w-[820px] -translate-x-1/2 rounded-full opacity-25 blur-[120px]" style={{ background: accent }} />
          <div className="drift absolute left-[8%] top-40 h-56 w-56 rounded-full opacity-20 blur-3xl" style={{ background: accent }} />
        </div>
        <div key={slug} className="container-x grid items-center gap-10 lg:grid-cols-[1.1fr_1fr] lg:gap-14">
          <div className="min-w-0">
            {c.eyebrow && <Reveal><span className="eyebrow">{c.eyebrow}</span></Reveal>}
            <LetterName name={s.title} step={0.022} className="text-4xl leading-[1.08] sm:text-6xl lg:text-5xl xl:text-6xl" />
            <Reveal delay={0.35}><p className="mt-6 max-w-2xl text-lg text-slate-400">{s.summary}</p></Reveal>
            {c.button && (
              <Reveal delay={0.45}>
                <ContentLink to={`/contact?service=${guessService(s.slug)}`} className="group btn-primary mt-8">
                  {c.button} <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
                </ContentLink>
              </Reveal>
            )}
          </div>
          <motion.div className="relative min-w-0" initial={reduce ? false : { opacity: 0, scale: 0.86, rotate: 4 }} animate={{ opacity: 1, scale: 1, rotate: 0 }} transition={{ type: "spring", stiffness: 70, damping: 14, delay: 0.2 }}>
            <div aria-hidden className="glow-breathe absolute inset-x-6 -bottom-4 top-10 rounded-full blur-3xl" style={{ background: accent }} />
            <Tilt max={6}><ScenePanel icon={s.icon} i={at} className="h-60 rounded-3xl sm:h-80 lg:h-[340px]" /></Tilt>
          </motion.div>
        </div>
      </section>

      <Features key={slug} title={c.bullets} items={s.bullets} accent={accent} />

      {s.description ? (
        <section className={cn("container-x mt-20 grid gap-12", s.tech?.length > 0 && "lg:grid-cols-[minmax(0,1fr)_340px]")}>
          <Reveal className="prose-hz min-w-0 max-w-none [&>h2:first-child]:mt-0 [&>h2]:text-3xl"><Markdown components={LISTS}>{s.description}</Markdown></Reveal>
          {s.tech?.length > 0 && <Reveal delay={0.1} className="min-w-0 lg:sticky lg:top-24 lg:self-start"><BuiltWith title={c.tech} p={about} narrow /></Reveal>}
        </section>
      ) : (
        <Reveal className="container-x mt-20"><BuiltWith title={c.tech} p={about} /></Reveal>
      )}

      {others.length > 0 && (
        <section className="container-x mt-24">
          {c.others && <h2 className="text-2xl font-bold sm:text-3xl">{c.others}</h2>}
          <Stagger gap={0.12} className={cn("mt-8 grid gap-4", others.length % 3 === 0 ? "md:grid-cols-3" : "sm:grid-cols-2 lg:grid-cols-4")}>
            {others.map((o) => (
              <motion.div key={o.id} variants={staggerItem} whileHover={{ y: -6 }} className="min-w-0">
                <Link to={`/services/${o.slug}`} className="group card flex h-full flex-col p-4 transition-colors hover:border-line-strong">
                  <ScenePanel icon={o.icon} i={o.i} className="h-36" />
                  <span className="flex flex-1 items-center justify-between gap-3 px-1 pt-4 font-semibold text-white">
                    <span className="min-w-0">{o.title}</span>
                    <ArrowRight className="h-4 w-4 shrink-0 text-cyan transition-transform group-hover:translate-x-1" />
                  </span>
                </Link>
              </motion.div>
            ))}
          </Stagger>
        </section>
      )}
      <div className="container-x mt-12">
        <Link to="/services" className="group inline-flex items-center gap-2 text-sm text-slate-400 hover:text-white"><ArrowLeft className="h-4 w-4 transition-transform group-hover:-translate-x-1" /> {c.back}</Link>
      </div>
      {banner && <CTASection />}
    </>
  );
}

function guessService(slug) {
  if (slug.includes("ai")) return "ai_systems";
  if (slug.includes("web") || slug.includes("mobile")) return "web_mobile";
  if (slug.includes("network")) return "network_it";
  return "custom_software";
}

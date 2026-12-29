import { motion, useReducedMotion } from "framer-motion";
import { Link } from "react-router-dom";
import { ArrowRight, ArrowUpRight, BadgeCheck, Globe, Quote, Star } from "lucide-react";
import { Counter, Reveal } from "../components/motion";
import { Title, useSection } from "../lib/content";
import { useCaseStudies } from "../lib/usePublic";
import { useHashScroll } from "../lib/useHashScroll";
import { cn } from "../lib/utils";
import LivePreview from "./LivePreview";
import { CheckList, SectionHeading, Skeleton, TechChips } from "./components";

const EASE = [0.22, 1, 0.36, 1];
const inView = { once: true, margin: "-60px" };

function hostname(url) {
  try { return new URL(url).hostname.replace(/^www\./, ""); } catch { return url; }
}

function Stars({ value, className }) {
  if (!value) return null;
  return (
    <motion.div role="img" className={cn("flex items-center gap-0.5", className)} initial="hidden" whileInView="show" viewport={inView} variants={{ show: { transition: { staggerChildren: 0.12, delayChildren: 0.3 } } }} aria-label={`Rated ${value} out of 5`}>
      {[1, 2, 3, 4, 5].map((n) => (
        <motion.span key={n} variants={{ hidden: { scale: 0, rotate: -90 }, show: { scale: 1, rotate: 0, transition: { type: "spring", stiffness: 300, damping: 12 } } }}>
          <Star className={cn("h-4 w-4", n <= value ? "fill-amber text-amber" : "text-slate-600")} />
        </motion.span>
      ))}
    </motion.div>
  );
}

function CaseCard({ c, featured, delay = 0 }) {
  const { badge } = useSection("products", "work");
  const reduce = useReducedMotion();
  const live = c.preview === "live" && c.preview_status === "ok" && c.website_url;
  return (
    <motion.article initial={reduce ? false : "hidden"} whileInView="show" viewport={inView} variants={{ hidden: { opacity: 0, y: 30 }, show: { opacity: 1, y: 0, transition: { duration: 0.6, delay, ease: EASE } } }}
      className={cn("card group relative flex h-full flex-col overflow-hidden transition-[border-color,box-shadow] duration-300 hover:border-line-strong hover:shadow-2xl", featured && "lg:flex-row")}>
      {/* visual */}
      <div className={cn("force-dark relative aspect-[16/10] w-full shrink-0 overflow-hidden", featured && "lg:aspect-auto lg:min-h-[420px] lg:w-1/2")} style={{ background: `linear-gradient(135deg, ${c.accent}, #0a0f1e)` }}>
        <motion.div className="absolute inset-0" variants={{ hidden: { clipPath: "inset(0% 100% 0% 0%)" }, show: { clipPath: "inset(0% 0% 0% 0%)", transition: { duration: 0.95, delay: delay + 0.15, ease: EASE } } }}>
        {live ? (
          <div className="absolute inset-0 flex flex-col">
            <div className="flex h-9 shrink-0 items-center gap-1.5 bg-ink-2 px-3.5">
              {["#ff5f57", "#febc2e", "#28c840"].map((dot) => <span key={dot} aria-hidden className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: dot }} />)}
              <span className="ml-2 min-w-0 flex-1 truncate rounded-md bg-white/10 px-3 py-0.5 text-center text-xs text-slate-300">{hostname(c.website_url)}</span>
            </div>
            <div className="relative flex-1"><LivePreview url={c.website_url} title={`${c.client_name}'s website`} /></div>
          </div>
        ) : (
          <div className="photo-drift absolute inset-0">
          {c.image ? (
            <img src={c.image} alt={`${c.title} for ${c.client_name}`} loading="lazy"
              className="absolute inset-0 h-full w-full object-cover transition duration-700 group-hover:scale-[1.04]" />
          ) : (
            <div className="grid h-full w-full place-items-center p-6 text-center font-display text-2xl font-bold sm:text-3xl"
              style={{ background: `linear-gradient(135deg, ${c.accent}, #0a0f1e)`, color: "#fff" }}>
              {c.client_name}
            </div>
          )}
          </div>
        )}
        </motion.div>
        {!live && <div className="absolute inset-0 bg-gradient-to-t from-ink/80 via-transparent to-transparent" />}
        <div className={cn("absolute flex", live ? "bottom-4 right-4 max-w-[42%]" : "left-4 top-4")}>
          {c.industry && <span className="truncate rounded-full bg-ink/70 px-3 py-1 text-xs font-medium text-white backdrop-blur">{c.industry}</span>}
        </div>
        {(badge || c.delivered) && (
          <motion.span variants={{ hidden: { opacity: 0, scale: 2.2, rotate: -14 }, show: { opacity: 1, scale: 1, rotate: 0, transition: { type: "spring", stiffness: 260, damping: 16, delay: delay + 0.9 } } }}
            className="absolute bottom-4 left-4 inline-flex items-center gap-1.5 rounded-full bg-mint/90 px-3 py-1 text-xs font-semibold text-on-accent">
            <BadgeCheck className="h-3.5 w-3.5" /> {[badge, c.delivered].filter(Boolean).join(" · ")}
          </motion.span>
        )}
      </div>

      {/* body */}
      <div className="flex min-w-0 flex-1 flex-col p-5 sm:p-7">
        <div className="text-xs font-semibold uppercase tracking-wider" style={{ color: c.accent }}>{c.client_name}</div>
        <h3 className="mt-2 text-xl font-bold sm:text-2xl">{c.title}</h3>
        <p className="mt-3 text-sm text-slate-400 sm:text-base">{c.summary}</p>
        {c.outcomes?.length > 0 && <CheckList animated items={c.outcomes} className="mt-5" />}
        {c.tech?.length > 0 && <TechChips animated items={c.tech} className="mt-5" />}

        {c.review && (
          <figure className="relative mt-6 rounded-xl border border-line bg-white/[0.03] p-4 sm:p-5">
            <span aria-hidden className="soft-bob absolute right-4 top-4"><Quote className="h-6 w-6 text-cyan/30" /></span>
            <Stars value={c.rating} />
            <blockquote className="mt-3 pr-6 text-sm leading-relaxed text-slate-300">“{c.review}”</blockquote>
            {c.reviewer_name && (
              <figcaption className="mt-3 text-xs text-slate-500">
                <span className="font-semibold text-white">{c.reviewer_name}</span>
                {c.reviewer_role && <>, {c.reviewer_role}</>}
              </figcaption>
            )}
          </figure>
        )}

        {c.website_url && (
          <div className="mt-auto pt-6">
            <a href={c.website_url} target="_blank" rel="noopener noreferrer"
              className="group/site btn-ghost w-full justify-between py-2.5 sm:w-auto sm:justify-center"
              aria-label={`Visit ${c.client_name}'s website (opens in a new tab)`}>
              <span className="flex min-w-0 items-center gap-2"><Globe className="h-4 w-4 shrink-0 text-cyan transition-transform duration-700 group-hover/site:rotate-[360deg]" /><span className="truncate">{hostname(c.website_url)}</span></span>
              <ArrowUpRight className="h-4 w-4 shrink-0 transition-transform group-hover/site:-translate-y-0.5 group-hover/site:translate-x-0.5" />
            </a>
          </div>
        )}
      </div>
    </motion.article>
  );
}

/** How many projects were delivered and what they were rated. */
export function WorkTotals({ data }) {
  const t = useSection("products", "work");
  const rated = data.filter((c) => c.rating);
  const avg = rated.length ? rated.reduce((s, c) => s + c.rating, 0) / rated.length : null;
  if (!t.show_totals || !data.length) return null;
  return (
    <Reveal className="flex shrink-0 gap-3">
      <div className="card px-5 py-4">
        <div className="font-display text-3xl font-bold text-white"><Counter value={data.length} /></div>
        <div className="text-xs text-slate-500">{t.count_label}</div>
      </div>
      {avg && (
        <div className="card px-5 py-4">
          <div className="flex items-center gap-2 font-display text-3xl font-bold text-white">
            <Counter value={avg.toFixed(1)} /> <motion.span initial={{ rotate: -180, scale: 0 }} whileInView={{ rotate: 0, scale: 1 }} viewport={{ once: true }} transition={{ type: "spring", stiffness: 160, damping: 12, delay: 0.6 }}><Star className="h-5 w-5 fill-amber text-amber" /></motion.span>
          </div>
          <div className="text-xs text-slate-500">{t.rating_label}</div>
        </div>
      )}
    </Reveal>
  );
}

export function WorkGrid({ projects, featured }) {
  return (
    <div className="mt-12 grid gap-6 md:grid-cols-2">
      {projects.map((c, i) => (
        <div key={c.id} className={cn("min-w-0", featured && i === 0 && "md:col-span-2")}><CaseCard c={c} featured={featured && i === 0} delay={((featured && i ? i + 1 : i) % 2) * 0.15} /></div>
      ))}
    </div>
  );
}

export const WorkLoading = () => <div className="mt-12 grid gap-6 md:grid-cols-2"><Skeleton className="h-96" /><Skeleton className="h-96" /></div>;

const SHOWN = 3;

/** "What we've done so far": the first client projects with their reviews, and the way to the rest. Hidden when empty. */
export default function ClientWork() {
  const t = useSection("products", "work");
  const { data = [], isLoading } = useCaseStudies();
  useHashScroll("client-work", data.length > 0);
  if (!isLoading && data.length === 0) return null;

  return (
    <section id="client-work" className="container-x scroll-mt-24">
      <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
        <SectionHeading eyebrow={t.eyebrow} title={<Title c={t} />}>{t.body}</SectionHeading>
        <WorkTotals data={data} />
      </div>

      {isLoading ? <WorkLoading /> : <WorkGrid projects={data.slice(0, SHOWN)} featured />}
      {data.length > SHOWN && (
        <Reveal className="mt-10 flex justify-center">
          <Link to="/our-work/client-projects" className="group btn-primary">{t.all || "See all projects"} <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" /></Link>
        </Reveal>
      )}
    </section>
  );
}

import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import { ArrowDown, ArrowRight } from "lucide-react";
import { Reveal, SpotlightCard, Stagger, staggerItem } from "../../components/motion";
import { Sections, Title, usePages, useSection } from "../../lib/content";
import { useServices } from "../../lib/usePublic";
import { useHashScroll } from "../../lib/useHashScroll";
import { IndustriesExplorer } from "../home/sections";
import { HubScene, ScenePanel } from "../services/scenes";
import SolutionsSection from "../SolutionsSection";
import { CheckList, EditableHeader, PageCTA, SectionHeading, Skeleton, TechChips } from "../components";

export default function Services() {
  const { data = [], isLoading } = useServices();
  useHashScroll("solutions", !isLoading);
  const core = data.filter((s) => s.is_core);
  const more = data.filter((s) => !s.is_core);
  const header = useSection("services", "header");
  const c = useSection("services", "core");
  const m = useSection("services", "more");
  const { sections } = usePages().services;
  return (
    <>
      <EditableHeader page="services" aside={core.length > 1 && <HubScene services={core} />}>
        {header.jump && sections.solutions.visible && (
          <a href="#solutions" className="mt-6 flex w-fit items-center gap-2 text-sm font-medium text-cyan hover:underline">
            {header.jump} <ArrowDown className="h-4 w-4 animate-bounce" />
          </a>
        )}
      </EditableHeader>

      <Sections page="services" map={{
        core: (isLoading || core.length > 0) && (
      <section className="container-x space-y-6">
        {isLoading && <Skeleton className="h-72" />}
        {core.map((s, i) => (
          <Reveal key={s.id}>
            <Link to={`/services/${s.slug}`} className="group block">
              <SpotlightCard className="p-4 sm:p-6">
                <div className="grid gap-6 sm:gap-8 sm:grid-cols-2 lg:grid-cols-[280px_minmax(0,1.1fr)_minmax(0,1fr)] sm:items-center">
                <ScenePanel icon={s.icon} i={i} className="h-44 sm:col-span-2 sm:h-52 lg:col-span-1" />
                <div className="min-w-0 px-2 sm:px-0">
                  <span className="font-mono text-sm text-slate-500">{String(i + 1).padStart(2, "0")}</span>
                  <h2 className="mt-2 text-2xl font-bold sm:text-3xl">{s.title}</h2>
                  <p className="mt-3 text-slate-400">{s.summary}</p>
                  <span className="mt-5 inline-flex items-center gap-1.5 text-sm font-medium text-cyan transition-all group-hover:gap-3">
                    {c.more} <ArrowRight className="h-4 w-4" />
                  </span>
                </div>
                <div className="min-w-0 space-y-5 px-2 pb-2 sm:p-0">
                  <CheckList items={s.bullets} animated />
                  <TechChips items={s.tech} animated />
                </div>
                </div>
              </SpotlightCard>
            </Link>
          </Reveal>
        ))}
      </section>
        ),
        more: more.length > 0 && (
<section className="container-x mt-28">
          <SectionHeading eyebrow={m.eyebrow} title={<Title c={m} />}>{m.body}</SectionHeading>
          <Stagger className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {more.map((s, i) => (
              <motion.div key={s.id} variants={staggerItem} whileHover={{ y: -6 }}>
                <SpotlightCard className="h-full p-4">
                  <ScenePanel icon={s.icon} i={i} className="h-36" />
                  <h3 className="mt-4 text-lg font-semibold">{s.title}</h3>
                  <p className="mt-2 text-sm text-slate-400">{s.summary}</p>
                  <TechChips items={s.tech} className="mt-4" animated />
                </SpotlightCard>
              </motion.div>
            ))}
          </Stagger>
        </section>
        ),
        solutions: <SolutionsSection />,
        industries: <IndustriesExplorer />,
        cta: <PageCTA page="services" />,
      }} />
    </>
  );
}

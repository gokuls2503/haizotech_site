import { Link } from "react-router-dom";
import { motion, useReducedMotion } from "framer-motion";
import { ArrowDown, ArrowUpRight } from "lucide-react";
import ClientWork from "../ClientWork";
import ProductVisual from "../products/ProductVisual";
import WorkshopScene from "../products/WorkshopScene";
import { Stagger, Tilt, staggerItem } from "../../components/motion";
import { ContentLink, Sections, Title, usePages, useSection } from "../../lib/content";
import { useHashScroll } from "../../lib/useHashScroll";
import { useCaseStudies, useProducts } from "../../lib/usePublic";
import { CheckList, EditableHeader, PageCTA, SectionHeading, Skeleton, TechChips } from "../components";

export default function Products() {
  const reduce = useReducedMotion();
  const { data = [], isLoading } = useProducts();
  const { isLoading: workLoading } = useCaseStudies();
  useHashScroll("our-products", !isLoading && !workLoading); // client work sits above, so wait for both
  const header = useSection("products", "header");
  const c = useSection("products", "own");
  const { sections } = usePages().products;
  return (
    <>
      <EditableHeader page="products" aside={<WorkshopScene />}>
        {header.jump && sections.own.visible && (
          <a href="#our-products" className="mt-6 flex w-fit items-center gap-2 text-sm font-medium text-cyan hover:underline">
            {header.jump} <ArrowDown className="h-4 w-4 animate-bounce" />
          </a>
        )}
      </EditableHeader>
      <Sections page="products" map={{
        work: <ClientWork />,
        own: (isLoading || data.length > 0) && (
      <section id="our-products" className="container-x scroll-mt-24 sm:mt-32">
        <SectionHeading eyebrow={c.eyebrow} title={<Title c={c} />}>{c.body}</SectionHeading>
        <div className="mt-12 space-y-24 sm:mt-16">
          {isLoading && <Skeleton className="h-96" />}
          {data.map((p, i) => (
            <div key={p.id} className={`grid items-center gap-12 lg:grid-cols-2 ${i % 2 ? "lg:[&>*:first-child]:order-2" : ""}`}>
              {/* swings upright from the side it sits on */}
              <motion.div className="min-w-0" initial={reduce ? false : { opacity: 0, scale: 0.86, rotate: i % 2 ? 4 : -4 }} whileInView={{ opacity: 1, scale: 1, rotate: 0 }}
                viewport={{ once: true, margin: "-80px" }} transition={{ type: "spring", stiffness: 70, damping: 15 }}>
                <Tilt max={5}>
                  <div className="relative overflow-hidden rounded-3xl border border-line bg-panel p-3" style={{ boxShadow: `0 40px 120px -50px ${p.accent}` }}>
                    <div className="glow-breathe absolute inset-0 blur-3xl" style={{ background: `radial-gradient(circle at 30% 20%, ${p.accent}, transparent 60%)` }} />
                    <ProductVisual product={p} className="aspect-[4/3] w-full rounded-2xl" />
                    {p.highlight && (
                      <div className="soft-bob pointer-events-none absolute bottom-6 left-6 hidden rounded-xl border border-line-strong bg-ink/80 px-4 py-2.5 sm:block text-sm font-medium text-white backdrop-blur">
                        {p.highlight}
                      </div>
                    )}
                  </div>
                </Tilt>
              </motion.div>
              <Stagger gap={0.1} className="min-w-0">
                {p.status_label && (
                  <motion.span variants={staggerItem} className="inline-flex items-center gap-2.5 rounded-full border border-line px-3 py-1 text-xs text-slate-400">
                    <span aria-hidden className="relative h-2 w-2 rounded-full" style={{ background: p.accent }}><span className="live-ping absolute inset-0 rounded-full" style={{ background: p.accent }} /></span>
                    {p.status_label}
                  </motion.span>
                )}
                <motion.h3 variants={staggerItem} className="mt-5 text-4xl font-bold sm:text-5xl">{p.name}</motion.h3>
                <motion.p variants={staggerItem} className="mt-3 text-xl" style={{ color: p.accent }}>{p.tagline}</motion.p>
                <motion.p variants={staggerItem} className="mt-5 text-slate-400">{p.summary}</motion.p>
                <CheckList animated items={p.bullets} className="mt-6" />
                <TechChips animated items={p.tech} className="mt-6" />
                <motion.div variants={staggerItem} className="mt-8 flex flex-wrap gap-3">
                  {c.button && <Link to={`/our-work/${p.slug}`} className="group btn-primary">{c.button} <ArrowUpRight className="h-4 w-4 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" /></Link>}
                  {c.second && <ContentLink to="/contact?service=not_sure" className="btn-ghost">{c.second}</ContentLink>}
                </motion.div>
              </Stagger>
            </div>
          ))}
        </div>
      </section>
        ),
        cta: <PageCTA page="products" />,
      }} />
    </>
  );
}

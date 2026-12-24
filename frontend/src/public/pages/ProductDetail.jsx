import { Link, useParams } from "react-router-dom";
import Markdown from "react-markdown";
import { ArrowLeft, ArrowUpRight, ExternalLink } from "lucide-react";
import { Reveal } from "../../components/motion";
import { ContentLink, usePages, useSection } from "../../lib/content";
import { useDetail } from "../../lib/usePublic";
import { CTASection, Skeleton } from "../components";
import { BuiltWith, Features, LetterName, Stage } from "../products/ProductSections";
import NotFound from "./NotFound";

export default function ProductDetail() {
  const { slug } = useParams();
  const c = useSection("products", "detail");
  const banner = usePages().products.sections.cta.visible;
  const { data: p, isLoading, isError } = useDetail("products", slug);
  if (isError) return <NotFound />;
  if (isLoading || !p) return <div className="container-x pt-40"><Skeleton className="h-96" /></div>;
  return (
    <>
      <section className="relative overflow-hidden pt-36 pb-12">
        {/* fades out before the section ends, so the glow has no hard edge */}
        <div aria-hidden className="absolute inset-0 -z-10 [mask-image:linear-gradient(#000_55%,transparent)]">
          <div className="absolute left-1/2 top-0 h-[460px] w-[900px] -translate-x-1/2 rounded-full opacity-30 blur-[130px]" style={{ background: p.accent }} />
          <div className="grid-bg absolute inset-0 opacity-60" />
          <div className="drift absolute left-[12%] top-28 h-56 w-56 rounded-full opacity-25 blur-3xl" style={{ background: p.accent }} />
          <div className="drift drift-b absolute right-[12%] top-52 h-48 w-48 rounded-full bg-violet opacity-20 blur-3xl" />
        </div>
        <div className="container-x text-center">
          {p.status_label && <Reveal>
            <span className="inline-flex items-center gap-2.5 rounded-full border border-line px-3 py-1 text-xs text-slate-400">
              <span aria-hidden className="relative h-2 w-2 rounded-full" style={{ background: p.accent }}><span className="live-ping absolute inset-0 rounded-full" style={{ background: p.accent }} /></span>
              {p.status_label}
            </span>
          </Reveal>}
          <LetterName key={p.slug} name={p.name} />
          <Reveal delay={0.35}><p className="mt-4 text-xl sm:text-2xl" style={{ color: p.accent }}>{p.tagline}</p></Reveal>
          <Reveal delay={0.45}><p className="mx-auto mt-5 max-w-2xl text-slate-400">{p.summary}</p></Reveal>
          <Reveal delay={0.55} className="mt-8 flex flex-wrap justify-center gap-3">
            {c.button && <ContentLink to="/contact" className="group btn-primary">{c.button} <ArrowUpRight className="h-4 w-4 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" /></ContentLink>}
            {p.external_url && <a href={p.external_url} target="_blank" rel="noreferrer" className="btn-ghost">{c.visit} <ExternalLink className="h-4 w-4" /></a>}
          </Reveal>
        </div>
      </section>
      <Stage p={p} />
      <Features title={c.bullets} items={p.bullets} accent={p.accent} />
      {p.description ? (
        <section className="container-x mt-20 grid gap-12 lg:grid-cols-[minmax(0,1fr)_340px]">
          <Reveal className="prose-hz min-w-0"><Markdown>{p.description}</Markdown></Reveal>
          <Reveal delay={0.1} className="min-w-0 lg:sticky lg:top-24 lg:self-start"><BuiltWith title={c.tech} p={p} narrow /></Reveal>
        </section>
      ) : (
        <Reveal className="container-x mt-20"><BuiltWith title={c.tech} p={p} /></Reveal>
      )}
      <div className="container-x mt-12">
        <Link to="/products#our-products" className="group inline-flex items-center gap-2 text-sm text-slate-400 hover:text-white"><ArrowLeft className="h-4 w-4 transition-transform group-hover:-translate-x-1" /> {c.back}</Link>
      </div>
      {banner && <CTASection />}
    </>
  );
}

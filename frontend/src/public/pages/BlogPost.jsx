import { useRef } from "react";
import { Link, useParams } from "react-router-dom";
import Markdown from "react-markdown";
import { motion, useReducedMotion } from "framer-motion";
import { ArrowLeft, Clock } from "lucide-react";
import { useSection } from "../../lib/content";
import { useDetail, usePosts } from "../../lib/usePublic";
import { formatDate } from "../../lib/utils";
import { Reveal, Stagger, staggerItem } from "../../components/motion";
import { Cover, PostCard } from "../blog/PostCard";
import { CTASection, Skeleton } from "../components";
import Contents from "../Contents";
import { ARTICLE } from "../markdown";
import { LetterName } from "../products/ProductSections";
import NotFound from "./NotFound";

export default function BlogPost() {
  const { slug } = useParams();
  const reduce = useReducedMotion();
  const body = useRef(null);
  const c = useSection("blog", "posts");
  const { data: p, isLoading, isError } = useDetail("posts", slug);
  const { data: all = [] } = usePosts();
  if (isError) return <NotFound />;
  if (isLoading || !p) return <div className="container-x pt-40"><Skeleton className="h-96" /></div>;
  // same category first, then the newest
  const more = all.filter((o) => o.slug !== slug).sort((a, b) => (b.category === p.category) - (a.category === p.category)).slice(0, 3);
  return (
    <div key={slug}>
      <article className="relative pt-32 sm:pt-36">
        <div aria-hidden className="absolute inset-x-0 top-0 -z-10 h-[560px] overflow-hidden [mask-image:linear-gradient(#000_45%,transparent)]">
          <div className="grid-bg absolute inset-0" />
          <div className="absolute left-1/2 top-0 h-[380px] w-[760px] -translate-x-1/2 rounded-full bg-brand/20 blur-[120px]" />
          <div className="drift absolute right-[10%] top-32 h-52 w-52 rounded-full bg-violet/20 blur-3xl" />
        </div>
        <div className="container-x max-w-3xl">
          <Link to="/blog" className="group inline-flex items-center gap-2 text-sm text-slate-400 hover:text-white"><ArrowLeft className="h-4 w-4 transition-transform group-hover:-translate-x-1" /> Blog</Link>
          <Reveal><span className="mt-8 block text-xs font-medium uppercase tracking-wider text-cyan">{p.category}</span></Reveal>
          <LetterName name={p.title} step={0.012} className="!mt-3 text-4xl leading-tight sm:text-5xl" />
          <Reveal delay={0.35}>
            <div className="mt-5 flex flex-wrap items-center gap-x-4 gap-y-2 text-sm text-slate-500">
              {p.author_name && <span>{p.author_name}</span>}
              <span>{formatDate(p.published_at)}</span>
              <span className="flex items-center gap-1"><Clock className="h-4 w-4" />{p.reading_minutes} min read</span>
            </div>
          </Reveal>
          <motion.div className="relative mt-10" initial={reduce ? false : { opacity: 0, y: 40, scale: 0.94 }} animate={{ opacity: 1, y: 0, scale: 1 }} transition={{ type: "spring", stiffness: 70, damping: 15, delay: 0.3 }}>
            <div aria-hidden className="glow-breathe absolute inset-x-8 -bottom-4 top-10 -z-10 rounded-full bg-brand blur-3xl" />
            {p.cover
              ? <div className="overflow-hidden rounded-2xl border border-line"><img src={p.cover} alt="" className="photo-drift w-full" /></div>
              : <Cover p={p} className="h-56 rounded-2xl sm:h-80" />}
          </motion.div>
        </div>
        <div className="container-x mt-10 grid xl:grid-cols-[minmax(0,1fr)_minmax(0,43rem)_minmax(0,1fr)]">
          <div className="hidden min-w-0 pr-8 xl:block"><Contents body={body} text={p.body} /></div>
          <div className="mx-auto w-full min-w-0 max-w-[43rem]">
            <div ref={body} className="prose-hz break-words text-lg [&_h2]:scroll-mt-28"><Markdown components={ARTICLE}>{p.body}</Markdown></div>
            {p.tags?.length > 0 && (
              <Stagger gap={0.07} className="mt-10 flex flex-wrap gap-2">{p.tags.map((t) => <motion.span key={t} variants={staggerItem} className="rounded-md bg-white/5 px-2 py-1 text-xs text-slate-400">#{t}</motion.span>)}</Stagger>
            )}
          </div>
        </div>
      </article>
      {more.length > 0 && (
        <section className="container-x mt-24">
          {c.more && <h2 className="text-2xl font-bold sm:text-3xl">{c.more}</h2>}
          <Stagger gap={0.12} className="mt-8 grid gap-6 md:grid-cols-2 lg:grid-cols-3">
            {more.map((o) => <motion.div key={o.id} variants={staggerItem} className="min-w-0"><PostCard p={o} /></motion.div>)}
          </Stagger>
        </section>
      )}
      <CTASection />
    </div>
  );
}

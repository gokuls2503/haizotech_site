import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import { Bell, CheckCircle2 } from "lucide-react";
import { publicApi } from "../../lib/api";
import { useSection } from "../../lib/content";
import { usePosts } from "../../lib/usePublic";
import { cn } from "../../lib/utils";
import { Reveal } from "../../components/motion";
import { Cover, Meta, PostCard, sceneFor } from "../blog/PostCard";
import { LetterPanel, TypewriterScene } from "../blog/scenes";
import { SentScene } from "../careers/scenes";
import { EditableHeader, Skeleton } from "../components";
import { ScenePanel } from "../services/scenes";

/** While there are no posts: cards whose text is still being typed. */
function Drafts({ label }) {
  return (
    <div aria-hidden className="mt-6 grid gap-6 sm:grid-cols-3">
      {[0, 1, 2].map((n) => (
        <Reveal key={n} delay={n * 0.12} className={cn("card group overflow-hidden p-4", n > 0 && "hidden sm:block")}>
          <ScenePanel {...sceneFor(n)} className="h-36 lg:h-44" />
          <div className="px-1 pb-2 pt-5">
            {label && <span className="flex items-center gap-2 text-xs font-medium text-slate-400"><span className="soft-blink h-2 w-2 rounded-full bg-amber" />{label}</span>}
            <div className="mt-4 space-y-2.5">
              {["88%", "64%", "100%", "92%", "48%"].map((w, i) => (
                <div key={i} className={cn("svc-type rounded-full", i < 2 ? "h-3.5 bg-white/20" : "h-2 bg-white/10", i === 2 && "!mt-5")} style={{ width: w, animationDelay: `${n * 0.8 + i * 0.5}s` }} />
              ))}
            </div>
          </div>
        </Reveal>
      ))}
    </div>
  );
}

function Notify() {
  const c = useSection("blog", "posts");
  const [email, setEmail] = useState("");
  const [state, setState] = useState("idle");
  const submit = async (e) => {
    e.preventDefault();
    setState("sending");
    try { await publicApi("/subscribe/", { method: "POST", body: { email } }); setState("done"); }
    catch { setState("error"); }
  };
  if (state === "done") return (
    <div role="status">
      <SentScene />
      <p className="mt-2 flex items-center justify-center gap-2 text-mint"><CheckCircle2 className="h-5 w-5" /> {c.done}</p>
    </div>
  );
  return (
    <form onSubmit={submit} className="flex max-w-md flex-col gap-2 sm:flex-row">
      <input type="email" required aria-label="Email" placeholder="you@company.com" className="input py-3" value={email} onChange={(e) => setEmail(e.target.value)} />
      <button className="btn-primary shrink-0" disabled={state === "sending"}><Bell className="blog-bell h-4 w-4" /> {c.empty_button}</button>
    </form>
  );
}

export default function Blog() {
  const c = useSection("blog", "posts");
  const { data: posts = [], isLoading } = usePosts();
  const [cat, setCat] = useState("All");
  const cats = useMemo(() => ["All", ...new Set(posts.map((p) => p.category))], [posts]);
  const list = cat === "All" ? posts : posts.filter((p) => p.category === cat);
  const [featured, ...rest] = list;

  return (
    <>
      <EditableHeader page="blog" aside={<TypewriterScene />} />
      <section className="container-x">
        {isLoading && <Skeleton className="h-80" />}
        {!isLoading && posts.length === 0 && (
          <>
            <Reveal className="card grid items-center gap-6 p-4 sm:p-6 md:grid-cols-2 lg:gap-12">
              <LetterPanel className="h-56 sm:h-72" />
              <div className="min-w-0 px-2 pb-4 md:p-0 md:pr-4">
                <h2 className="text-2xl font-bold sm:text-3xl">{c.empty_title}</h2>
                <p className="mb-7 mt-3 max-w-md text-slate-400">{c.empty_body}</p>
                <Notify />
              </div>
            </Reveal>
            <Drafts label={c.draft} />
          </>
        )}
        {posts.length > 0 && (
          <>
            <div className="mb-10 flex flex-wrap gap-2">
              {cats.map((c) => (
                <button key={c} onClick={() => setCat(c)} className={cn("relative rounded-full px-4 py-2 text-sm transition", cat === c ? "text-white" : "text-slate-400 hover:text-white")}>
                  {cat === c && <motion.span layoutId="blog-cat" className="absolute inset-0 rounded-full bg-white/10" />}
                  <span className="relative">{c}</span>
                </button>
              ))}
            </div>
            {featured && (
              <Reveal key={featured.id}>
                <Link to={`/blog/${featured.slug}`} className="group card grid overflow-hidden lg:grid-cols-2">
                  <div className="aspect-[16/10] min-w-0 overflow-hidden bg-gradient-to-br from-navy to-ink-2 lg:aspect-auto lg:min-h-80">
                    <Cover p={featured} />
                  </div>
                  <div className="flex flex-col justify-center p-8 sm:p-12">
                    <span className="text-xs font-medium uppercase tracking-wider text-cyan">{featured.category}</span>
                    <h2 className="mt-3 text-3xl font-bold group-hover:text-cyan">{featured.title}</h2>
                    <p className="mt-4 text-slate-400">{featured.excerpt}</p>
                    <Meta p={featured} />
                  </div>
                </Link>
              </Reveal>
            )}
            <div className="mt-6 grid gap-6 md:grid-cols-2 lg:grid-cols-3">
              {rest.map((p, i) => (
                <Reveal key={p.id} delay={i * 0.05}>
                  <PostCard p={p} />
                </Reveal>
              ))}
            </div>
          </>
        )}
      </section>
    </>
  );
}

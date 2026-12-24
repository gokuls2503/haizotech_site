import { Link } from "react-router-dom";
import { ArrowUpRight, Clock } from "lucide-react";
import { cn, formatDate } from "../../lib/utils";
import { ScenePanel } from "../services/scenes";

const SCENES = ["code-xml", "brain-circuit", "cloud-cog", "chart-no-axes-combined", "network", "shield-check"];
const TOPICS = [[/\bai\b|\bllm|machine learning/i, "brain-circuit"], [/cloud|devops/i, "cloud-cog"], [/data|analytics/i, "chart-no-axes-combined"], [/secur/i, "shield-check"], [/network|infrastructure/i, "network"], [/web|mobile|design/i, "smartphone"]];
/** A scene that suits the category, otherwise one picked by number. */
export const sceneFor = (id, category = "") => ({ icon: TOPICS.find(([re]) => re.test(category))?.[1] || SCENES[id % SCENES.length], i: id });

/** The post's own picture, or a moving scene when it has none. */
export function Cover({ p, className }) {
  if (!p.cover) return <ScenePanel {...sceneFor(p.id, p.category)} className={className || "h-full w-full !rounded-none"} />;
  return <img src={p.cover} alt="" loading="lazy" className={cn("h-full w-full object-cover transition duration-700 group-hover:scale-105", className)} />;
}

export function Meta({ p }) {
  return (
    <div className="mt-6 flex items-center gap-4 text-xs text-slate-500">
      <span>{formatDate(p.published_at)}</span>
      <span className="flex items-center gap-1"><Clock className="h-3.5 w-3.5" />{p.reading_minutes} min</span>
      <ArrowUpRight className="ml-auto h-4 w-4 transition group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-white" />
    </div>
  );
}

export function PostCard({ p }) {
  return (
    <Link to={`/blog/${p.slug}`} className="group card flex h-full flex-col overflow-hidden transition hover:-translate-y-1 hover:border-line-strong">
      <div className="aspect-[16/9] overflow-hidden bg-gradient-to-br from-navy/60 to-ink-2"><Cover p={p} /></div>
      <div className="flex flex-1 flex-col p-6">
        <span className="text-xs font-medium uppercase tracking-wider text-cyan">{p.category}</span>
        <h3 className="mt-2 text-lg font-semibold">{p.title}</h3>
        <p className="mt-2 line-clamp-3 flex-1 text-sm text-slate-400">{p.excerpt}</p>
        <Meta p={p} />
      </div>
    </Link>
  );
}

import { useState } from "react";
import { Link } from "react-router-dom";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { AnimatePresence, motion } from "framer-motion";
import { AlarmClock, ArrowRight, CalendarClock, CheckCircle2, Clock, FileText, FolderKanban, ListTodo, Plus, Target, Users } from "lucide-react";
import FooterScene from "../../public/FooterScene";
import { adminApi } from "../../lib/api";
import { useAuth } from "../../lib/auth";
import { cn, daysUntil, formatDate, price, timeAgo } from "../../lib/utils";
import { useDashboard } from "../AdminLayout";
import { ACTIONS, allowed } from "../nav";
import { Avatar, DoneButton, Empty, PriorityBadge, Ring, Spinner, StatCard, StatusBadge, useToast } from "../ui";

const LEAD_STAGES = [["new", "New", "#02A1F2"], ["contacted", "Contacted", "#1E82E8"], ["qualified", "Qualified", "#6366F1"], ["proposal", "Proposal", "#F59E0B"], ["won", "Won", "#10B981"], ["lost", "Lost", "#64748B"]];
const plural = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

/* ---------------------------------------------------------------- sky */
const SKIES = {
  dawn: "linear-gradient(115deg, #1c2468 20%, #6b4a8f 65%, #d9775f)",
  day: "linear-gradient(115deg, #123f9c 15%, #1f6fd0 60%, #3a9be6)",
  dusk: "linear-gradient(115deg, #231a5c 20%, #6a3580 62%, #cf5a5f)",
  night: "linear-gradient(115deg, #060b22 15%, #121b4d 65%, #26307a)",
};

/** Greeting over the town. The sky, sun and moon follow the time of day. */
function Sky({ user, d }) {
  const now = new Date(), h = now.getHours() + now.getMinutes() / 60;
  const time = h < 5 || h >= 19.5 ? "night" : h < 8 ? "dawn" : h < 17 ? "day" : "dusk";
  const night = time === "night";
  // how far the sun (5:00-19:30) or the moon has travelled across the right-hand side
  const p = night ? ((h + 24 - 19.5) % 24) / 9.5 : (h - 5) / 14.5;
  const late = d.tasks.overdue_mine;
  const greet = h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening";
  const title = `${greet}, ${user.first_name || user.name}`;
  return (
    <section className="force-dark rise-in relative isolate mb-6 overflow-hidden rounded-2xl" style={{ background: SKIES[time] }}>
      {night && [[46, 18], [55, 40], [62, 12], [70, 34], [78, 16], [85, 44], [91, 22], [96, 38]].map(([x, y], i) => <span key={x} aria-hidden className="soft-blink absolute h-1 w-1 rounded-full bg-[#fff]" style={{ left: `${x}%`, top: `${y}%`, animationDelay: `${i * -0.4}s` }} />)}
      <motion.div aria-hidden className="absolute left-[var(--x)] -z-10 h-14 w-14 sm:left-[var(--x-wide)] sm:h-20 sm:w-20" style={{ "--x": `${76 + p * 6}%`, "--x-wide": `${52 + p * 40}%`, top: `${58 - Math.sin(p * Math.PI) * 50}%` }} initial={{ y: 120, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ duration: 1.4, ease: [0.22, 1, 0.36, 1] }}>
        <span className="adm-glow absolute -inset-6 rounded-full" style={{ background: `radial-gradient(circle, ${night ? "rgb(200 215 255 / .35)" : "rgb(255 214 110 / .55)"}, transparent 68%)` }} />
        <svg viewBox="0 0 80 80" className="absolute inset-0"><circle cx="40" cy="40" r="26" fill={night ? "#e6ecff" : "#ffd25e"} />{night && <><circle cx="32" cy="34" r="5" fill="#c3cef0" /><circle cx="48" cy="46" r="7" fill="#c3cef0" /><circle cx="46" cy="28" r="3" fill="#c3cef0" /></>}</svg>
      </motion.div>
      {!night && [[56, 14, 0], [78, 34, -6]].map(([x, y, t]) => <svg key={x} aria-hidden viewBox="0 0 90 34" className="drift absolute -z-10 hidden w-28 sm:block" style={{ left: `${x}%`, top: `${y}%`, animationDelay: `${t}s` }}><path d="M18 32a13 13 0 0 1 2-26 18 18 0 0 1 33 1 12 12 0 0 1 17 9 9 9 0 0 1 2 16z" fill="#fff" fillOpacity=".28" /></svg>)}
      <div className="relative p-5 pb-32 sm:p-7 sm:pb-36">
        <p className="text-sm text-white/75">{formatDate(now, { weekday: "long", day: "numeric", month: "long" })}</p>
        <h1 aria-label={title} className="mt-1 text-3xl font-bold sm:text-4xl">
          {title.split(" ").map((w, i) => <span key={i} aria-hidden><span className="word-in inline-block" style={{ animationDelay: `${0.15 + i * 0.09}s` }}>{w}</span>{" "}</span>)}
        </h1>
        <p className="mt-2 max-w-md text-sm text-white/85">
          {late ? `${plural(late, "of your tasks is", "of your tasks are")} late. ` : d.my_tasks.length ? "Nothing of yours is late. " : "You have no open tasks. "}
          {d.leads?.new > 0 && `${plural(d.leads.new, "new lead")} to answer. `}
          {d.renewals?.count > 0 && `${plural(d.renewals.count, "subscription renews", "subscriptions renew")} soon.`}
        </p>
        <div className="rows-in mt-4 flex flex-wrap gap-2">
          {ACTIONS.filter((a) => allowed(user, a.role)).map((a) => (
            <Link key={a.to} to={a.to} className="group inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-white/20 bg-black/25 px-3 text-xs font-medium text-white backdrop-blur-sm transition hover:-translate-y-0.5 hover:bg-white/20"><Plus className="h-3.5 w-3.5 transition-transform duration-300 group-hover:rotate-90" />{a.label}</Link>
          ))}
        </div>
      </div>
      <div className="absolute inset-x-0 bottom-0 -z-10"><FooterScene /></div>
    </section>
  );
}

/* ------------------------------------------------------------- charts */
function LeadsChart({ monthly }) {
  const max = Math.max(1, ...monthly.map((m) => m.count));
  return (
    <div className="flex gap-2 sm:gap-3" role="img" aria-label={monthly.map((m) => `${m.month}: ${m.count}`).join(", ")}>
      {monthly.map((m, i) => (
        <div key={m.month + i} className="group flex min-w-0 flex-1 flex-col items-center gap-2">
          <div className="flex h-32 w-full flex-col items-center justify-end gap-1.5">
            <span className="text-xs font-medium text-slate-300 transition-transform group-hover:-translate-y-0.5">{m.count}</span>
            <motion.div className="w-full max-w-10 rounded-lg bg-gradient-to-t from-brand to-cyan transition-[filter] group-hover:brightness-125" initial={{ height: 0 }} animate={{ height: `${Math.max(3, (m.count / max) * 80)}%` }} transition={{ delay: 0.2 + i * 0.08, type: "spring", stiffness: 120, damping: 14 }} style={{ opacity: m.count ? 1 : 0.25 }} />
          </div>
          <span className="text-xs text-slate-500">{m.month}</span>
        </div>
      ))}
    </div>
  );
}

function Pipeline({ byStatus }) {
  const [on, setOn] = useState(null);
  const total = Object.values(byStatus).reduce((a, b) => a + b, 0) || 1;
  return (
    <div onPointerLeave={() => setOn(null)}>
      <div className="flex h-3.5 gap-0.5 overflow-hidden rounded-full bg-white/[0.06]">
        {LEAD_STAGES.map(([k, , c]) => byStatus[k] ? <motion.div key={k} onPointerEnter={() => setOn(k)} style={{ background: c }} initial={{ width: 0 }} animate={{ width: `${(byStatus[k] / total) * 100}%`, opacity: on && on !== k ? 0.3 : 1 }} transition={{ type: "spring", stiffness: 90, damping: 16 }} /> : null)}
      </div>
      <div className="mt-4 grid grid-cols-2 gap-1 sm:grid-cols-3">
        {LEAD_STAGES.map(([k, l, c]) => (
          <div key={k} onPointerEnter={() => setOn(k)} className={cn("flex items-center gap-2 rounded-lg px-2 py-1.5 text-xs transition", on === k && "bg-white/[0.06]")}><span className={cn("h-2 w-2 rounded-full transition-transform", on === k && "scale-150")} style={{ background: c }} /><span className="text-slate-400">{l}</span><span className="ml-auto font-medium text-white">{byStatus[k] || 0}</span></div>
        ))}
      </div>
    </div>
  );
}

/* -------------------------------------------------------------- tasks */
function MyTasks({ tasks }) {
  const qc = useQueryClient();
  const toast = useToast();
  const [done, setDone] = useState([]);
  const complete = useMutation({
    mutationFn: (t) => adminApi(`/tasks/${t.id}/`, { method: "PATCH", body: { status: "done" } }),
    onMutate: (t) => setDone((d) => [...d, t.id]),
    onSuccess: () => { toast("Nice, task done"); setTimeout(() => qc.invalidateQueries({ queryKey: ["admin"] }), 700); }, // let the tick finish first
    onError: (e, t) => { setDone((d) => d.filter((x) => x !== t.id)); toast(e.message, "error"); },
  });
  if (!tasks.length) return <Empty icon={CheckCircle2} title="You're all caught up" />;
  return (
    <ul className="rows-in">
      <AnimatePresence initial={false}>
        {tasks.map((t) => {
          const days = daysUntil(t.due_date), ticked = done.includes(t.id);
          return (
            <motion.li key={t.id} layout exit={{ opacity: 0, x: 60 }} className="group flex items-center gap-3 rounded-xl px-2 transition-colors hover:bg-white/[0.04]">
              <DoneButton done={ticked} onClick={() => !ticked && complete.mutate(t)} label={`Mark ${t.title} done`} />
              <Link to={`/admin/projects/${t.project}?task=${t.id}`} className="flex min-w-0 flex-1 flex-wrap items-center gap-x-3 gap-y-1.5 py-3 sm:flex-nowrap">
                <div className="min-w-0 flex-1 basis-full sm:basis-auto">
                  <div className={cn("truncate text-sm transition", ticked ? "text-slate-500 line-through" : "text-white")}>{t.title}</div>
                  <div className="flex items-center gap-1.5 text-xs text-slate-500"><span className="h-1.5 w-1.5 shrink-0 rounded-full" style={{ background: t.project_color }} /><span className="truncate">{t.project_code} · {t.project_name}</span></div>
                </div>
                <PriorityBadge value={t.priority} /><StatusBadge value={t.status} />
                {t.due_date && <span className={cn("ml-auto text-right text-xs sm:w-16", days < 0 ? "text-rose" : days <= 2 ? "text-amber" : "text-slate-500")}>{days < 0 ? `${-days}d late` : days === 0 ? "Today" : formatDate(t.due_date, { day: "numeric", month: "short" })}</span>}
              </Link>
            </motion.li>
          );
        })}
      </AnimatePresence>
    </ul>
  );
}

function Block({ title, to, link, className, delay = 0, children }) {
  return (
    <section className={cn("card rise-in min-w-0 p-4 sm:p-5", className)} style={{ animationDelay: `${delay}s` }}>
      <div className="mb-4 flex items-center justify-between gap-3">
        <h2 className="font-semibold">{title}</h2>
        {to && <Link to={to} className="group flex shrink-0 items-center gap-1 py-1 text-xs text-cyan">{link} <ArrowRight className="h-3 w-3 transition-transform group-hover:translate-x-1" /></Link>}
      </div>
      {children}
    </section>
  );
}

export default function Dashboard() {
  const { user } = useAuth();
  const { data: d, isLoading } = useDashboard();
  if (isLoading || !d) return <div className="grid h-[60vh] place-items-center"><Spinner /></div>;

  return (
    <div>
      <Sky user={user} d={d} />

      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <StatCard to="/admin/projects" icon={FolderKanban} label="Active projects" value={d.projects.by_status.active || 0} hint={`${d.projects.total} total`} />
        <StatCard to="/admin/tasks" icon={ListTodo} label="Open tasks" value={d.tasks.open} hint={`${d.tasks.due_this_week} due this week`} tone="#6366F1" delay={0.07} />
        <StatCard icon={AlarmClock} label="Overdue" value={d.tasks.overdue} hint="Across your projects" tone={d.tasks.overdue ? "#EF4444" : "#10B981"} delay={0.14} />
        {d.leads ? (
          <StatCard to="/admin/leads" icon={Target} label="New leads" value={d.leads.new} hint={`${d.leads.this_month} this month`} tone="#02A1F2" delay={0.21} />
        ) : (
          <StatCard icon={Clock} label="Your hours" value={d.hours_this_week} hint="Logged this week" tone="#02A1F2" delay={0.21} />
        )}
      </div>

      <div className="mt-6 grid items-start gap-6 xl:grid-cols-3">
        <div className="grid min-w-0 gap-6 xl:col-span-2">
          <Block title="My open tasks" to="/admin/tasks" link="All tasks" delay={0.2}><MyTasks tasks={d.my_tasks} /></Block>

          <Block title="Active projects" to="/admin/projects" link="All projects" delay={0.28}>
            {d.active_projects.length === 0 ? <Empty icon={FolderKanban} title="No active projects" /> : (
              <div className="grid gap-3 sm:grid-cols-2">
                {d.active_projects.map((p) => (
                  <Link key={p.id} to={`/admin/projects/${p.id}`} className="group flex min-w-0 items-center gap-4 rounded-xl border border-line p-4 transition duration-300 hover:-translate-y-0.5 hover:border-line-strong hover:bg-white/[0.03]">
                    <Ring value={p.progress} color={p.color} size={60}><span className="text-xs font-semibold text-white">{p.progress}%</span></Ring>
                    <div className="min-w-0">
                      <div className="truncate font-medium text-white">{p.name}</div>
                      <div className="truncate text-xs text-slate-500">{p.client || "Internal"}</div>
                      <div className="mt-1 text-xs text-slate-500">{p.due_date ? `Due ${formatDate(p.due_date, { day: "numeric", month: "short" })}` : p.code}</div>
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </Block>

          {d.leads && (
            <Block title="Enquiries per month" to="/admin/leads" link="Pipeline" delay={0.36}>
              <LeadsChart monthly={d.leads.monthly} />
              <h3 className="mb-3 mt-7 text-sm font-semibold">Lead pipeline</h3>
              <Pipeline byStatus={d.leads.by_status} />
            </Block>
          )}
        </div>

        <div className="grid min-w-0 gap-6">
          {d.applications_new > 0 && (
            <Link to="/admin/applications" className="rise-in group flex items-center gap-3 rounded-2xl border border-violet/30 bg-violet/10 px-4 py-3 text-sm text-violet-soft transition hover:bg-violet/15">
              <FileText className="icon-hop h-4 w-4" /> {plural(d.applications_new, "new job application")} <ArrowRight className="ml-auto h-4 w-4 transition-transform group-hover:translate-x-1" />
            </Link>
          )}
          {d.renewals && (
            <Block title="Renewing soon" to="/admin/subscriptions" link="Subscriptions" delay={0.24}>
              {d.renewals.items.length === 0 ? <p className="flex items-center gap-2.5 text-sm text-slate-400"><CalendarClock className="icon-hop h-5 w-5 shrink-0 text-cyan" /> Nothing renews in the next 30 days.</p> : (
                <ul className="rows-in space-y-3">
                  {d.renewals.items.map((r) => {
                    const days = daysUntil(r.next_renewal);
                    return (
                      <li key={r.id} className="flex items-center gap-3">
                        <Ring size={42} stroke={4} value={((30 - Math.max(0, days)) / 30) * 100} color={days < 0 ? "#EF4444" : days <= 7 ? "#F59E0B" : "#8B5CF6"}><span className="text-[11px] font-semibold text-white">{Math.abs(days)}d</span></Ring>
                        <div className="min-w-0 flex-1"><div className="truncate text-sm text-white">{r.name}</div><div className={cn("text-xs", days < 0 ? "text-rose" : "text-slate-500")}>{days < 0 ? "Date has passed" : days === 0 ? "Today" : formatDate(r.next_renewal, { day: "numeric", month: "short" })}</div></div>
                        {r.cost != null && <span className="shrink-0 text-sm font-medium text-slate-300">{price(r.cost, r.currency)}</span>}
                      </li>
                    );
                  })}
                </ul>
              )}
            </Block>
          )}
          <Block title="Recent activity" delay={0.32}>
            {d.recent_activity.length === 0 ? <Empty title="No activity yet" /> : (
              <ul className="rows-in relative space-y-4 before:absolute before:bottom-2 before:left-[13px] before:top-2 before:w-px before:bg-line-strong">
                {d.recent_activity.map((a) => (
                  <li key={a.id} className="relative flex gap-3 text-sm">
                    {a.actor_detail ? <Avatar user={a.actor_detail} size={27} /> : <div className="grid h-[27px] w-[27px] shrink-0 place-items-center rounded-full bg-cyan text-on-accent ring-2 ring-panel"><Users className="h-3 w-3" /></div>}
                    <div className="min-w-0">
                      <p className="text-slate-300"><span className="font-medium text-white">{a.actor_detail?.name || "Website"}</span> {a.verb} <span className="text-white">{a.target}</span></p>
                      <p className="text-xs text-slate-500">{a.project_name && `${a.project_name} · `}{timeAgo(a.created_at)}</p>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </Block>
        </div>
      </div>
    </div>
  );
}

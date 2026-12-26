import { useState } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { AnimatePresence, motion } from "framer-motion";
import {
  ArrowLeft, CalendarDays, Check, Clock, ExternalLink, GitBranch, Globe, MessageSquare, Pencil, Plus, Trash2, Wallet,
} from "lucide-react";
import { adminApi } from "../../lib/api";
import { useAuth } from "../../lib/auth";
import { cn, daysUntil, formatDate, money, timeAgo } from "../../lib/utils";
import { PROJECT_STATUS, TASK_STATUS } from "../projectFields";
import TaskDrawer from "../TaskDrawer";
import { ProjectForm, useProjectDraft } from "./Projects";
import { Avatar, Badge, Button, Confirm, Empty, PriorityBadge, Progress, Ring, Spinner, StatusBadge, Tabs, useToast } from "../ui";

const COL_COLORS = { todo: "#64748B", in_progress: "#1E82E8", review: "#F59E0B", done: "#10B981" };

/* --------------------------------------------------------------- board */
function TaskCard({ t, onOpen, onDragStart }) {
  const days = daysUntil(t.due_date);
  return (
    <motion.div
      layout
      layoutId={`task-${t.id}`}
      draggable
      onDragStart={(e) => onDragStart(e, t)}
      onClick={() => onOpen(t)}
      className="board-card cursor-grab p-3.5 active:cursor-grabbing"
    >
      <div className="text-sm font-medium text-white">{t.title}</div>
      {t.labels?.length > 0 && <div className="mt-2 flex flex-wrap gap-1">{t.labels.map((l) => <Badge key={l} tone="violet">{l}</Badge>)}</div>}
      <div className="mt-3 flex items-center gap-2 text-xs text-slate-500">
        <PriorityBadge value={t.priority} />
        {t.due_date && <span className={cn("flex items-center gap-1", t.status !== "done" && days < 0 && "text-rose", t.status !== "done" && days >= 0 && days <= 2 && "text-amber")}><CalendarDays className="h-3 w-3" />{formatDate(t.due_date, { day: "numeric", month: "short" })}</span>}
        {t.comment_count > 0 && <span className="flex items-center gap-1"><MessageSquare className="h-3 w-3" />{t.comment_count}</span>}
        {Number(t.logged_hours) > 0 && <span className="flex items-center gap-1"><Clock className="h-3 w-3" />{Number(t.logged_hours)}h</span>}
        <span className="ml-auto"><Avatar user={t.assignee_detail} size={22} /></span>
      </div>
    </motion.div>
  );
}

function Board({ project, tasks, onOpen }) {
  const qc = useQueryClient();
  const toast = useToast();
  const [over, setOver] = useState(null);
  const [adding, setAdding] = useState(null);
  const [title, setTitle] = useState("");
  const key = ["admin", "tasks", { project: project.id }];

  const reorder = useMutation({
    mutationFn: (items) => adminApi("/tasks/reorder/", { method: "POST", body: items }),
    onSettled: () => qc.invalidateQueries({ queryKey: ["admin"] }),
    onError: (e) => toast(e.message, "error"),
  });
  const quickAdd = useMutation({
    mutationFn: (status) => adminApi("/tasks/", { method: "POST", body: { project: project.id, title, status, order: 999 } }),
    onSuccess: () => { setTitle(""); qc.invalidateQueries({ queryKey: ["admin"] }); },
    onError: (e) => toast(e.message, "error"),
  });

  const onDragStart = (e, t) => e.dataTransfer.setData("text/plain", String(t.id));
  const onDrop = (e, status) => {
    e.preventDefault();
    setOver(null);
    const id = Number(e.dataTransfer.getData("text/plain"));
    const moving = tasks.find((t) => t.id === id);
    if (!moving) return;
    // Drop position: before the card under the pointer, else at the end.
    const cardEl = e.target.closest("[data-task-id]");
    const beforeId = cardEl ? Number(cardEl.dataset.taskId) : null;
    const col = tasks.filter((t) => t.status === status && t.id !== id);
    const idx = beforeId ? col.findIndex((t) => t.id === beforeId) : col.length;
    col.splice(idx < 0 ? col.length : idx, 0, { ...moving, status });
    const items = col.map((t, i) => ({ id: t.id, status, order: i }));
    // optimistic
    qc.setQueryData(key, (old) => old && ({
      ...old,
      results: old.results.map((t) => { const it = items.find((x) => x.id === t.id); return it ? { ...t, status: it.status, order: it.order } : t; })
        .sort((a, b) => a.order - b.order),
    }));
    reorder.mutate(items);
  };

  return (
    <div className="rows-in grid gap-4 overflow-x-auto pb-2 pt-1 md:grid-cols-2 xl:grid-cols-4">
      {TASK_STATUS.map(([status, label]) => {
        const col = tasks.filter((t) => t.status === status).sort((a, b) => a.order - b.order);
        return (
          <div key={status}
            onDragOver={(e) => { e.preventDefault(); setOver(status); }}
            onDragLeave={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) setOver(null); }}
            onDrop={(e) => onDrop(e, status)}
            style={{ "--c": COL_COLORS[status] }}
            className={cn("board-col flex min-h-[300px] flex-col p-3", over === status && "is-over")}>
            <div className="mb-3 flex items-center gap-2 px-1">
              <span className="h-2 w-2 rounded-full" style={{ background: COL_COLORS[status] }} />
              <span className="text-sm font-semibold text-white">{label}</span>
              <span className="rounded bg-white/5 px-1.5 text-xs text-slate-400">{col.length}</span>
              <button onClick={() => { setAdding(status); setTitle(""); }} className="ml-auto rounded p-1 text-slate-500 hover:bg-white/5 hover:text-white" aria-label={`Add task to ${label}`}><Plus className="h-4 w-4" /></button>
            </div>
            <div className="flex flex-1 flex-col gap-2">
              <AnimatePresence>
                {adding === status && (
                  <motion.form initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} exit={{ opacity: 0, height: 0 }}
                    onSubmit={(e) => { e.preventDefault(); if (title.trim()) quickAdd.mutate(status); }}>
                    <input autoFocus className="input" placeholder="Task title, then Enter" value={title} onChange={(e) => setTitle(e.target.value)} onBlur={() => !title && setAdding(null)} onKeyDown={(e) => e.key === "Escape" && setAdding(null)} />
                  </motion.form>
                )}
              </AnimatePresence>
              {col.map((t) => (
                <div key={t.id} data-task-id={t.id}><TaskCard t={t} onOpen={onOpen} onDragStart={onDragStart} /></div>
              ))}
              {col.length === 0 && adding !== status && <div className="grid flex-1 place-items-center rounded-xl border border-dashed border-line text-xs text-slate-600">Drop tasks here</div>}
            </div>
          </div>
        );
      })}
    </div>
  );
}

/* ---------------------------------------------------------------- list */
function TaskList({ tasks, onOpen }) {
  if (!tasks.length) return <Empty title="No tasks yet" />;
  return (
    <div className="card overflow-x-auto">
      <table className="w-full text-sm">
        <thead><tr className="border-b border-line text-left text-xs uppercase tracking-wider text-slate-500">
          {["Task", "Status", "Priority", "Assignee", "Due", "Logged"].map((h) => <th key={h} className="px-4 py-3 font-medium">{h}</th>)}
        </tr></thead>
        <tbody className="rows-in">
          {tasks.map((t) => (
            <tr key={t.id} onClick={() => onOpen(t)} className="list-row cursor-pointer border-b border-line transition-colors last:border-0">
              <td className={cn("px-4 py-3 text-white", t.status === "done" && "text-slate-500 line-through")}>{t.title}</td>
              <td className="px-4 py-3"><StatusBadge value={t.status} /></td>
              <td className="px-4 py-3"><PriorityBadge value={t.priority} /></td>
              <td className="px-4 py-3">{t.assignee_detail ? <div className="flex items-center gap-2"><Avatar user={t.assignee_detail} size={22} />{t.assignee_detail.name}</div> : <span className="text-slate-500">—</span>}</td>
              <td className="px-4 py-3 text-slate-400">{formatDate(t.due_date)}</td>
              <td className="px-4 py-3 text-slate-400">{Number(t.logged_hours || 0)}h{t.estimate_hours ? ` / ${t.estimate_hours}h` : ""}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/* ---------------------------------------------------------- milestones */
function Milestones({ project, canEdit }) {
  const qc = useQueryClient();
  const toast = useToast();
  const [form, setForm] = useState({ title: "", due_date: "" });
  const [deleting, setDeleting] = useState(null);
  const key = ["admin", "milestones", project.id];
  const { data } = useQuery({ queryKey: key, queryFn: () => adminApi("/milestones/", { params: { project: project.id, page_size: 100 } }) });
  const items = data?.results || [];
  const inv = () => qc.invalidateQueries({ queryKey: ["admin"] });
  const add = useMutation({
    mutationFn: () => adminApi("/milestones/", { method: "POST", body: { ...form, due_date: form.due_date || null, project: project.id, order: items.length } }),
    onSuccess: () => { setForm({ title: "", due_date: "" }); inv(); },
    onError: (e) => toast(e.message, "error"),
  });
  const toggle = useMutation({ mutationFn: (m) => adminApi(`/milestones/${m.id}/`, { method: "PATCH", body: { is_done: !m.is_done } }), onSuccess: inv });
  const del = useMutation({ mutationFn: (m) => adminApi(`/milestones/${m.id}/`, { method: "DELETE" }), onSuccess: () => { setDeleting(null); inv(); } });

  return (
    <div className="max-w-3xl">
      <ol className="rows-in relative space-y-3 border-l border-line pl-6">
        {items.map((m) => {
          const pct = m.task_total ? Math.round((m.task_done / m.task_total) * 100) : 0;
          return (
            <li key={m.id} className="relative">
              <button disabled={!canEdit} onClick={() => toggle.mutate(m)} aria-label={m.is_done ? "Mark not done" : "Mark done"}
                className={cn("absolute -left-[37px] top-4 grid h-6 w-6 place-items-center rounded-full border-2 transition", m.is_done ? "border-mint bg-mint text-ink" : "border-line-strong bg-ink hover:border-mint")}>
                {m.is_done && <Check className="h-3.5 w-3.5" />}
              </button>
              <div className="card group flex flex-wrap items-center gap-4 p-4">
                <div className="min-w-0 flex-1">
                  <div className={cn("font-medium", m.is_done ? "text-slate-500 line-through" : "text-white")}>{m.title}</div>
                  <div className="text-xs text-slate-500">{m.due_date ? `Due ${formatDate(m.due_date)}` : "No date"} · {m.task_done}/{m.task_total} tasks</div>
                </div>
                <div className="flex w-40 items-center gap-2"><Progress value={pct} color={m.is_done ? "#10B981" : project.color} /><span className="text-xs">{pct}%</span></div>
                {canEdit && <button onClick={() => setDeleting(m)} className="text-slate-500 transition hover:text-rose focus-visible:opacity-100 [@media(hover:hover)]:opacity-0 [@media(hover:hover)]:group-hover:opacity-100" aria-label="Delete milestone"><Trash2 className="h-4 w-4" /></button>}
              </div>
            </li>
          );
        })}
      </ol>
      {items.length === 0 && <Empty title="No milestones yet">Break the project into phases you can tick off.</Empty>}
      {canEdit && (
        <form onSubmit={(e) => { e.preventDefault(); add.mutate(); }} className="mt-6 flex flex-wrap gap-2">
          <input required className="input flex-1" placeholder="New milestone, e.g. MVP on staging" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />
          <input type="date" className="input w-44" value={form.due_date} onChange={(e) => setForm({ ...form, due_date: e.target.value })} />
          <Button type="submit" loading={add.isPending}><Plus className="h-4 w-4" /> Add</Button>
        </form>
      )}
      <Confirm open={!!deleting} onClose={() => setDeleting(null)} onConfirm={() => del.mutate(deleting)} body={`Delete milestone "${deleting?.title}"? Its tasks are kept.`} />
    </div>
  );
}

/* ---------------------------------------------------------------- time */
function TimeTab({ project }) {
  const { data } = useQuery({ queryKey: ["admin", "time-entries", { project: project.id }], queryFn: () => adminApi("/time-entries/", { params: { task__project: project.id, page_size: 200 } }) });
  const { data: sum } = useQuery({ queryKey: ["admin", "projects", project.id, "summary"], queryFn: () => adminApi(`/projects/${project.id}/summary/`) });
  const entries = data?.results || [];
  const byUser = Object.values(entries.reduce((acc, e) => {
    const k = e.user;
    acc[k] ??= { user: e.user_detail, hours: 0 };
    acc[k].hours += Number(e.hours);
    return acc;
  }, {})).sort((a, b) => b.hours - a.hours);
  const max = Math.max(1, ...byUser.map((u) => u.hours));
  return (
    <div className="grid gap-6 lg:grid-cols-3">
      <div className="space-y-4">
        <div className="card p-5">
          <div className="text-sm text-slate-400">Logged vs estimated</div>
          <div className="mt-2 font-display text-3xl font-bold text-white">{sum?.hours_logged ?? 0}h <span className="text-lg text-slate-500">/ {sum?.hours_estimated ?? 0}h</span></div>
          <Progress className="mt-3" value={sum?.hours_estimated ? Math.min(100, (sum.hours_logged / sum.hours_estimated) * 100) : 0} color={sum && sum.hours_logged > sum.hours_estimated ? "#EF4444" : project.color} />
        </div>
        <div className="card space-y-3 p-5">
          <div className="text-sm font-semibold">By person</div>
          {byUser.length === 0 && <p className="text-sm text-slate-500">No time logged yet.</p>}
          {byUser.map((u) => (
            <div key={u.user.id} className="flex items-center gap-3 text-sm">
              <Avatar user={u.user} size={24} />
              <div className="flex-1"><div className="flex justify-between"><span>{u.user.name}</span><span className="text-slate-400">{u.hours.toFixed(1)}h</span></div><Progress value={(u.hours / max) * 100} className="mt-1" color={u.user.avatar_color} /></div>
            </div>
          ))}
        </div>
      </div>
      <div className="card overflow-x-auto lg:col-span-2">
        <table className="w-full text-sm">
          <thead><tr className="border-b border-line text-left text-xs uppercase tracking-wider text-slate-500">{["Date", "Person", "Task", "Hours", "Note"].map((h) => <th key={h} className="px-4 py-3 font-medium">{h}</th>)}</tr></thead>
          <tbody className="rows-in">
            {entries.map((e) => (
              <tr key={e.id} className="border-b border-line last:border-0">
                <td className="px-4 py-2.5 text-slate-400">{formatDate(e.date, { day: "numeric", month: "short" })}</td>
                <td className="px-4 py-2.5"><div className="flex items-center gap-2"><Avatar user={e.user_detail} size={20} />{e.user_detail?.name}</div></td>
                <td className="px-4 py-2.5 text-slate-300">{e.task_title}</td>
                <td className="px-4 py-2.5 font-medium text-white">{Number(e.hours)}h</td>
                <td className="px-4 py-2.5 text-slate-400">{e.note}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {entries.length === 0 && <div className="p-6"><Empty title="No time entries">Open a task to log time against it.</Empty></div>}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------ activity */
function ActivityTab({ project }) {
  const { data } = useQuery({ queryKey: ["admin", "activity", project.id], queryFn: () => adminApi("/activity/", { params: { project: project.id, page_size: 100 } }) });
  const items = data?.results || [];
  if (!items.length) return <Empty title="No activity yet" />;
  return (
    <ul className="card rows-in max-w-3xl divide-y divide-line">
      {items.map((a) => (
        <li key={a.id} className="flex items-center gap-3 px-5 py-3 text-sm">
          <Avatar user={a.actor_detail} size={26} />
          <p className="flex-1 text-slate-300"><span className="font-medium text-white">{a.actor_detail?.name || "System"}</span> {a.verb} <span className="text-white">{a.target}</span></p>
          <span className="text-xs text-slate-500">{timeAgo(a.created_at)}</span>
        </li>
      ))}
    </ul>
  );
}

/* ---------------------------------------------------------------- page */
export default function ProjectDetail() {
  const { id } = useParams();
  const { user } = useAuth();
  const qc = useQueryClient();
  const toast = useToast();
  const [params, setParams] = useSearchParams();
  const [tab, setTab] = useState("board");
  const [editing, setEditing] = useState(!!useProjectDraft());
  const [newTask, setNewTask] = useState(false);

  const { data: project, isLoading, isError } = useQuery({ queryKey: ["admin", "projects", Number(id)], queryFn: () => adminApi(`/projects/${id}/`) });
  const { data: taskData } = useQuery({
    queryKey: ["admin", "tasks", { project: Number(id) }],
    queryFn: () => adminApi("/tasks/", { params: { project: id, page_size: 500 } }),
    enabled: !!project,
  });
  const { data: msData } = useQuery({ queryKey: ["admin", "milestones", Number(id)], queryFn: () => adminApi("/milestones/", { params: { project: id, page_size: 100 } }), enabled: !!project });
  const setStatus = useMutation({
    mutationFn: (status) => adminApi(`/projects/${id}/`, { method: "PATCH", body: { status } }),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["admin"] }); toast("Status updated"); },
  });

  if (isLoading) return <div className="grid h-[60vh] place-items-center"><Spinner /></div>;
  if (isError || !project) return <Empty title="Project not found"><Link to="/admin/projects" className="text-cyan">Back to projects</Link></Empty>;

  const tasks = taskData?.results || [];
  const milestones = msData?.results || [];
  const openTaskId = Number(params.get("task"));
  const openTask = tasks.find((t) => t.id === openTaskId) || null;
  const openTaskFn = (t) => setParams({ task: t.id });
  const closeTask = () => setParams({});
  const days = daysUntil(project.due_date);
  const canEdit = user.is_manager;

  return (
    <div>
      <Link to="/admin/projects" className="group mb-4 inline-flex items-center gap-1.5 text-sm text-slate-400 hover:text-white"><ArrowLeft className="h-4 w-4 transition-transform group-hover:-translate-x-1" /> Projects</Link>

      <div className="card page-banner overflow-hidden p-5 sm:p-6" style={{ "--accent": project.color }}>
        <div aria-hidden className="drift pointer-events-none absolute -right-24 -top-32 h-80 w-80 opacity-30" style={{ background: `radial-gradient(circle, ${project.color}, transparent 65%)` }} />
        <span aria-hidden className="grow-in absolute inset-x-0 top-0 h-1" style={{ background: `linear-gradient(90deg, ${project.color}, transparent)` }} />
        <div className="relative flex flex-wrap items-start gap-4 sm:gap-5">
          <Ring value={project.progress} color={project.color} size={76} stroke={6}><span className="text-base font-bold text-white">{project.progress}%</span></Ring>
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2">
              <span className="font-mono text-xs text-slate-500">{project.code}</span>
              <PriorityBadge value={project.priority} />
            </div>
            <h1 className="mt-1 text-2xl font-bold">{project.name}</h1>
            <p className="text-sm text-slate-400">{project.client_name || "Internal project"}</p>
          </div>
          <div className="flex items-center gap-2">
            {canEdit ? (
              <select className="input w-auto" value={project.status} onChange={(e) => setStatus.mutate(e.target.value)} aria-label="Project status">
                {PROJECT_STATUS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
              </select>
            ) : <StatusBadge value={project.status} label={project.status_label} />}
            {canEdit && <Button variant="ghost" onClick={() => setEditing(true)}><Pencil className="h-4 w-4" /> Edit</Button>}
          </div>
        </div>
        {project.description && <p className="relative mt-4 max-w-3xl text-sm text-slate-400">{project.description}</p>}
        <div className="rows-in relative mt-6 grid gap-4 text-sm sm:grid-cols-2 lg:grid-cols-4">
          <div><div className="text-xs text-slate-500">Timeline</div><div className="mt-1 text-white">{formatDate(project.start_date, { day: "numeric", month: "short" })} → {formatDate(project.due_date, { day: "numeric", month: "short" })}{project.due_date && project.status !== "completed" && <span className={cn("ml-2 text-xs", days < 0 ? "text-rose" : "text-slate-500")}>{days < 0 ? `${-days}d over` : `${days}d left`}</span>}</div></div>
          <div><div className="text-xs text-slate-500">Budget</div><div className="mt-1 flex items-center gap-1.5 text-white"><Wallet className="h-3.5 w-3.5 text-slate-500" />{money(project.budget)}</div></div>
          <div>
            <div className="text-xs text-slate-500">Team</div>
            <div className="mt-1 flex -space-x-2">{[project.manager_detail, ...project.members_detail.filter((m) => m.id !== project.manager)].filter(Boolean).map((m) => <Avatar key={m.id} user={m} size={26} />)}</div>
          </div>
          <div className="flex items-end gap-2">
            {project.repo_url && <a href={project.repo_url} target="_blank" rel="noreferrer" className="flex items-center gap-1 rounded-md border border-line px-2 py-1 text-xs hover:text-white"><GitBranch className="h-3.5 w-3.5" /> Repo</a>}
            {project.staging_url && <a href={project.staging_url} target="_blank" rel="noreferrer" className="flex items-center gap-1 rounded-md border border-line px-2 py-1 text-xs hover:text-white"><Globe className="h-3.5 w-3.5" /> Staging <ExternalLink className="h-3 w-3" /></a>}
          </div>
        </div>
      </div>

      <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
        <Tabs
          className="max-w-full"
          value={tab}
          onChange={setTab}
          tabs={[["board", "Board", tasks.length], ["list", "List"], ["milestones", "Milestones", milestones.length], ["time", "Time"], ["activity", "Activity"]]}
        />
        {(tab === "board" || tab === "list") && <Button onClick={() => setNewTask(true)}><Plus className="h-4 w-4" /> Task</Button>}
      </div>
      <motion.div key={tab} className="mt-5" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.3 }}>
        {tab === "board" && <Board project={project} tasks={tasks} onOpen={openTaskFn} />}
        {tab === "list" && <TaskList tasks={tasks} onOpen={openTaskFn} />}
        {tab === "milestones" && <Milestones project={project} canEdit={canEdit} />}
        {tab === "time" && <TimeTab project={project} />}
        {tab === "activity" && <ActivityTab project={project} />}
      </motion.div>

      <TaskDrawer open={!!openTask} task={openTask} onClose={closeTask} projectId={project.id} milestones={milestones} />
      <TaskDrawer open={newTask} task={null} onClose={() => setNewTask(false)} projectId={project.id} milestones={milestones} />
      <ProjectForm open={editing} onClose={() => setEditing(false)} project={project} />
    </div>
  );
}

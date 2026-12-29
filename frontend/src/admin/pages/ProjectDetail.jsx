import { useState } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { AnimatePresence, motion } from "framer-motion";
import {
  ArrowLeft, CalendarDays, Clock, ExternalLink, GitBranch, Globe, MessageSquare, Pencil, Plus, Trash2, Wallet,
} from "lucide-react";
import { adminApi } from "../../lib/api";
import { useAuth } from "../../lib/auth";
import { cn, daysUntil, formatDate, money } from "../../lib/utils";
import { PROJECT_STATUS, TASK_STATUS } from "../projectFields";
import TaskDrawer from "../TaskDrawer";
import { DeleteProject, ProjectForm, useProjectDraft } from "./Projects";
import { Avatar, Badge, Button, Empty, PriorityBadge, Ring, Spinner, StatusBadge, Tabs, useToast } from "../ui";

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
  const [deleting, setDeleting] = useState(null);
  const navigate = useNavigate();

  const { data: project, isLoading, isError } = useQuery({ queryKey: ["admin", "projects", Number(id)], queryFn: () => adminApi(`/projects/${id}/`) });
  const { data: taskData } = useQuery({
    queryKey: ["admin", "tasks", { project: Number(id) }],
    queryFn: () => adminApi("/tasks/", { params: { project: id, page_size: 500 } }),
    enabled: !!project,
  });
  const setStatus = useMutation({
    mutationFn: (status) => adminApi(`/projects/${id}/`, { method: "PATCH", body: { status } }),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["admin"] }); toast("Status updated"); },
  });

  if (isLoading) return <div className="grid h-[60vh] place-items-center"><Spinner /></div>;
  if (isError || !project) return <Empty title="Project not found"><Link to="/admin/projects" className="text-cyan">Back to projects</Link></Empty>;

  const tasks = taskData?.results || [];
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
            <p className="text-sm text-slate-400">{project.kind === "product" ? "Our product" : project.client_name || "No client yet"}</p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {canEdit ? (
              <select className="input w-auto" value={project.status} onChange={(e) => setStatus.mutate(e.target.value)} aria-label="Project status">
                {PROJECT_STATUS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
              </select>
            ) : <StatusBadge value={project.status} label={project.status_label} />}
            {canEdit && <Button variant="ghost" onClick={() => setEditing(true)}><Pencil className="h-4 w-4" /> Edit</Button>}
            {canEdit && <Button variant="danger" onClick={() => setDeleting(project)}><Trash2 className="h-4 w-4" /> Delete</Button>}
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
          tabs={[["board", "Board", tasks.length], ["list", "List"]]}
        />
        <Button onClick={() => setNewTask(true)}><Plus className="h-4 w-4" /> Task</Button>
      </div>
      <motion.div key={tab} className="mt-5" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.3 }}>
        {tab === "board" && <Board project={project} tasks={tasks} onOpen={openTaskFn} />}
        {tab === "list" && <TaskList tasks={tasks} onOpen={openTaskFn} />}
      </motion.div>

      <TaskDrawer open={!!openTask} task={openTask} onClose={closeTask} projectId={project.id} />
      <TaskDrawer open={newTask} task={null} onClose={() => setNewTask(false)} projectId={project.id} />
      <ProjectForm open={editing} onClose={() => setEditing(false)} project={project} />
      <DeleteProject project={deleting} onClose={() => setDeleting(null)} onDeleted={() => navigate("/admin/projects", { replace: true })} />
    </div>
  );
}

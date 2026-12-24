import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Clock, MessageSquare, Send, Trash2 } from "lucide-react";
import { adminApi } from "../lib/api";
import { useAuth } from "../lib/auth";
import { formatDate, timeAgo } from "../lib/utils";
import { FormFields } from "./Form";
import { PRIORITIES, TASK_STATUS } from "./projectFields";
import { Avatar, Button, Confirm, Drawer, useToast } from "./ui";

const fieldsFor = (milestones) => [
  { name: "title", label: "Title", required: true, span: 2 },
  { name: "status", label: "Status", type: "select", options: TASK_STATUS },
  { name: "priority", label: "Priority", type: "select", options: PRIORITIES, numeric: true },
  { name: "assignee", label: "Assignee", type: "user" },
  { name: "due_date", label: "Due date", type: "date" },
  { name: "milestone", label: "Milestone", type: "select", allowEmpty: true, options: milestones.map((m) => [m.id, m.title]) },
  { name: "estimate_hours", label: "Estimate (hours)", type: "number", step: "0.5" },
  { name: "labels", label: "Labels", type: "list", span: 2, placeholder: "frontend, bug, client-review…" },
  { name: "description", label: "Description", type: "markdown", span: 2, rows: 6 },
];

function Comments({ task }) {
  const qc = useQueryClient();
  const { user } = useAuth();
  const [body, setBody] = useState("");
  const key = ["admin", "comments", task.id];
  const { data = [] } = useQuery({ queryKey: key, queryFn: () => adminApi("/comments/", { params: { task: task.id } }) });
  const add = useMutation({
    mutationFn: () => adminApi("/comments/", { method: "POST", body: { task: task.id, body } }),
    onSuccess: () => { setBody(""); qc.invalidateQueries({ queryKey: key }); qc.invalidateQueries({ queryKey: ["admin", "tasks"] }); },
  });
  const del = useMutation({
    mutationFn: (id) => adminApi(`/comments/${id}/`, { method: "DELETE" }),
    onSuccess: () => qc.invalidateQueries({ queryKey: key }),
  });
  return (
    <div>
      <h4 className="mb-3 flex items-center gap-2 text-sm font-semibold"><MessageSquare className="h-4 w-4 text-cyan" /> Comments</h4>
      <ul className="space-y-4">
        {data.map((c) => (
          <li key={c.id} className="group flex gap-3">
            <Avatar user={c.author_detail} size={28} />
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2 text-xs"><span className="font-medium text-white">{c.author_detail?.name}</span><span className="text-slate-500">{timeAgo(c.created_at)}</span>
                {(c.author === user.id || user.is_manager) && (
                  <button onClick={() => del.mutate(c.id)} className="ml-auto text-slate-500 transition hover:text-rose focus-visible:opacity-100 [@media(hover:hover)]:opacity-0 [@media(hover:hover)]:group-hover:opacity-100" aria-label="Delete comment"><Trash2 className="h-3 w-3" /></button>
                )}
              </div>
              <p className="mt-1 whitespace-pre-wrap text-sm text-slate-300">{c.body}</p>
            </div>
          </li>
        ))}
      </ul>
      <form className="mt-4 flex gap-2" onSubmit={(e) => { e.preventDefault(); if (body.trim()) add.mutate(); }}>
        <input className="input" placeholder="Write a comment…" value={body} onChange={(e) => setBody(e.target.value)} />
        <Button type="submit" loading={add.isPending} aria-label="Send"><Send className="h-4 w-4" /></Button>
      </form>
    </div>
  );
}

function TimeLog({ task }) {
  const qc = useQueryClient();
  const toast = useToast();
  const [form, setForm] = useState({ hours: "", note: "", date: new Date().toISOString().slice(0, 10) });
  const key = ["admin", "time-entries", { task: task.id }];
  const { data } = useQuery({ queryKey: key, queryFn: () => adminApi("/time-entries/", { params: { task: task.id, page_size: 100 } }) });
  const entries = data?.results || [];
  const total = entries.reduce((a, e) => a + Number(e.hours), 0);
  const add = useMutation({
    mutationFn: () => adminApi("/time-entries/", { method: "POST", body: { ...form, task: task.id } }),
    onSuccess: () => { setForm((f) => ({ ...f, hours: "", note: "" })); qc.invalidateQueries({ queryKey: ["admin"] }); toast("Time logged"); },
    onError: (e) => toast(e.message, "error"),
  });
  return (
    <div>
      <h4 className="mb-3 flex items-center gap-2 text-sm font-semibold">
        <Clock className="h-4 w-4 text-cyan" /> Time
        <span className="ml-auto text-xs font-normal text-slate-400">{total.toFixed(1)}h logged{task.estimate_hours ? ` of ${task.estimate_hours}h` : ""}</span>
      </h4>
      <form className="flex flex-wrap gap-2" onSubmit={(e) => { e.preventDefault(); add.mutate(); }}>
        <input type="number" step="0.25" min="0.25" max="24" required placeholder="Hours" className="input w-24" value={form.hours} onChange={(e) => setForm({ ...form, hours: e.target.value })} />
        <input type="date" className="input w-40" value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} />
        <input placeholder="What did you do?" className="input min-w-[140px] flex-1" value={form.note} onChange={(e) => setForm({ ...form, note: e.target.value })} />
        <Button type="submit" loading={add.isPending}>Log</Button>
      </form>
      {entries.length > 0 && (
        <ul className="mt-3 divide-y divide-line text-sm">
          {entries.map((e) => (
            <li key={e.id} className="flex items-center gap-3 py-2">
              <Avatar user={e.user_detail} size={22} />
              <span className="w-12 font-medium text-white">{Number(e.hours)}h</span>
              <span className="flex-1 truncate text-slate-400">{e.note}</span>
              <span className="text-xs text-slate-500">{formatDate(e.date, { day: "numeric", month: "short" })}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export default function TaskDrawer({ task, open, onClose, projectId, milestones = [], defaults = {} }) {
  const qc = useQueryClient();
  const toast = useToast();
  const { user } = useAuth();
  const [values, setValues] = useState({});
  const [errors, setErrors] = useState({});
  const [confirm, setConfirm] = useState(false);
  const fields = fieldsFor(milestones);

  useEffect(() => {
    if (open) {
      setValues(task ? { ...task } : { status: "todo", priority: 2, labels: [], ...defaults });
      setErrors({});
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, task?.id]);

  const save = useMutation({
    mutationFn: (body) => task ? adminApi(`/tasks/${task.id}/`, { method: "PATCH", body }) : adminApi("/tasks/", { method: "POST", body: { ...body, project: projectId } }),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["admin"] }); toast(task ? "Task saved" : "Task created"); onClose(); },
    onError: (e) => { setErrors(e.data || {}); toast(e.message, "error"); },
  });
  const del = useMutation({
    mutationFn: () => adminApi(`/tasks/${task.id}/`, { method: "DELETE" }),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["admin"] }); toast("Task deleted"); setConfirm(false); onClose(); },
    onError: (e) => toast(e.message, "error"),
  });

  const submit = (e) => {
    e.preventDefault();
    const body = Object.fromEntries(fields.map((f) => [f.name, values[f.name] === "" ? null : values[f.name]]));
    if (body.milestone) body.milestone = Number(body.milestone);
    save.mutate(body);
  };
  const canDelete = task && (user.is_manager || task.reporter === user.id);

  return (
    <>
      <Drawer open={open} onClose={onClose} width="max-w-2xl"
        title={task ? <span className="flex items-center gap-2"><span className="font-mono text-xs text-slate-500">{task.project_code}-{task.id}</span> Task</span> : "New task"}
        footer={<>
          {canDelete && <Button variant="danger" className="mr-auto" onClick={() => setConfirm(true)}><Trash2 className="h-4 w-4" /></Button>}
          <Button variant="ghost" onClick={onClose}>Close</Button>
          <Button type="submit" form="task-form" loading={save.isPending}>Save</Button>
        </>}>
        <form id="task-form" onSubmit={submit}><FormFields fields={fields} values={values} setValues={setValues} errors={errors} /></form>
        {task && (
          <div className="mt-8 space-y-8 border-t border-line pt-6">
            <TimeLog task={task} />
            <Comments task={task} />
          </div>
        )}
      </Drawer>
      <Confirm open={confirm} onClose={() => setConfirm(false)} onConfirm={() => del.mutate()} loading={del.isPending} body={`Delete "${task?.title}"?`} />
    </>
  );
}

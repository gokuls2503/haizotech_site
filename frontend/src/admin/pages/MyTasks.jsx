import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { AnimatePresence, motion } from "framer-motion";
import { CheckCircle2 } from "lucide-react";
import { adminApi } from "../../lib/api";
import { cn, daysUntil, formatDate } from "../../lib/utils";
import TaskDrawer from "../TaskDrawer";
import { DoneButton, Empty, PageTitle, PriorityBadge, RowsLoading, StatusBadge, Tabs, useToast } from "../ui";

const GROUPS = [
  ["overdue", "Overdue", (d) => d !== null && d < 0],
  ["today", "Today", (d) => d === 0],
  ["week", "This week", (d) => d > 0 && d <= 7],
  ["later", "Later", (d) => d > 7],
  ["none", "No due date", (d) => d === null],
];

export default function MyTasks() {
  const qc = useQueryClient();
  const toast = useToast();
  const [scope, setScope] = useState("open");
  const [open, setOpen] = useState(null);
  const params = { mine: 1, open: scope === "open" ? 1 : undefined, status: scope === "done" ? "done" : undefined, page_size: 300, ordering: "due_date" };
  const { data, isLoading } = useQuery({ queryKey: ["admin", "tasks", "mine", scope], queryFn: () => adminApi("/tasks/", { params }) });
  const tasks = useMemo(() => data?.results || [], [data]);

  const [flipped, setFlipped] = useState([]); // ticked just now, before the list reloads
  const complete = useMutation({
    mutationFn: (t) => adminApi(`/tasks/${t.id}/`, { method: "PATCH", body: { status: t.status === "done" ? "todo" : "done" } }),
    onMutate: (t) => setFlipped((f) => [...f, t.id]),
    onSuccess: (_, t) => {
      toast(t.status === "done" ? "Reopened" : "Nice, task done");
      setTimeout(async () => { await qc.invalidateQueries({ queryKey: ["admin"] }); setFlipped((f) => f.filter((x) => x !== t.id)); }, 700); // let the tick finish first
    },
    onError: (e, t) => { setFlipped((f) => f.filter((x) => x !== t.id)); toast(e.message, "error"); },
  });

  const grouped = GROUPS.map(([k, label, test]) => [k, label, tasks.filter((t) => test(daysUntil(t.due_date)))]).filter(([, , items]) => items.length);

  return (
    <div>
      <PageTitle title="My tasks" subtitle="Everything assigned to you, across every project" />
      <Tabs className="mb-6 w-fit max-w-full" value={scope} onChange={setScope} tabs={[["open", "Open"], ["done", "Completed"]]} />
      {isLoading ? <div className="card"><RowsLoading /></div> : tasks.length === 0 ? <Empty icon={CheckCircle2} title={scope === "open" ? "Nothing on your plate" : "No completed tasks yet"} /> : (
        <div className="space-y-8">
          {(scope === "open" ? grouped : [["all", "Completed", tasks]]).map(([k, label, items]) => (
            <section key={k}>
              <h2 className={cn("mb-3 text-sm font-semibold", k === "overdue" ? "text-rose" : "text-slate-300")}>{label} <span className="text-slate-500">· {items.length}</span></h2>
              <ul className="card rows-in divide-y divide-line overflow-hidden">
                <AnimatePresence initial={false}>
                {items.map((t) => { const done = (t.status === "done") !== flipped.includes(t.id); return (
                  <motion.li layout key={t.id} exit={{ opacity: 0, x: 80 }} className="list-row flex items-center gap-3 px-4 py-3 transition-colors">
                    <DoneButton done={done} onClick={() => !flipped.includes(t.id) && complete.mutate(t)} label={t.status === "done" ? `Reopen ${t.title}` : `Mark ${t.title} done`} />
                    <button onClick={() => setOpen(t)} className="min-w-0 flex-1 text-left">
                      <div className={cn("truncate text-sm transition-colors", done ? "text-slate-500 line-through" : "text-white")}>{t.title}</div>
                      <div className="flex items-center gap-1.5 text-xs text-slate-500"><span className="h-1.5 w-1.5 shrink-0 rounded-full" style={{ background: t.project_color }} /><span className="truncate">{t.project_name}</span></div>
                    </button>
                    <span className="hidden sm:block"><PriorityBadge value={t.priority} /></span>
                    <span className="hidden sm:block"><StatusBadge value={t.status} /></span>
                    <span className="flex shrink-0 flex-col items-end gap-1 text-xs text-slate-500 sm:w-16"><span className="sm:hidden"><PriorityBadge value={t.priority} /></span>{formatDate(t.due_date, { day: "numeric", month: "short" })}</span>
                  </motion.li>
                ); })}
                </AnimatePresence>
              </ul>
            </section>
          ))}
        </div>
      )}
      <TaskDrawer open={!!open} task={open} onClose={() => setOpen(null)} projectId={open?.project} />
    </div>
  );
}

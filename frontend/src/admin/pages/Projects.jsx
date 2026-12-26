import { useEffect, useState } from "react";
import { Link, useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { motion } from "framer-motion";
import { CalendarDays, FolderPlus, LayoutGrid, List, Plus, Search } from "lucide-react";
import { adminApi } from "../../lib/api";
import { useAuth } from "../../lib/auth";
import { cn, daysUntil, formatDate, money } from "../../lib/utils";
import { FormFields } from "../Form";
import { PROJECT_FIELDS, PROJECT_STATUS } from "../projectFields";
import { useDebounced } from "../ResourcePage";
import { Avatar, Button, Drawer, Empty, PageTitle, PriorityBadge, Progress, Ring, RowsLoading, Segmented, StatusBadge, useToast } from "../ui";

const DEFAULT_COLOR = "#1E82E8";
/** What the API accepts for a field left empty: it refuses null for text. */
const emptyValue = (f) => ({ users: [], color: DEFAULT_COLOR, text: "", textarea: "", url: "" })[f.type || "text"] ?? null;

/** A half-filled project, brought back from adding a client. The page then starts with its form open. */
export const useProjectDraft = () => useLocation().state?.draft;

export function ProjectForm({ open, onClose, project }) {
  const draft = useProjectDraft();
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const toast = useToast();
  const [values, setValues] = useState({});
  const [errors, setErrors] = useState({});
  const [lastOpen, setLastOpen] = useState(false);
  if (open !== lastOpen) {
    setLastOpen(open);
    if (open) { setValues(draft || project ? { ...(draft || project) } : { status: "planning", priority: 2, color: DEFAULT_COLOR, members: [] }); setErrors({}); }
  }
  const close = () => {
    onClose();
    if (draft) navigate(pathname, { replace: true, state: null });
  };
  const addClient = () => navigate("/admin/clients?new=1", { state: { draft: values, from: pathname } });
  const fields = PROJECT_FIELDS.map((f) => (f.name === "client" ? { ...f, onAdd: addClient } : f));
  const save = useMutation({
    mutationFn: (body) => project ? adminApi(`/projects/${project.id}/`, { method: "PATCH", body }) : adminApi("/projects/", { method: "POST", body }),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["admin"] }); toast(project ? "Project updated" : "Project created"); close(); },
    onError: (e) => { setErrors(e.data || {}); toast(e.message, "error"); },
  });
  const submit = (e) => {
    e.preventDefault();
    const body = Object.fromEntries(PROJECT_FIELDS.map((f) => [f.name, values[f.name] || emptyValue(f)]));
    save.mutate(body);
  };
  return (
    <Drawer open={open} onClose={close} title={project ? `Edit ${project.name}` : "New project"} width="max-w-2xl"
      footer={<><Button variant="ghost" onClick={close}>Cancel</Button><Button type="submit" form="project-form" loading={save.isPending}>Save project</Button></>}>
      <form id="project-form" onSubmit={submit}><FormFields fields={fields} values={values} setValues={setValues} errors={errors} /></form>
    </Drawer>
  );
}

export default function Projects() {
  const { user } = useAuth();
  const [view, setView] = useState("grid");
  const [status, setStatus] = useState("");
  const [search, setSearch] = useState("");
  const [creating, setCreating] = useState(!!useProjectDraft());
  const q = useDebounced(search);
  const [query, setQuery] = useSearchParams();
  useEffect(() => { if (query.has("new")) { if (user.is_manager) setCreating(true); setQuery({}, { replace: true }); } }, [query, setQuery, user.is_manager]);
  const params = { status, search: q, page_size: 100 };
  const { data, isLoading } = useQuery({ queryKey: ["admin", "projects", params], queryFn: () => adminApi("/projects/", { params }), placeholderData: keepPreviousData });
  const projects = data?.results || [];

  return (
    <div>
      <PageTitle title="Projects" subtitle={`${data?.count ?? 0} project${data?.count === 1 ? "" : "s"}`}>
        {user.is_manager && <Button onClick={() => setCreating(true)}><Plus className="h-4 w-4" /> New project</Button>}
      </PageTitle>

      <div className="mb-5 flex flex-wrap items-center gap-2">
        <div className="group relative min-w-[220px] flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500 transition duration-300 group-focus-within:scale-110 group-focus-within:text-cyan" />
          <input className="input min-h-10 pl-9" aria-label="Search projects" placeholder="Search projects or clients…" value={search} onChange={(e) => setSearch(e.target.value)} />
        </div>
        <Segmented label="Status" value={status} onChange={setStatus} options={[["", "All"], ...PROJECT_STATUS]} />
        <Segmented label="Layout" value={view} onChange={setView} options={[["grid", "", LayoutGrid], ["list", "", List]]} />
      </div>

      {isLoading ? <div className="card"><RowsLoading /></div> : projects.length === 0 ? (
        <Empty icon={FolderPlus} title="No projects found">{user.is_manager ? "Create one to start tracking work." : "You haven't been added to a project yet."}</Empty>
      ) : view === "grid" ? (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {projects.map((p, i) => {
            const days = daysUntil(p.due_date);
            return (
              <motion.div key={p.id} layout className="min-w-0" initial={{ opacity: 0, y: 30, scale: 0.95 }} animate={{ opacity: 1, y: 0, scale: 1 }} transition={{ type: "spring", stiffness: 170, damping: 20, delay: Math.min(i, 9) * 0.05 }}>
                <Link to={`/admin/projects/${p.id}`} className="card group block h-full overflow-hidden p-5 transition duration-300 hover:-translate-y-1 hover:border-line-strong">
                  <span aria-hidden className="grow-in absolute inset-x-0 top-0 h-1" style={{ background: `linear-gradient(90deg, ${p.color}, transparent)` }} />
                  <div aria-hidden className="absolute -right-12 -top-12 h-36 w-36 rounded-full opacity-15 blur-2xl transition duration-500 group-hover:scale-150 group-hover:opacity-30" style={{ background: p.color }} />
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-xs text-slate-500">{p.code}</span>
                    <span className="ml-auto"><StatusBadge value={p.status} label={p.status_label} /></span>
                  </div>
                  <div className="relative mt-4 flex items-center gap-4">
                    <Ring value={p.progress} color={p.color} size={64} className="transition-transform duration-300 group-hover:scale-105"><span className="text-sm font-semibold text-white">{p.progress}%</span></Ring>
                    <div className="min-w-0">
                      <h3 className="text-lg font-semibold leading-snug transition-colors group-hover:text-cyan">{p.name}</h3>
                      <p className="truncate text-sm text-slate-500">{p.client_name || "Internal"}</p>
                      <p className="mt-1 text-xs text-slate-500">{p.task_done}/{p.task_total} tasks done</p>
                    </div>
                  </div>
                  <div className="mt-5 flex items-center justify-between">
                    <div className="flex -space-x-2 transition-[gap] group-hover:gap-2.5">{p.members_detail.slice(0, 5).map((m) => <Avatar key={m.id} user={m} size={26} />)}</div>
                    {p.due_date && (
                      <span className={cn("flex items-center gap-1 text-xs", days < 0 && p.status !== "completed" ? "text-rose" : "text-slate-500")}>
                        <CalendarDays className="h-3.5 w-3.5" /> {formatDate(p.due_date, { day: "numeric", month: "short" })}
                      </span>
                    )}
                  </div>
                </Link>
              </motion.div>
            );
          })}
        </div>
      ) : (
        <div className="card overflow-x-auto">
          <table className="w-full text-sm">
            <thead><tr className="border-b border-line text-left text-xs uppercase tracking-wider text-slate-500">
              {["Project", "Client", "Status", "Priority", "Progress", "Budget", "Due", "Manager"].map((h) => <th key={h} className="px-4 py-3 font-medium">{h}</th>)}
            </tr></thead>
            <tbody className="rows-in">
              {projects.map((p) => (
                <tr key={p.id} className="list-row border-b border-line transition-colors last:border-0">
                  <td className="px-4 py-3"><Link to={`/admin/projects/${p.id}`} className="flex items-center gap-2 font-medium text-white hover:text-cyan"><span className="h-2.5 w-2.5 rounded" style={{ background: p.color }} />{p.name}<span className="font-mono text-xs text-slate-500">{p.code}</span></Link></td>
                  <td className="px-4 py-3 text-slate-400">{p.client_name || "—"}</td>
                  <td className="px-4 py-3"><StatusBadge value={p.status} label={p.status_label} /></td>
                  <td className="px-4 py-3"><PriorityBadge value={p.priority} /></td>
                  <td className="w-40 px-4 py-3"><div className="flex items-center gap-2"><Progress value={p.progress} color={p.color} /><span className="text-xs">{p.progress}%</span></div></td>
                  <td className="px-4 py-3 text-slate-400">{money(p.budget)}</td>
                  <td className="px-4 py-3 text-slate-400">{formatDate(p.due_date)}</td>
                  <td className="px-4 py-3">{p.manager_detail && <div className="flex items-center gap-2"><Avatar user={p.manager_detail} size={22} /><span className="text-slate-300">{p.manager_detail.name}</span></div>}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <ProjectForm open={creating} onClose={() => setCreating(false)} />
    </div>
  );
}

import { useEffect, useState } from "react";
import { Link, useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { motion } from "framer-motion";
import { Boxes, Building2, CalendarDays, FolderPlus, LayoutGrid, List, Plus, Search, Trash2 } from "lucide-react";
import { adminApi } from "../../lib/api";
import { useAuth } from "../../lib/auth";
import { cn, daysUntil, formatDate, money } from "../../lib/utils";
import { DeleteRow } from "../entries";
import { FormFields } from "../Form";
import { PROJECT_FIELDS, PROJECT_STATUS } from "../projectFields";
import { useDebounced } from "../ResourcePage";
import { Avatar, Button, Drawer, Empty, PageTitle, PriorityBadge, Progress, Ring, RowsLoading, Segmented, StatusBadge, useToast } from "../ui";

const DEFAULT_COLOR = "#1E82E8";
/** What the API accepts for a field left empty: it refuses null for text. */
const emptyValue = (f) => ({ users: [], color: DEFAULT_COLOR, text: "", textarea: "", url: "" })[f.type || "text"] ?? null;

/** A half-filled project, brought back from adding a client. The page then starts with its form open. */
export const useProjectDraft = () => useLocation().state?.draft;

export function ProjectForm({ open, onClose, project, kind = "client" }) {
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
    if (open) { setValues(draft || project ? { ...(draft || project) } : { kind, status: "planning", priority: 2, color: DEFAULT_COLOR, members: [] }); setErrors({}); }
  }
  const close = () => {
    onClose();
    if (draft) navigate(pathname, { replace: true, state: null });
  };
  const addClient = () => navigate("/admin/clients?new=1", { state: { draft: values, from: pathname } });
  const product = values.kind === "product";
  const fields = PROJECT_FIELDS.map((f) => ({
    ...f,
    ...(f.name === "client" && { onAdd: addClient }),
    ...(f.name === "name" && product && { label: "Product name" }),
    ...(f.name === "kind" && project && { help: "Changing this gives it a new number" }),
  }));
  const save = useMutation({
    mutationFn: (body) => project ? adminApi(`/projects/${project.id}/`, { method: "PATCH", body }) : adminApi("/projects/", { method: "POST", body }),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["admin"] }); toast(`${product ? "Product" : "Project"} ${project ? "updated" : "created"}`); close(); },
    onError: (e) => { setErrors(e.data || {}); toast(e.message, "error"); },
  });
  const submit = (e) => {
    e.preventDefault();
    const body = Object.fromEntries(PROJECT_FIELDS.map((f) => [f.name, (!f.hidden?.(values) && values[f.name]) || emptyValue(f)]));
    save.mutate(body);
  };
  return (
    <Drawer open={open} onClose={close} title={project ? `Edit ${project.name}` : product ? "New product" : "New client project"} width="max-w-2xl"
      footer={<><Button variant="ghost" onClick={close}>Cancel</Button><Button type="submit" form="project-form" loading={save.isPending}>Save</Button></>}>
      <form id="project-form" onSubmit={submit}><FormFields fields={fields} values={values} setValues={setValues} errors={errors} /></form>
    </Drawer>
  );
}

/** What goes with a project when it is deleted. */
const projectNote = (p) => `${p.task_total ? `Its ${p.task_total} ${p.task_total === 1 ? "task" : "tasks"} and the hours logged on them are deleted too. ` : ""}Income, quotations and invoices stay.`;
export function DeleteProject({ project, onClose, onDeleted }) {
  return <DeleteRow row={project} endpoint="projects" name={(p) => p.name} note={projectNote} onClose={onClose} onDeleted={onDeleted} />;
}

function ProjectGrid({ projects, onDelete }) {
  return (
    <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
      {projects.map((p, i) => {
        const days = daysUntil(p.due_date);
        return (
          <motion.div key={p.id} layout className="group relative min-w-0" initial={{ opacity: 0, y: 30, scale: 0.95 }} animate={{ opacity: 1, y: 0, scale: 1 }} transition={{ type: "spring", stiffness: 170, damping: 20, delay: Math.min(i, 9) * 0.05 }}>
            <Link to={`/admin/projects/${p.id}`} className="card block h-full overflow-hidden p-5 transition duration-300 hover:border-line-strong">
              <span aria-hidden className="grow-in absolute inset-x-0 top-0 h-1" style={{ background: `linear-gradient(90deg, ${p.color}, transparent)` }} />
              <div aria-hidden className="absolute -right-12 -top-12 h-36 w-36 rounded-full opacity-15 blur-2xl transition duration-500 group-hover:scale-150 group-hover:opacity-30" style={{ background: p.color }} />
              <div className={cn("flex items-center gap-2", onDelete && "pr-9")}>
                <span className="font-mono text-xs text-slate-500">{p.code}</span>
                <span className="ml-auto"><StatusBadge value={p.status} label={p.status_label} /></span>
              </div>
              <div className="relative mt-4 flex items-center gap-4">
                <Ring value={p.progress} color={p.color} size={64} className="transition-transform duration-300 group-hover:scale-105"><span className="text-sm font-semibold text-white">{p.progress}%</span></Ring>
                <div className="min-w-0">
                  <h3 className="text-lg font-semibold leading-snug transition-colors group-hover:text-cyan">{p.name}</h3>
                  <p className="truncate text-sm text-slate-500">{p.kind === "product" ? "Our product" : p.client_name || "No client yet"}</p>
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
            {onDelete && <button type="button" onClick={() => onDelete(p)} aria-label={`Delete ${p.name}`} title="Delete" className="absolute right-3 top-[18px] z-10 rounded-lg p-2 text-slate-400 transition hover:bg-rose/10 hover:text-rose"><Trash2 className="h-4 w-4" /></button>}
          </motion.div>
        );
      })}
    </div>
  );
}

function ProjectTable({ projects, product, onDelete }) {
  return (
    <div className="card overflow-x-auto">
      <table className="w-full text-sm">
        <thead><tr className="border-b border-line text-left text-xs uppercase tracking-wider text-slate-500">
          {[product ? "Product" : "Project", ...(product ? [] : ["Client"]), "Status", "Priority", "Progress", "Budget", "Due", "Manager"].map((h) => <th key={h} className="px-4 py-3 font-medium">{h}</th>)}
          {onDelete && <th className="w-14 px-4 py-3" />}
        </tr></thead>
        <tbody className="rows-in">
          {projects.map((p) => (
            <tr key={p.id} className="list-row border-b border-line transition-colors last:border-0">
              <td className="px-4 py-3"><Link to={`/admin/projects/${p.id}`} className="flex items-center gap-2 font-medium text-white hover:text-cyan"><span className="h-2.5 w-2.5 rounded" style={{ background: p.color }} />{p.name}<span className="whitespace-nowrap font-mono text-xs text-slate-500">{p.code}</span></Link></td>
              {!product && <td className="px-4 py-3 text-slate-400">{p.client_name || "—"}</td>}
              <td className="px-4 py-3"><StatusBadge value={p.status} label={p.status_label} /></td>
              <td className="px-4 py-3"><PriorityBadge value={p.priority} /></td>
              <td className="w-40 px-4 py-3"><div className="flex items-center gap-2"><Progress value={p.progress} color={p.color} /><span className="text-xs">{p.progress}%</span></div></td>
              <td className="px-4 py-3 text-slate-400">{money(p.budget)}</td>
              <td className="px-4 py-3 text-slate-400">{formatDate(p.due_date)}</td>
              <td className="px-4 py-3">{p.manager_detail && <div className="flex items-center gap-2"><Avatar user={p.manager_detail} size={22} /><span className="text-slate-300">{p.manager_detail.name}</span></div>}</td>
              {onDelete && <td className="px-2 py-3 text-right"><button type="button" onClick={() => onDelete(p)} aria-label={`Delete ${p.name}`} title="Delete" className="rounded-lg p-2 text-slate-400 transition hover:bg-rose/10 hover:text-rose"><Trash2 className="h-4 w-4" /></button></td>}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

const SECTIONS = [
  { kind: "client", title: "Client work", add: "Add project", icon: Building2, color: "#0ea5a4", empty: "No client projects" },
  { kind: "product", title: "Products", add: "Add product", icon: Boxes, color: "#6366f1", empty: "No products" },
];

export default function Projects() {
  const { user } = useAuth();
  const [view, setView] = useState("grid");
  const [status, setStatus] = useState("");
  const [search, setSearch] = useState("");
  const draft = useProjectDraft();
  const [creating, setCreating] = useState(!!draft);
  const [kind, setKind] = useState("client");
  const [deleting, setDeleting] = useState(null);
  const onDelete = user.is_manager ? setDeleting : undefined;
  const create = (k) => { setKind(k); setCreating(true); };
  const q = useDebounced(search);
  const [query, setQuery] = useSearchParams();
  useEffect(() => { if (query.has("new")) { if (user.is_manager) create(query.get("new") === "product" ? "product" : "client"); setQuery({}, { replace: true }); } }, [query, setQuery, user.is_manager]);
  const params = { status, search: q, page_size: 500 };
  const { data, isLoading } = useQuery({ queryKey: ["admin", "projects", params], queryFn: () => adminApi("/projects/", { params }), placeholderData: keepPreviousData });
  const projects = data?.results || [];

  return (
    <div>
      <PageTitle title="Projects" subtitle="Work for your clients, and your own products" />

      <div className="mb-5 flex flex-wrap items-center gap-2">
        <div className="group relative min-w-[220px] flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500 transition duration-300 group-focus-within:scale-110 group-focus-within:text-cyan" />
          <input className="input min-h-10 pl-9" aria-label="Search projects" placeholder="Search projects, products or clients…" value={search} onChange={(e) => setSearch(e.target.value)} />
        </div>
        <Segmented label="Status" value={status} onChange={setStatus} options={[["", "All"], ...PROJECT_STATUS]} />
        <Segmented label="Layout" value={view} onChange={setView} options={[["grid", "", LayoutGrid], ["list", "", List]]} />
      </div>

      {isLoading ? <div className="card"><RowsLoading /></div> : (
        <div className="space-y-10">
          {SECTIONS.map(({ kind: k, title, add, icon: I, color, empty }) => {
            const rows = projects.filter((p) => p.kind === k);
            return (
              <section key={k} aria-labelledby={`projects-${k}`}>
                <div className="mb-4 flex flex-wrap items-center gap-3">
                  <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl" style={{ color, background: `color-mix(in srgb, ${color} 15%, transparent)` }}><I className="h-4 w-4" /></span>
                  <h2 id={`projects-${k}`} className="text-lg font-semibold">{title}</h2>
                  <span className="rounded-md bg-white/10 px-1.5 text-xs text-slate-300">{rows.length}</span>
                  {user.is_manager && <Button className="ml-auto" onClick={() => create(k)}><Plus className="h-4 w-4" /> {add}</Button>}
                </div>
                {rows.length === 0
                  ? <Empty icon={FolderPlus} title={q || status ? `${empty} match` : `${empty} yet`}>{!q && !status && (user.is_manager ? "Add one to start tracking the work." : "You haven't been added to one yet.")}</Empty>
                  : view === "grid" ? <ProjectGrid projects={rows} onDelete={onDelete} /> : <ProjectTable projects={rows} product={k === "product"} onDelete={onDelete} />}
              </section>
            );
          })}
        </div>
      )}
      <ProjectForm open={creating} kind={kind} onClose={() => setCreating(false)} />
      <DeleteProject project={deleting} onClose={() => setDeleting(null)} />
    </div>
  );
}

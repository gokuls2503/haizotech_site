import { useEffect, useMemo, useState } from "react";
import { useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ChevronLeft, ChevronRight, Pencil, Plus, Search, Trash2 } from "lucide-react";
import { adminApi } from "../lib/api";
import { cn } from "../lib/utils";
import { FormFields } from "./Form";
import { Button, Confirm, Drawer, Empty, PageTitle, RowsLoading, useToast } from "./ui";

export function useDebounced(value, ms = 300) {
  const [v, setV] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setV(value), ms);
    return () => clearTimeout(t);
  }, [value, ms]);
  return v;
}

/**
 * Generic list + create/edit drawer for any DRF ModelViewSet.
 *
 * columns: [{ key, label, render?(row), className? }]
 * fields:  form schema (see Form.jsx)
 * filters: [{ name, label, options: [[value, label]] }]
 * card:    (row, { open, remove }) => element, to show a grid of cards instead of a table
 * fixed:   filters set from outside the list
 * embedded: part of another page, so it has no banner of its own
 * emptyContent: (open) => element shown when there are no records at all
 *
 * intro:   element between the banner and the list
 * onOpen:  (row) => called when a row is clicked, instead of opening its form
 * editElsewhere: (row) => true when it opened another form for this row
 * createAt: address of the page for a new record, when it has one of its own
 * deleteNote: (row) => text added to the question before deleting
 * formExtra: (values) => element under the form
 * drafts:  "Add client" in the form goes to the Clients page and back without losing what was typed;
 *          other pages can also open the form themselves with navigate(path, { state: { draft } })
 *
 * onDone:  (row | null) => called when the form is saved (with the record) or cancelled
 *
 * ?new=1 in the address opens a blank form.
 */
export default function ResourcePage({
  title, subtitle, endpoint, fields, filters = [], defaults = {}, canCreate = true, canDelete = true,
  canEdit = true, rowTitle = (r) => r.title || r.name, ordering, extraActions, drawerExtra, toPayload = (v) => v, onDone,
  embedded, card, intro, onOpen, editElsewhere, createAt, deleteNote, formExtra, drafts, columns = [], fixed, empty, emptyContent,
}) {
  const qc = useQueryClient();
  const toast = useToast();
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [filterValues, setFilterValues] = useState({});
  const [editing, setEditing] = useState(null); // null | {} (new) | row
  const [values, setValues] = useState({});
  const [errors, setErrors] = useState({});
  const [deleting, setDeleting] = useState(null);
  const q = useDebounced(search);

  const [query, setQuery] = useSearchParams();
  const { state, pathname } = useLocation();
  const navigate = useNavigate();
  const draft = drafts && state?.draft;
  const wantsNew = query.has("new") && canCreate;

  const fixedKey = JSON.stringify(fixed);
  useEffect(() => setPage(1), [q, filterValues, fixedKey]);

  const params = { page, search: q, ordering, ...filterValues, ...fixed };
  const list = useQuery({
    queryKey: ["admin", endpoint, params],
    queryFn: () => adminApi(`/${endpoint}/`, { params }),
    placeholderData: keepPreviousData,
  });

  const open = (row, preset) => {
    if (row && editElsewhere?.(row)) return;
    setErrors({});
    setEditing(row || {});
    setValues(row ? { ...row } : { ...defaults, ...preset });
  };
  useEffect(() => {
    if (!wantsNew) return;
    if (createAt) return navigate(createAt, { replace: true });
    open(null);
    setQuery((p) => { p.delete("new"); return p; }, { replace: true, state });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [wantsNew]);
  useEffect(() => {
    if (!draft) return;
    draft.id ? open(draft) : open(null, draft);
    navigate(pathname, { replace: true, state: null });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [draft]);
  const addClient = () => navigate("/admin/clients?new=1", { state: { draft: values, from: pathname } });
  const formFields = drafts ? fields.map((f) => (f.type === "client" && !f.newCustomer ? { ...f, onAdd: addClient } : f)) : fields;
  const click = (r) => (onOpen ? onOpen(r) : canEdit && open(r));
  const close = () => setEditing(null);
  const cancel = () => { close(); onDone?.(null); };

  const save = useMutation({
    mutationFn: (body) =>
      editing?.id
        ? adminApi(`/${endpoint}/${editing.id}/`, { method: "PATCH", body })
        : adminApi(`/${endpoint}/`, { method: "POST", body }),
    onSuccess: (row) => {
      qc.invalidateQueries({ queryKey: ["admin"] }); // counts and totals elsewhere may depend on it
      qc.invalidateQueries({ queryKey: ["public"] });
      toast(editing?.id ? "Saved" : "Created");
      close();
      onDone?.(row);
    },
    onError: (e) => {
      setErrors(e.data && typeof e.data === "object" ? e.data : {});
      toast(e.message, "error");
    },
  });

  const del = useMutation({
    mutationFn: (row) => adminApi(`/${endpoint}/${row.id}/`, { method: "DELETE" }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["admin"] }); // counts and totals elsewhere may depend on it
      qc.invalidateQueries({ queryKey: ["public"] });
      toast("Deleted");
      setDeleting(null);
      close();
    },
    onError: (e) => toast(e.message, "error"),
  });

  const submit = (e) => {
    e.preventDefault();
    const names = new Set(fields.map((f) => f.name));
    const body = Object.fromEntries(Object.entries(values).filter(([k]) => names.has(k)));
    save.mutate(toPayload(body, editing));
  };

  const rows = list.data?.results || [];
  const count = list.data?.count || 0;
  const pages = Math.max(1, Math.ceil(count / 25));
  const filtered = !!q || Object.values({ ...filterValues, ...fixed }).some(Boolean);
  const one = title.replace(/s$/, "").toLowerCase();
  const create = canCreate && <Button onClick={() => (createAt ? navigate(createAt) : open(null))}><Plus className="h-4 w-4" /> New{embedded && ` ${one}`}</Button>;
  const formId = useMemo(() => `form-${endpoint}`, [endpoint]);

  return (
    <div>
      {!embedded && (
        <PageTitle title={title} subtitle={subtitle}>
          {extraActions}
          {create}
        </PageTitle>
      )}
      {intro}

      {!(emptyContent && !filtered) && <div className="mb-4 flex flex-wrap gap-2">
        <div className="group relative min-w-[220px] flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500 transition duration-300 group-focus-within:scale-110 group-focus-within:text-cyan" />
          <input className="input min-h-10 pl-9" aria-label={`Search ${title.toLowerCase()}`} placeholder="Search…" value={search} onChange={(e) => setSearch(e.target.value)} />
        </div>
        {filters.map((f) => (
          <select key={f.name} className="input min-h-10 w-auto" aria-label={f.label} value={filterValues[f.name] ?? ""} onChange={(e) => setFilterValues((s) => ({ ...s, [f.name]: e.target.value }))}>
            <option value="">{f.label}: all</option>
            {f.options.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
          </select>
        ))}
        {embedded && create}
      </div>}

      {card && (list.isLoading ? <div className="card"><RowsLoading /></div> : rows.length > 0 ? (
        <div className="rows-in grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {rows.map((r) => card(r, { open: () => open(r), remove: () => setDeleting(r) }))}
        </div>
      ) : emptyContent && !filtered ? emptyContent((preset) => open(null, preset)) : <Empty title={filtered ? "No matches" : `No ${title.toLowerCase()} yet`} />)}

      {!card && list.isLoading && <div className="card"><RowsLoading /></div>}
      {!card && !list.isLoading && rows.length === 0 && <Empty title={filtered ? "No matches" : `No ${title.toLowerCase()} yet`}>{!filtered && empty}</Empty>}
      {!card && rows.length > 0 && <div className="card overflow-hidden">
        {/* phones: one card per row */}
        <ul className="rows-in divide-y divide-line sm:hidden">
          {rows.map((r) => {
            const [head, ...restCols] = columns.filter((c) => c.key !== "view");
            const viewCol = columns.find((c) => c.key === "view");
            return (
              <li key={r.id} className={cn("p-4 transition active:bg-white/[0.03]", canEdit && "cursor-pointer")} onClick={() => click(r)}>
                <div className="flex items-start gap-3">
                  <div className="min-w-0 flex-1 text-sm">{head.render ? head.render(r) : r[head.key] ?? "—"}</div>
                  {canDelete && (
                    <button className="-m-1 rounded p-2 text-slate-400 hover:bg-rose/10 hover:text-rose" aria-label="Delete" onClick={(e) => { e.stopPropagation(); setDeleting(r); }}>
                      <Trash2 className="h-4 w-4" />
                    </button>
                  )}
                </div>
                {restCols.length > 0 && (
                  <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-2 text-xs">
                    {restCols.map((c) => (
                      <div key={c.key} className="min-w-0">
                        <dt className="text-[10px] uppercase tracking-wider text-slate-500">{c.label}</dt>
                        <dd className="mt-0.5 truncate text-slate-300">{c.render ? c.render(r) : r[c.key] ?? "—"}</dd>
                      </div>
                    ))}
                  </dl>
                )}
                {viewCol && <div className="mt-2">{viewCol.render(r)}</div>}
              </li>
            );
          })}
        </ul>
        {/* tablet and up: table */}
        <div className="hidden overflow-x-auto scroll-thin sm:block">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-line text-left text-xs uppercase tracking-wider text-slate-500">
                {columns.map((c) => <th key={c.key} className={cn("px-4 py-3 font-medium", c.className)}>{c.label}</th>)}
                <th className="w-20 px-4 py-3" />
              </tr>
            </thead>
            <tbody className="rows-in">
              {rows.map((r) => (
                <tr key={r.id} className={cn("list-row group border-b border-line transition-colors last:border-0", canEdit && "cursor-pointer")} onClick={() => click(r)}>
                  {columns.map((c) => (
                    <td key={c.key} className={cn("px-4 py-3 align-middle", c.className)}>{c.render ? c.render(r) : r[c.key] ?? "—"}</td>
                  ))}
                  <td className="px-4 py-3 text-right">
                    <div className="flex justify-end gap-1 transition [@media(hover:hover)]:opacity-0 [@media(hover:hover)]:group-hover:opacity-100 [@media(hover:hover)]:group-focus-within:opacity-100">
                      {canEdit && <button className="rounded-lg p-1.5 text-slate-400 transition hover:scale-110 hover:bg-white/5 hover:text-white" aria-label="Edit" onClick={(e) => { e.stopPropagation(); open(r); }}><Pencil className="h-3.5 w-3.5" /></button>}
                      {canDelete && (
                        <button className="rounded-lg p-1.5 text-slate-400 transition hover:scale-110 hover:bg-rose/10 hover:text-rose" aria-label="Delete" onClick={(e) => { e.stopPropagation(); setDeleting(r); }}>
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>}
        {pages > 1 && (
          <div className="mt-4 flex items-center justify-between px-1 text-xs text-slate-400">
            <span>{count} total</span>
            <div className="flex items-center gap-2">
              <Button size="sm" variant="ghost" disabled={page <= 1} onClick={() => setPage((p) => p - 1)} aria-label="Previous page"><ChevronLeft className="h-3.5 w-3.5" /></Button>
              <span>{page} / {pages}</span>
              <Button size="sm" variant="ghost" disabled={page >= pages} onClick={() => setPage((p) => p + 1)} aria-label="Next page"><ChevronRight className="h-3.5 w-3.5" /></Button>
            </div>
          </div>
        )}

      <Drawer
        open={!!editing}
        onClose={cancel}
        title={editing?.id ? `Edit · ${rowTitle(editing)}` : `New ${one}`}
        width="max-w-2xl"
        footer={
          <>
            {editing?.id && canDelete && <Button variant="danger" className="mr-auto" onClick={() => setDeleting(editing)}><Trash2 className="h-4 w-4" /> Delete</Button>}
            <Button variant="ghost" onClick={cancel}>Cancel</Button>
            <Button type="submit" form={formId} loading={save.isPending}>Save</Button>
          </>
        }
      >
        <form id={formId} onSubmit={submit}>
          <FormFields fields={formFields} values={values} setValues={setValues} errors={errors} />
          {formExtra?.(values)}
        </form>
        {editing?.id && drawerExtra?.(editing, close)}
      </Drawer>

      <Confirm
        open={!!deleting}
        onClose={() => setDeleting(null)}
        onConfirm={() => del.mutate(deleting)}
        loading={del.isPending}
        body={<>{`"${deleting && rowTitle(deleting)}" will be removed. This can't be undone.`}{deleting && deleteNote?.(deleting) && <span className="mt-2 block">{deleteNote(deleting)}</span>}</>}
      />
    </div>
  );
}

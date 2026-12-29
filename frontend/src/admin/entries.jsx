import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { FolderPlus, Plus } from "lucide-react";
import { adminApi } from "../lib/api";
import { isoDay } from "../lib/utils";
import { FormFields, useClientOptions } from "./Form";
import { METHODS, SaveDrawer, useAccountField } from "./money";
import { PROJECT_KIND } from "./projectFields";
import { Confirm, useToast } from "./ui";

export const CATEGORIES = [["salary", "Salaries"], ["rent", "Rent & bills"], ["software", "Software & hosting"], ["equipment", "Equipment"], ["travel", "Travel"], ["marketing", "Marketing"], ["tax", "Taxes & fees"], ["other", "Other"]];

const NEW_PROJECT = [
  { name: "name", label: "Project name", required: true, span: 2 },
  { name: "kind", label: "Type", type: "select", options: PROJECT_KIND },
  { name: "client", label: "Client", type: "client", hidden: (v) => v.kind === "product", help: "You can add the client later" },
];

export const useProjectOptions = () =>
  useQuery({ queryKey: ["admin", "projects", "options"], queryFn: () => adminApi("/projects/", { params: { page_size: 500, ordering: "name" } }).then((r) => r.results), staleTime: 60_000 });

/** Where income came from, or with `owes` who still has to pay. The value is one of { project }, { client }, { source } or { new_project }; `typing` marks a source being typed in. */
export function OriginInput({ value, onChange, owes }) {
  const { data: projects = [] } = useProjectOptions();
  const { data: clients = [] } = useClientOptions();
  const { data: known = [] } = useQuery({ queryKey: ["admin", "payments", "sources"], queryFn: () => adminApi("/payments/sources/"), staleTime: 60_000 });
  const v = value || {};
  const back = <button type="button" onClick={() => onChange(null)} className="min-h-9 text-sm text-cyan hover:underline">Choose from the list instead</button>;
  if (v.new_project) return (
    <div className="rounded-xl border border-line-strong bg-white/[0.03] p-4">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-x-4 gap-y-1"><p className="text-xs text-slate-400">It is added to the Projects page too.</p>{back}</div>
      <FormFields fields={owes ? NEW_PROJECT.filter((f) => f.name !== "kind") : NEW_PROJECT} values={v.new_project} setValues={(fn) => onChange({ new_project: fn(v.new_project) })} />
    </div>
  );
  if (v.typing) return (
    <div>
      <input className="input" autoFocus required maxLength={160} aria-label={owes ? "Name" : "New source"} placeholder={owes ? "Name of the person or company" : "Workshop, commission, bank interest…"} value={v.source} onChange={(e) => onChange({ source: e.target.value, typing: true })} />
      {back}
    </div>
  );
  const [kind, id] = Object.entries(v).find(([, x]) => x) || [];
  const options = (key, rows) => rows.map(([x, label]) => <option key={x} value={`${key}:${x}`}>{label}</option>);
  const pick = (text) => {
    const at = text.indexOf(":"), key = text.slice(0, at), x = text.slice(at + 1);
    onChange(text ? { [key]: key === "source" ? x : Number(x) } : null);
  };
  const sources = kind === "source" && !known.includes(id) ? [id, ...known] : known;
  const group = (label, key, rows) => rows.length > 0 && <optgroup label={label}>{options(key, rows)}</optgroup>;
  const work = (k) => projects.filter((p) => p.kind === k).map((p) => [p.id, `${p.name} (${p.code})`]);
  const button = "btn-ghost shrink-0 px-3 py-2 text-sm";
  return (
    <div className="flex flex-wrap gap-2">
      <select className="input min-w-0 flex-1 basis-56" required aria-label={owes ? "Who has to pay" : "Where it came from"} value={kind ? `${kind}:${id}` : ""} onChange={(e) => pick(e.target.value)}>
        <option value="">{owes ? "Choose a project or client" : "Choose a project, client or source"}</option>
        {group("Client projects", "project", work("client"))}
        {!owes && group("Our products", "project", work("product"))}
        {group("Clients", "client", clients.map((c) => [c.id, c.company || c.name]))}
        {group(owes ? "Others" : "Other sources", "source", sources.map((s) => [s, s]))}
      </select>
      <button type="button" className={button} onClick={() => onChange({ new_project: { name: "", kind: "client", client: null } })}><FolderPlus className="h-4 w-4" /> New project</button>
      <button type="button" className={button} onClick={() => onChange({ source: "", typing: true })}><Plus className="h-4 w-4" /> {owes ? "Someone else" : "New source"}</button>
    </div>
  );
}

export function useIncomeFields() {
  const account = useAccountField("Received in");
  return [
    { name: "origin", label: "Where it came from", type: "custom", Input: OriginInput, required: true, span: 2, hidden: (v) => !!(v.invoice || v.receivable) },
    { name: "amount", label: "Amount (₹)", type: "number", required: true, min: 0.01, step: "0.01" },
    { name: "paid_on", label: "Received on", type: "date", required: true, max: isoDay() },
    { name: "method", label: "Paid by", type: "select", options: METHODS },
    { name: "reference", label: "Reference", placeholder: "UTR, UPI or cheque number" },
    ...account,
    { name: "notes", label: "Notes", type: "textarea", span: 2, rows: 2 },
  ];
}
export const newIncome = () => ({ paid_on: isoDay(), method: "bank" });
/** `origin` is spread out for the API, which works out the rest. Income for an invoice or an amount to collect keeps where it came from. */
export const incomePayload = ({ origin, ...body }, row) => {
  if (row?.invoice || row?.receivable) return body;
  const { typing, ...from } = origin || {};
  return { ...body, project: null, client: null, source: "", ...from };
};

export function useExpenseFields() {
  const account = useAccountField("Paid from");
  return [
    { name: "title", label: "What for", required: true, span: 2, placeholder: "Office rent, laptop…" },
    { name: "amount", label: "Amount (₹)", type: "number", required: true, min: 0.01, step: "0.01" },
    { name: "spent_on", label: "Date", type: "date", required: true, max: isoDay() },
    { name: "category", label: "Type", type: "select", options: CATEGORIES },
    { name: "paid_to", label: "Paid to" },
    ...account,
    { name: "notes", label: "Notes", type: "textarea", span: 2, rows: 2 },
  ];
}
export const newExpense = () => ({ spent_on: isoDay(), category: "other" });

/** Add income or an expense, or change the one with this `id`, from any page. */
function EntryDrawer({ endpoint, id, open, onClose, start, title, ...rest }) {
  const { data } = useQuery({ queryKey: ["admin", endpoint, id], queryFn: () => adminApi(`/${endpoint}/${id}/`), enabled: open && !!id });
  return <SaveDrawer open={open} onClose={onClose} title={`${id ? "Edit" : "New"} ${title}`} start={id ? data : start} path={id ? `/${endpoint}/${id}/` : `/${endpoint}/`} method={id ? "PATCH" : "POST"} saved={id ? "Saved" : "Added"} {...rest} />;
}
export function IncomeDrawer({ preset, ...props }) {
  const start = { ...newIncome(), ...preset };
  return <EntryDrawer endpoint="payments" title="income" fields={useIncomeFields()} start={start} toPayload={incomePayload} {...props} />;
}
export function ExpenseDrawer({ preset, ...props }) {
  const start = { ...newExpense(), ...preset };
  return <EntryDrawer endpoint="expenses" title="expense" fields={useExpenseFields()} start={start} {...props} />;
}

/** Said before income is deleted. */
export const incomeNote = (r) => (r.invoice ? `Invoice ${r.invoice_number} will count as unpaid by this amount again.` : r.project || r.receivable ? "If it was part of an amount to collect, that amount is pending again." : "");

/** Asks first, then deletes `row` from an endpoint. Open while `row` is set. */
export function DeleteRow({ row, endpoint, name, note, onClose, onDeleted }) {
  const qc = useQueryClient();
  const toast = useToast();
  const [last, setLast] = useState(row); // keeps the text while the box closes
  if (row && row !== last) setLast(row);
  const del = useMutation({
    mutationFn: () => adminApi(`/${endpoint}/${row.id}/`, { method: "DELETE" }),
    // when the page itself closes, the next one loads what it needs
    onSuccess: () => { toast("Deleted"); onClose(); onDeleted?.(); qc.invalidateQueries({ queryKey: ["admin"], refetchType: onDeleted ? "none" : "active" }); },
    onError: (e) => toast(e.message, "error"),
  });
  return <Confirm open={!!row} onClose={onClose} onConfirm={() => del.mutate()} loading={del.isPending} body={last && <>{`"${name(last)}" will be removed. This can't be undone.`}{note?.(last) && <span className="mt-2 block">{note(last)}</span>}</>} />;
}

import { useState } from "react";
import { Link } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { CheckCircle2, Clock3, HandCoins, Pencil, Plus, Search, Trash2, Wallet } from "lucide-react";
import { adminApi } from "../lib/api";
import { useAuth } from "../lib/auth";
import { cn, daysUntil, formatDate, money, price } from "../lib/utils";
import { DeleteRow, IncomeDrawer, OriginInput, useProjectOptions } from "./entries";
import { LoadFailed, PayDrawer, SaveDrawer } from "./money";
import { Badge, Button, Confirm, Empty, Progress, RowsLoading, Segmented, StatCard, useToast } from "./ui";

/** Project budgets, invoices without a project budget and amounts typed in: what clients have to pay, each counted once. */
export const useOutstanding = () => useQuery({ queryKey: ["admin", "outstanding"], queryFn: () => adminApi("/outstanding/") });

const KIND = { project: "Project budget", invoice: "Invoice", entry: "Added by you" };
const Owes = (props) => <OriginInput {...props} owes />;

function DueDate({ row }) {
  if (!row.due_on) return <span>No due date</span>;
  const days = daysUntil(row.due_on);
  return (
    <span className={cn(row.overdue && "text-rose")}>
      Due {formatDate(row.due_on)}{row.pending > 0 && (days < 0 ? ` · ${-days} ${days === -1 ? "day" : "days"} late` : days === 0 ? " · today" : "")}
    </span>
  );
}

/** Add an amount to collect, or change a row's total and due date. For a project that is its own budget and payment date. */
function AmountDrawer({ open, row, onClose }) {
  const { user } = useAuth();
  const { data: projects = [] } = useProjectOptions();
  const project = (v) => !!(v.origin?.project || v.origin?.new_project);
  const start = row
    ? { origin: row.kind === "project" ? { project: row.id } : row.origin, title: row.name, amount: row.budget ?? row.total, due_on: row.due_on, notes: row.notes }
    : {};
  const fields = [
    { name: "origin", label: "Who has to pay", type: "custom", Input: Owes, required: true, span: 2, hidden: () => row?.kind === "project",
      also: (v, now) => { const p = v?.project && projects.find((x) => x.id === v.project); return p ? { amount: Number(p.budget) || now.amount, due_on: p.payment_due_on || p.due_date || now.due_on } : {}; } },
    { name: "title", label: "What for", required: true, span: 2, placeholder: "Website balance, yearly support…", hidden: project },
    { name: "amount", label: "Total amount (₹)", type: "number", required: true, min: 0.01, step: "0.01", help: "The full amount. Record what is already paid afterwards." },
    { name: "due_on", label: "Payment due", type: "date" },
    { name: "notes", label: "Notes", type: "textarea", span: 2, rows: 2, hidden: project },
  ];
  const send = ({ origin, title, amount, due_on, notes }) => {
    const due = due_on || null, budget = { budget: amount, payment_due_on: due };
    if (origin.project) return adminApi(`/projects/${origin.project}/`, { method: "PATCH", body: budget });
    if (origin.new_project) return adminApi("/projects/", { method: "POST", body: { ...origin.new_project, ...budget, status: "active", manager: user.id } });
    const body = { client: origin.client || null, source: origin.source || "", title, amount, due_on: due, notes };
    return adminApi(row ? `/receivables/${row.id}/` : "/receivables/", { method: row ? "PATCH" : "POST", body });
  };
  return (
    <SaveDrawer open={open} onClose={onClose} title={row ? `Edit ${row.name}` : "New amount to collect"} fields={fields} start={start} send={send} saved={row ? "Saved" : "Added"}
      intro={row?.kind === "project" ? "This is the project's budget, so it changes on the Projects page too." : !row && "For a project, the amount becomes its budget. Invoices you sent are listed by themselves."} />
  );
}

/** Everything that can be done with a row: opened with `act(name, row)`, shown by `dialogs`. */
function useActions() {
  const qc = useQueryClient();
  const toast = useToast();
  const [on, setOn] = useState({}); // { name, row }
  const { name, row } = on;
  const close = () => setOn(({ row }) => ({ row }));
  const clear = useMutation({
    mutationFn: () => adminApi(`/projects/${row.id}/`, { method: "PATCH", body: { budget: null, payment_due_on: null } }),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["admin"] }); toast("Removed"); close(); },
    onError: (e) => toast(e.message, "error"),
  });
  const pay = name === "pay";
  const bill = row?.invoices[0]; // the most urgent unpaid invoice takes the payment, so it doesn't stay open
  const preset = row && !bill && { amount: row.pending, ...(row.kind === "project" ? { origin: { project: row.id } } : { origin: row.origin, receivable: row.id }) };
  const dialogs = (
    <>
      <AmountDrawer open={name === "add" || name === "edit"} row={name === "edit" ? row : undefined} onClose={close} />
      <PayDrawer invoice={pay && bill ? bill : null} onClose={close} />
      <IncomeDrawer open={pay && !bill} preset={preset} onClose={close} />
      <DeleteRow row={name === "remove" && row.kind === "entry" ? row : null} endpoint="receivables" name={(r) => r.name} onClose={close}
        note={(r) => r.received > 0 && `The ${price(r.received)} you received stays in Income.`} />
      <Confirm open={name === "remove" && row.kind === "project"} onClose={close} onConfirm={() => clear.mutate()} loading={clear.isPending} confirmLabel="Remove"
        body={row && `The budget of "${row.name}" is cleared, so it is no longer listed here. The project, its invoices and its income stay.`} />
    </>
  );
  return [(name, row) => setOn({ name, row }), dialogs];
}

const address = (r) => (r.kind === "project" ? `/admin/projects/${r.id}` : r.kind === "invoice" ? `/admin/invoices/${r.id}` : null);
function Name({ row, className }) {
  const to = address(row);
  return to ? <Link to={to} className={cn("block hover:underline", className)}>{row.name}</Link> : <span className={cn("block", className)}>{row.name}</span>;
}

/** The overview's short version: three totals and the most urgent amounts. */
export function ToCollect({ data: d }) {
  const [act, dialogs] = useActions();
  const rows = d.rows.filter((r) => r.pending > 0);
  return (
    <>
      <dl className="grid grid-cols-3 gap-3">
        {[["Total", d.total], ["Received", d.received], ["Pending", d.pending]].map(([k, v], i) => (
          <div key={k} className={cn("min-w-0", i && "border-l border-line pl-3")}><dt className="text-xs text-slate-400">{k}</dt><dd className="mt-1 break-words text-sm font-semibold text-white sm:text-xl">{money(v)}</dd></div>
        ))}
      </dl>
      {d.overdue.count > 0 && <p className="mt-4 rounded-xl bg-rose/10 px-3 py-2 text-sm text-rose">{price(d.overdue.amount)} is past its due date</p>}
      {rows.length > 0 ? (
        <ul className="rows-in mt-4 divide-y divide-line">
          {rows.slice(0, 5).map((r) => (
            <li key={r.key} className="flex flex-wrap items-center gap-x-4 gap-y-2 py-3 last:pb-0">
              <div className="min-w-0 flex-1 basis-40">
                <Name row={r} className="truncate text-sm font-medium text-white" />
                {r.client_name && <span className="block truncate text-xs text-slate-500">{r.client_name}</span>}
                <span className="block text-xs text-slate-400"><DueDate row={r} /></span>
              </div>
              <span className="text-sm font-semibold tabular-nums text-white">{price(r.pending)}</span>
              <Button size="sm" variant="ghost" className="min-h-9" onClick={() => act("pay", r)}>Record payment</Button>
            </li>
          ))}
        </ul>
      ) : <p className="mt-6 text-sm text-slate-500">Nothing is pending. Give a client project a budget, send an invoice or add an amount.</p>}
      <Button variant="ghost" className="mt-4" onClick={() => act("add")}><Plus className="h-4 w-4" /> Add amount</Button>
      {dialogs}
    </>
  );
}

const Amount = ({ label, children, strong }) => (
  <div className="min-w-0"><dt className="text-xs text-slate-500">{label}</dt><dd className={cn("mt-0.5 break-words text-sm tabular-nums sm:text-base", strong ? "font-semibold text-white" : "text-slate-300")}>{children}</dd></div>
);

export default function Outstanding() {
  const { data: d, isError, refetch } = useOutstanding();
  const [show, setShow] = useState("all");
  const [search, setSearch] = useState("");
  const [act, dialogs] = useActions();
  if (!d) return isError ? <LoadFailed retry={refetch} /> : <div className="card"><RowsLoading /></div>;
  const words = search.trim().toLowerCase();
  const rows = d.rows.filter((r) => (show === "all" || (show === "pending") === r.pending > 0) && `${r.name} ${r.client_name} ${r.code || ""}`.toLowerCase().includes(words));
  const icon = "rounded-lg p-2 text-slate-400 transition";
  return (
    <div>
      <div className="mb-5 grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-3">
        <div className="col-span-2 lg:col-span-1"><StatCard icon={Wallet} label="Total amount" value={money(d.total)} hint={`${d.rows.length} ${d.rows.length === 1 ? "entry" : "entries"}`} tone="#6366F1" /></div>
        <StatCard icon={HandCoins} label="Received" value={money(d.received)} hint={d.total > 0 ? `${Math.round((d.received / d.total) * 100)}% of the total` : undefined} tone="#059669" delay={0.07} />
        <StatCard icon={Clock3} label="Pending" value={money(d.pending)} hint={d.overdue.count ? `${money(d.overdue.amount)} is late` : "Nothing is late"} tone={d.overdue.count ? "#EF4444" : "#F59E0B"} delay={0.14} />
      </div>
      <div className="mb-4 flex flex-wrap gap-2">
        <div className="relative min-w-[220px] flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
          <input className="input min-h-10 pl-9" aria-label="Search outstanding amounts" placeholder="Search…" value={search} onChange={(e) => setSearch(e.target.value)} />
        </div>
        <Segmented label="Show" value={show} onChange={setShow} options={[["all", "All"], ["pending", "Pending"], ["paid", "Paid"]]} />
        <Button onClick={() => act("add")}><Plus className="h-4 w-4" /> Add amount</Button>
      </div>
      {rows.length === 0 ? (
        <Empty icon={CheckCircle2} title={d.rows.length ? "No matches" : "Nothing to collect yet"}>{!d.rows.length && "Client projects with a budget and invoices you sent are listed here by themselves. You can add any other amount."}</Empty>
      ) : (
        <ul className="rows-in card divide-y divide-line">
          {rows.map((r) => (
            <li key={r.key} className="grid gap-x-6 gap-y-3 p-4 sm:px-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)_auto] lg:items-center">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                  <Name row={r} className="min-w-0 break-words font-medium text-white" />
                  <Badge tone={r.overdue ? "red" : r.pending > 0 ? "amber" : "green"}>{r.overdue ? "Late" : r.pending > 0 ? "Pending" : "Paid"}</Badge>
                </div>
                <p className="mt-1 truncate text-xs text-slate-500">{[r.client_name, KIND[r.kind], r.code].filter(Boolean).join(" · ")}</p>
                <p className="mt-0.5 text-xs text-slate-400"><DueDate row={r} /></p>
              </div>
              <div className="min-w-0">
                <dl className="grid grid-cols-3 gap-3">
                  <Amount label="Total">{price(r.total)}</Amount><Amount label="Received">{price(r.received)}</Amount><Amount label="Pending" strong>{price(r.pending)}</Amount>
                </dl>
                <Progress className="mt-2" value={Math.min(100, (r.received / r.total) * 100 || 0)} color="var(--accent)" />
              </div>
              <div className="flex flex-wrap items-center gap-1 lg:w-56 lg:justify-end">
                {r.pending > 0 && <Button size="sm" variant="ghost" className="mr-1 min-h-9" onClick={() => act("pay", r)}>Record payment</Button>}
                {r.kind !== "invoice" && <>
                  <button type="button" className={cn(icon, "hover:bg-white/5 hover:text-white")} aria-label={`Edit ${r.name}`} onClick={() => act("edit", r)}><Pencil className="h-4 w-4" /></button>
                  <button type="button" className={cn(icon, "hover:bg-rose/10 hover:text-rose")} aria-label={`Remove ${r.name}`} onClick={() => act("remove", r)}><Trash2 className="h-4 w-4" /></button>
                </>}
              </div>
            </li>
          ))}
        </ul>
      )}
      {dialogs}
    </div>
  );
}

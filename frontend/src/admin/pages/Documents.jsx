import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { AlarmClock, FileClock, HandCoins, Landmark, Wallet } from "lucide-react";
import { cn, formatDate, isoDay, money, price } from "../../lib/utils";
import { BillTotal, filledLines } from "../BillLines";
import { useProjectOptions } from "../entries";
import { DetailsDrawer, LoadFailed, SendToClients, useAccounting, useBillingSettings, whenDue } from "../money";
import ResourcePage from "../ResourcePage";
import { Badge, Button, RowsLoading, StatCard, StatusBadge } from "../ui";

const QUOTE_STATUS = [["draft", "Draft"], ["sent", "Sent"], ["accepted", "Won"], ["declined", "Lost"]];
const KINDS = {
  quotations: {
    title: "Quotations", subtitle: "Prices you offer clients and new customers. A won quotation goes to Invoices with the same amount.",
    filter: { name: "status", label: "Status", options: QUOTE_STATUS },
    empty: "Write one to offer a client or a new customer a price.",
  },
  invoices: {
    title: "Invoices", subtitle: "What clients owe you. Paid and overdue are worked out from the payments and the due date.",
    filter: { name: "state", label: "Status", options: [["draft", "Draft"], ["open", "Unpaid"], ["partly_paid", "Partly paid"], ["overdue", "Overdue"], ["paid", "Paid"], ["cancelled", "Cancelled"]] },
    empty: "Create one here, or set a quotation to Won and it shows up here.",
  },
};

function InvoiceTotals() {
  const { data: a } = useAccounting();
  if (!a) return null;
  const invoices = (n) => `${n} ${n === 1 ? "invoice" : "invoices"}`;
  return (
    <div className="mb-5 grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
      <StatCard icon={FileClock} label="Ready to send" value={money(a.drafts.amount)} hint={`${invoices(a.drafts.count)}, won quotations included`} tone="#6366F1" />
      <StatCard icon={HandCoins} label="Still to collect" value={money(a.owed.amount)} hint={`${invoices(a.owed.count)} sent and unpaid`} tone="#F59E0B" delay={0.07} />
      <StatCard icon={AlarmClock} label="Overdue" value={money(a.overdue.amount)} hint={a.overdue.count ? `${a.overdue.count} past the due date` : "Nothing is late"} tone={a.overdue.count ? "#EF4444" : "#10B981"} delay={0.14} />
      <StatCard icon={Wallet} label="Received this month" value={money(a.month.amount)} hint={`${money(a.month.before)} last month`} tone="#10B981" delay={0.21} />
    </div>
  );
}

function Documents({ kind }) {
  const k = KINDS[kind];
  const navigate = useNavigate();
  const settings = useBillingSettings();
  const [details, setDetails] = useState(false);
  const { data: projects = [] } = useProjectOptions();
  if (settings.isError) return <LoadFailed retry={settings.refetch} />;
  if (!settings.data) return <div className="card"><RowsLoading /></div>; // a new form starts from these
  const s = settings.data;
  const invoice = kind === "invoices";
  return (
    <>
    <ResourcePage
      extraActions={<Button variant="ghost" onClick={() => setDetails(true)}><Landmark className="h-4 w-4" /> Bank and GST details</Button>}
      intro={invoice && <InvoiceTotals />}
      title={k.title} subtitle={k.subtitle} endpoint={kind} empty={k.empty} drafts={!invoice}
      {...(invoice && { createAt: "/admin/invoices/new", editElsewhere: (r) => { navigate(`/admin/invoices/${r.id}/edit`); return true; } })}
      rowTitle={(r) => r.number} filters={[k.filter]}
      onOpen={(r) => navigate(`/admin/${kind}/${r.id}`)}
      onDone={(row) => row && navigate(`/admin/${kind}/${row.id}`)}
      defaults={{ status: "draft", issued_on: isoDay(), valid_until: isoDay(30), items: [], gst_rate: s.gst_rate, gst_type: "local", notes: s.quotation_terms }}
      toPayload={(v) => ({ ...v, items: filledLines(v.items), discount: v.discount || "0", gst_rate: v.gst_rate || "0" })}
      formExtra={(values) => <BillTotal values={values} />}
      fields={invoice ? [] : [
        { name: "client", label: "Client", type: "client", required: true, span: 2, prospects: true, newCustomer: true, hidden: (v) => !!v.customer },
        { name: "customer", label: "New customer", type: "customer", span: 2, hidden: (v) => !v.customer },
        { name: "issued_on", label: "Date", type: "date", required: true },
        { name: "valid_until", label: "Valid until", type: "date" },
        { name: "items", label: "Lines", type: "bill", span: 2 },
        { name: "discount", label: "Discount (₹)", type: "number", min: 0, step: "0.01", placeholder: "0" },
        { name: "gst_rate", label: "GST (%)", type: "number", min: 0, step: "0.01", placeholder: "0", help: "0 for no GST" },
        { name: "gst_type", label: "Kind of GST", type: "select", hidden: (v) => !Number(v.gst_rate), options: [["local", "CGST + SGST (same state)"], ["interstate", "IGST (another state)"]] },
        { name: "status", label: "Status", type: "select", options: QUOTE_STATUS, help: "Won puts it in Invoices" },
        { name: "project", label: "Project", type: "select", numeric: true, allowEmpty: true, options: projects.map((p) => [p.id, `${p.code} · ${p.name}`]) },
        { name: "number", label: "Number", placeholder: "Given automatically", help: "Leave empty to use the next number" },
        { name: "notes", label: "Terms or notes", type: "textarea", span: 2, rows: 3, help: "Printed at the bottom" },
      ]}
      columns={[
        { key: "number", label: "Number", render: (r) => <div className="min-w-0"><div className="font-medium text-white">{r.number}</div><div className="truncate text-xs text-slate-500">{[r.client_name, r.quotation_number].filter(Boolean).join(" · ")}</div></div> },
        { key: "issued_on", label: "Date", className: "whitespace-nowrap", render: (r) => formatDate(r.issued_on) },
        invoice
          ? { key: "due_on", label: "Due", className: "whitespace-nowrap", render: (r) => ["sent", "partly_paid", "overdue"].includes(r.state) ? <span className={cn(r.state === "overdue" && "text-rose")}>{whenDue(r.due_on)}</span> : formatDate(r.due_on) }
          : { key: "valid_until", label: "Valid until", className: "whitespace-nowrap", render: (r) => formatDate(r.valid_until) },
        { key: "total", label: "Total", className: "tabular-nums", render: (r) => price(r.total) },
        ...(invoice ? [{ key: "balance", label: "Left to pay", className: "tabular-nums", render: (r) => (["draft", "cancelled"].includes(r.state) ? "—" : price(r.balance)) }] : []),
        { key: "state", label: "Status", render: (r) => <StatusBadge value={r.state} /> },
        ...(invoice ? [] : [{ key: "client", label: "Customer", className: "whitespace-nowrap", render: (r) => (r.client_detail.is_prospect ? <SendToClients id={r.client} name={r.client_name} size="sm" /> : <Badge>Client</Badge>) }]),
      ]}
    />
    <DetailsDrawer open={details} onClose={() => setDetails(false)} />
    </>
  );
}

export const Quotations = () => <Documents kind="quotations" />;
export const Invoices = () => <Documents kind="invoices" />;

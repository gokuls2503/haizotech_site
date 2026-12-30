import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { AlarmClock, FileClock, HandCoins, Landmark, Wallet } from "lucide-react";
import { cn, formatDate, money, price } from "../../lib/utils";
import { DetailsDrawer, SendToClients, useAccounting, whenDue } from "../money";
import { KINDS as WORDING } from "../quoteKinds";
import ResourcePage from "../ResourcePage";
import { Badge, Button, StatCard, StatusBadge } from "../ui";

const QUOTE_STATUS = [["draft", "Draft"], ["sent", "Sent"], ["accepted", "Won"], ["declined", "Lost"]];
const KINDS = {
  quotations: {
    title: "Quotations", subtitle: "Prices you offer clients and new customers. A won quotation goes to Invoices with the same amount.",
    filters: [{ name: "status", label: "Status", options: QUOTE_STATUS }, { name: "kind", label: "Kind", options: Object.entries(WORDING).map(([key, w]) => [key, w.label]) }],
    empty: "Write one to offer a client or a new customer a price.",
  },
  invoices: {
    title: "Invoices", subtitle: "What clients owe you. Paid and overdue are worked out from the payments and the due date.",
    filters: [{ name: "state", label: "Status", options: [["draft", "Draft"], ["open", "Unpaid"], ["partly_paid", "Partly paid"], ["overdue", "Overdue"], ["paid", "Paid"], ["cancelled", "Cancelled"]] }],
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
  const [details, setDetails] = useState(false);
  const invoice = kind === "invoices";
  return (
    <>
    <ResourcePage
      extraActions={<Button variant="ghost" onClick={() => setDetails(true)}><Landmark className="h-4 w-4" /> Bank and GST details</Button>}
      intro={invoice && <InvoiceTotals />}
      title={k.title} subtitle={k.subtitle} endpoint={kind} empty={k.empty}
      createAt={`/admin/${kind}/new`} editElsewhere={(r) => { navigate(`/admin/${kind}/${r.id}/edit`); return true; }}
      rowTitle={(r) => r.number} filters={k.filters}
      onOpen={(r) => navigate(`/admin/${kind}/${r.id}`)}
      columns={[
        { key: "number", label: "Number", render: (r) => <div className="min-w-0"><div className="font-medium text-white">{r.number}</div><div className="truncate text-xs text-slate-500">{[r.client_name, r.quotation_number, r.kind_label].filter(Boolean).join(" · ")}</div></div> },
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

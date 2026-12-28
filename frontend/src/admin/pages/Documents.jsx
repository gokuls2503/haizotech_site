import { useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { adminApi } from "../../lib/api";
import { cn, formatDate, isoDay, price } from "../../lib/utils";
import { BillTotal, filledLines } from "../BillLines";
import { LoadFailed, useBillingSettings, whenDue } from "../money";
import ResourcePage from "../ResourcePage";
import { RowsLoading, StatusBadge } from "../ui";

const KINDS = {
  quotations: {
    title: "Quotations", subtitle: "Prices you offer a client. An accepted one becomes an invoice in one click.",
    end: { name: "valid_until", label: "Valid until" }, terms: "quotation_terms",
    status: [["draft", "Draft"], ["sent", "Sent"], ["accepted", "Accepted"], ["declined", "Declined"]],
    filter: { name: "status", label: "Status", options: [["draft", "Draft"], ["sent", "Sent"], ["accepted", "Accepted"], ["declined", "Declined"]] },
    empty: "Write one to offer a client a price.",
  },
  invoices: {
    title: "Invoices", subtitle: "What clients owe you. Paid and overdue are worked out from the payments and the due date.",
    end: { name: "due_on", label: "Due on" }, terms: "invoice_terms",
    status: [["draft", "Draft"], ["sent", "Sent"], ["cancelled", "Cancelled"]],
    filter: { name: "state", label: "Status", options: [["draft", "Draft"], ["open", "Unpaid"], ["partly_paid", "Partly paid"], ["overdue", "Overdue"], ["paid", "Paid"], ["cancelled", "Cancelled"]] },
    empty: "Create one here, or turn an accepted quotation into an invoice.",
  },
};

function Documents({ kind }) {
  const k = KINDS[kind];
  const navigate = useNavigate();
  const settings = useBillingSettings();
  const { data: projects = [] } = useQuery({
    queryKey: ["admin", "projects", "options"], staleTime: 60_000,
    queryFn: () => adminApi("/projects/", { params: { page_size: 500 } }).then((r) => r.results.map((p) => [p.id, `${p.code} · ${p.name}`])),
  });
  if (settings.isError) return <LoadFailed retry={settings.refetch} />;
  if (!settings.data) return <div className="card"><RowsLoading /></div>; // a new form starts from these
  const s = settings.data;
  const invoice = kind === "invoices";
  return (
    <ResourcePage
      title={k.title} subtitle={k.subtitle} endpoint={kind} empty={k.empty} drafts
      rowTitle={(r) => r.number} filters={[k.filter]}
      onOpen={(r) => navigate(`/admin/${kind}/${r.id}`)}
      onDone={(row) => row && navigate(`/admin/${kind}/${row.id}`)}
      defaults={{ status: "draft", issued_on: isoDay(), [k.end.name]: isoDay(invoice ? s.payment_days : 30), items: [], gst_rate: s.gst_rate, gst_type: "local", notes: s[k.terms] }}
      toPayload={(v) => ({ ...v, items: filledLines(v.items), discount: v.discount || "0", gst_rate: v.gst_rate || "0" })}
      formExtra={(values) => <BillTotal values={values} />}
      fields={[
        { name: "client", label: "Client", type: "client", required: true, span: 2 },
        { name: "issued_on", label: "Date", type: "date", required: true },
        { ...k.end, type: "date" },
        { name: "items", label: "Lines", type: "bill", span: 2 },
        { name: "discount", label: "Discount (₹)", type: "number", min: 0, step: "0.01", placeholder: "0" },
        { name: "gst_rate", label: "GST (%)", type: "number", min: 0, step: "0.01", placeholder: "0", help: "0 for no GST" },
        { name: "gst_type", label: "Kind of GST", type: "select", hidden: (v) => !Number(v.gst_rate), options: [["local", "CGST + SGST (same state)"], ["interstate", "IGST (another state)"]] },
        { name: "status", label: "Status", type: "select", options: k.status },
        { name: "project", label: "Project", type: "select", numeric: true, allowEmpty: true, options: projects },
        { name: "number", label: "Number", placeholder: "Given automatically", help: "Leave empty to use the next number" },
        { name: "notes", label: "Terms or notes", type: "textarea", span: 2, rows: 3, help: "Printed at the bottom" },
      ]}
      columns={[
        { key: "number", label: "Number", render: (r) => <div className="min-w-0"><div className="font-medium text-white">{r.number}</div><div className="truncate text-xs text-slate-500">{r.client_name}</div></div> },
        { key: "issued_on", label: "Date", className: "whitespace-nowrap", render: (r) => formatDate(r.issued_on) },
        invoice
          ? { key: "due_on", label: "Due", className: "whitespace-nowrap", render: (r) => ["sent", "partly_paid", "overdue"].includes(r.state) ? <span className={cn(r.state === "overdue" && "text-rose")}>{whenDue(r.due_on)}</span> : formatDate(r.due_on) }
          : { key: "valid_until", label: "Valid until", className: "whitespace-nowrap", render: (r) => formatDate(r.valid_until) },
        { key: "total", label: "Total", className: "tabular-nums", render: (r) => price(r.total) },
        ...(invoice ? [{ key: "balance", label: "Left to pay", className: "tabular-nums", render: (r) => (["draft", "cancelled"].includes(r.state) ? "—" : price(r.balance)) }] : []),
        { key: "state", label: "Status", render: (r) => <StatusBadge value={r.state} /> },
      ]}
    />
  );
}

export const Quotations = () => <Documents kind="quotations" />;
export const Invoices = () => <Documents kind="invoices" />;

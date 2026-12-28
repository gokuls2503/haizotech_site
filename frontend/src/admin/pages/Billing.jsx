import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { AlarmClock, HandCoins, Wallet } from "lucide-react";
import { adminApi } from "../../lib/api";
import { formatDate, isoDay, money, price } from "../../lib/utils";
import { FormFields } from "../Form";
import { LoadFailed, METHODS, ToCollect, useAccounting, useBillingSettings } from "../money";
import ResourcePage from "../ResourcePage";
import { Badge, Button, PageTitle, RowsLoading, StatCard, Tabs, useToast } from "../ui";

function Payments() {
  const { data: a } = useAccounting();
  const { data: open = [] } = useQuery({
    queryKey: ["admin", "invoices", "open"],
    queryFn: () => adminApi("/invoices/", { params: { state: "open", ordering: "due_on", page_size: 500 } }).then((r) => r.results),
  });
  const saved = (v) => !!v.id;
  return (
    <>
      {a && (
        <>
          <div className="mb-4 grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 [&>:first-child]:col-span-2 sm:[&>:first-child]:col-span-1">
            <StatCard icon={Wallet} label="Received this month" value={money(a.month.amount)} hint={`${money(a.month.before)} last month`} tone="#10B981" />
            <StatCard icon={HandCoins} label="Still to collect" value={money(a.owed.amount)} hint={`${a.owed.count} unpaid ${a.owed.count === 1 ? "invoice" : "invoices"}`} tone="#F59E0B" delay={0.07} />
            <StatCard icon={AlarmClock} label="Overdue" value={money(a.overdue.amount)} hint={a.overdue.count ? `${a.overdue.count} past the due date` : "Nothing is late"} tone={a.overdue.count ? "#EF4444" : "#10B981"} delay={0.14} />
          </div>
          {a.to_collect.length > 0 && (
            <section className="card rise-in mb-6 p-4 sm:p-5">
              <div className="mb-4 flex items-center justify-between gap-3"><h2 className="font-semibold">Waiting for payment</h2>{a.owed.count > a.to_collect.length && <Link to="/admin/invoices" className="text-xs text-cyan">All {a.owed.count}</Link>}</div>
              <ToCollect invoices={a.to_collect} />
            </section>
          )}
        </>
      )}
      <ResourcePage
        embedded drafts title="Payments" endpoint="payments" rowTitle={(r) => r.number}
        defaults={{ paid_on: isoDay(), method: "bank" }}
        filters={[{ name: "method", label: "Paid by", options: METHODS }]}
        fields={[
          {
            name: "invoice", label: "Invoice", type: "select", numeric: true, allowEmpty: true, span: 2, hidden: saved, help: "Leave empty for an advance that has no invoice yet",
            options: open.map((i) => [i.id, `${i.number} · ${i.client_name} · ${price(i.balance)} left`]),
            also: (id) => ({ amount: open.find((i) => i.id === id)?.balance ?? null }),
          },
          { name: "client", label: "Client", type: "client", required: true, span: 2, hidden: (v) => saved(v) || !!v.invoice },
          { name: "amount", label: "Amount (₹)", type: "number", required: true, min: 0.01, step: "0.01" },
          { name: "paid_on", label: "Received on", type: "date", required: true, max: isoDay() },
          { name: "method", label: "Paid by", type: "select", options: METHODS },
          { name: "reference", label: "Reference", placeholder: "UTR, UPI or cheque number" },
          { name: "notes", label: "Notes", type: "textarea", span: 2, rows: 2 },
        ]}
        columns={[
          { key: "client_name", label: "From", render: (r) => <div className="min-w-0"><div className="font-medium text-white">{r.client_name}</div><div className="text-xs text-slate-500">{r.number}</div></div> },
          { key: "amount", label: "Amount", className: "tabular-nums", render: (r) => <span className="font-semibold text-white">{price(r.amount)}</span> },
          { key: "paid_on", label: "Received", className: "whitespace-nowrap", render: (r) => formatDate(r.paid_on) },
          { key: "invoice_number", label: "Invoice", render: (r) => r.invoice ? <Link to={`/admin/invoices/${r.invoice}`} onClick={(e) => e.stopPropagation()} className="text-cyan hover:underline">{r.invoice_number}</Link> : "Advance" },
          { key: "method", label: "Paid by", render: (r) => <Badge>{r.method_label}</Badge> },
        ]}
        empty="Record what a client pays you and it counts in Accounting."
      />
    </>
  );
}

const DETAILS = [
  { name: "gst_number", label: "Your GST number", help: "Leave empty if you aren't registered for GST" },
  { name: "sac_code", label: "SAC code", help: "Printed on invoices with GST" },
  { name: "gst_rate", label: "Usual GST (%)", type: "number", min: 0, step: "0.01", help: "Filled in on new quotations and invoices" },
  { name: "payment_days", label: "Days to pay", type: "number", min: 0, step: "1", help: "Sets the due date of new invoices" },
  { name: "bank_details", label: "Bank or UPI details", type: "textarea", span: 2, rows: 4, help: "Printed on every invoice under “How to pay”. Never shown on the website." },
  { name: "invoice_terms", label: "Usual terms on invoices", type: "textarea", span: 2, rows: 3 },
  { name: "quotation_terms", label: "Usual terms on quotations", type: "textarea", span: 2, rows: 3 },
];

function Details() {
  const qc = useQueryClient();
  const toast = useToast();
  const { data, isError, refetch } = useBillingSettings();
  const [values, setValues] = useState(null);
  const [errors, setErrors] = useState({});
  useEffect(() => { if (data) setValues(data); }, [data]);
  const save = useMutation({
    mutationFn: (body) => adminApi("/billing-settings/", { method: "PATCH", body }),
    onSuccess: (d) => { setErrors({}); qc.setQueryData(["admin", "billing-settings"], d); toast("Saved"); },
    onError: (e) => { setErrors(e.data || {}); toast(e.message, "error"); },
  });
  if (isError) return <LoadFailed retry={refetch} />;
  if (!values) return <div className="card"><RowsLoading /></div>;
  const submit = (e) => {
    e.preventDefault();
    save.mutate(Object.fromEntries(DETAILS.map((f) => [f.name, values[f.name] ?? (f.type === "number" ? 0 : "")])));
  };
  return (
    <form onSubmit={submit} className="card rise-in p-5 sm:p-6">
      <p className="mb-5 text-sm text-slate-400">Your company name, address, phone and email on the documents come from Site settings.</p>
      <FormFields fields={DETAILS} values={values} setValues={setValues} errors={errors} />
      <div className="mt-6 flex justify-end"><Button type="submit" loading={save.isPending}>Save changes</Button></div>
    </form>
  );
}

export default function Billing() {
  const [params, setParams] = useSearchParams();
  const tab = params.get("tab") === "details" ? "details" : "payments";
  return (
    <div>
      <PageTitle title="Billing" subtitle="Payments from clients, and the bank and GST details printed on your invoices" />
      <Tabs className="mb-5 w-fit max-w-full" value={tab} onChange={(t) => setParams(t === "payments" ? {} : { tab: t }, { replace: true })} tabs={[["payments", "Payments received"], ["details", "Bank and GST details"]]} />
      {tab === "details" ? <Details /> : <Payments />}
    </div>
  );
}

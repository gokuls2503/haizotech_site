import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { CheckCircle2, UserPlus } from "lucide-react";
import { adminApi } from "../lib/api";
import { cn, daysUntil, formatDate, isoDay, price } from "../lib/utils";
import { FormFields } from "./Form";
import { Button, Drawer, Empty, RowsLoading, useToast } from "./ui";

export const useAccounting = () => useQuery({ queryKey: ["admin", "accounting"], queryFn: () => adminApi("/accounting/") });
export const useBillingSettings = () => useQuery({ queryKey: ["admin", "billing-settings"], queryFn: () => adminApi("/billing-settings/"), staleTime: 60_000 });

export const METHODS = [["bank", "Bank transfer"], ["upi", "UPI"], ["cash", "Cash"], ["card", "Card"], ["cheque", "Cheque"], ["other", "Other"]];

/** A form in a drawer that saves to one address. */
function SaveDrawer({ open, onClose, title, intro, fields, start, path, method, saved }) {
  const qc = useQueryClient();
  const toast = useToast();
  const [values, setValues] = useState(null);
  const [errors, setErrors] = useState({});
  useEffect(() => { if (open) { setValues(null); setErrors({}); } }, [open]);
  const now = values || start;
  const save = useMutation({
    mutationFn: (body) => adminApi(path, { method, body }),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["admin"] }); toast(saved); onClose(); },
    onError: (e) => { setErrors(e.data || {}); toast(e.message, "error"); },
  });
  const submit = (e) => {
    e.preventDefault();
    save.mutate({ ...(method === "POST" && start), ...Object.fromEntries(fields.map((f) => [f.name, now[f.name] ?? (f.type === "number" ? 0 : "")])) });
  };
  return (
    <Drawer open={open} onClose={onClose} title={title} width="max-w-2xl"
      footer={<><Button variant="ghost" onClick={onClose}>Cancel</Button><Button type="submit" form="save-drawer" loading={save.isPending || !now}>Save</Button></>}>
      {intro && <p className="mb-5 text-sm text-slate-400">{intro}</p>}
      {now ? <form id="save-drawer" onSubmit={submit}><FormFields fields={fields} values={now} setValues={(fn) => setValues((v) => fn(v || start))} errors={errors} /></form> : <RowsLoading />}
    </Drawer>
  );
}

const PAYMENT = [
  { name: "amount", label: "Amount (₹)", type: "number", required: true, min: 0.01, step: "0.01" },
  { name: "paid_on", label: "Received on", type: "date", required: true, max: isoDay() },
  { name: "method", label: "Paid by", type: "select", options: METHODS },
  { name: "reference", label: "Reference", placeholder: "UTR, UPI or cheque number" },
  { name: "notes", label: "Notes", type: "textarea", span: 2, rows: 2 },
];

/** Record money received for an invoice. Open while `invoice` is set. */
export function PayDrawer({ invoice, onClose }) {
  return (
    <SaveDrawer open={!!invoice} onClose={onClose} title={`Payment for ${invoice?.number}`} fields={PAYMENT} path="/payments/" method="POST" saved="Payment recorded"
      intro={invoice && `${invoice.client_name} has ${price(invoice.balance)} left to pay.`}
      start={invoice && { invoice: invoice.id, amount: invoice.balance, paid_on: isoDay(), method: "bank" }} />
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

/** What is printed on every quotation and invoice. */
export function DetailsDrawer({ open, onClose }) {
  const { data } = useBillingSettings();
  return (
    <SaveDrawer open={open} onClose={onClose} title="Bank and GST details" fields={DETAILS} start={data} path="/billing-settings/" method="PATCH" saved="Saved"
      intro="Your company name, address, phone and email on the documents come from Site settings." />
  );
}

/** Moves someone who only asked for a quotation into the Clients page. */
export function SendToClients({ id, name, ...props }) {
  const qc = useQueryClient();
  const toast = useToast();
  const send = useMutation({
    mutationFn: () => adminApi(`/clients/${id}/promote/`, { method: "POST" }),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["admin"] }); toast(`${name} is now in Clients`); },
    onError: (e) => toast(e.message, "error"),
  });
  return <Button variant="ghost" loading={send.isPending} onClick={(e) => { e.stopPropagation(); send.mutate(); }} {...props}><UserPlus className="h-4 w-4" /> Send to Clients</Button>;
}

export const whenDue = (date) => {
  if (!date) return "No due date";
  const days = daysUntil(date);
  return days < 0 ? `${-days} ${days === -1 ? "day" : "days"} late` : days === 0 ? "Due today" : `Due ${formatDate(date, { day: "numeric", month: "short" })}`;
};

/** Unpaid invoices, the most urgent first. */
export function ToCollect({ invoices }) {
  const [paying, setPaying] = useState(null);
  if (!invoices.length) return <Empty icon={CheckCircle2} title="Nothing to collect">Every invoice you sent is paid.</Empty>;
  return (
    <>
      <ul className="rows-in divide-y divide-line">
        {invoices.map((i) => (
          <li key={i.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 py-3 first:pt-0 last:pb-0">
            <Link to={`/admin/invoices/${i.id}`} className="group min-w-0 flex-1 basis-40">
              <span className="block truncate text-sm font-medium text-white group-hover:underline">{i.client_name}</span>
              <span className="block truncate text-xs text-slate-500">{i.number} · <span className={cn(i.state === "overdue" && "text-rose")}>{whenDue(i.due_on)}</span></span>
            </Link>
            <span className="text-sm font-semibold tabular-nums text-white">{price(i.balance)}</span>
            <Button size="sm" variant="ghost" className="min-h-9" onClick={() => setPaying(i)}>Record payment</Button>
          </li>
        ))}
      </ul>
      <PayDrawer invoice={paying} onClose={() => setPaying(null)} />
    </>
  );
}

export function LoadFailed({ retry }) {
  return <Empty title="This couldn't be loaded"><Button className="mt-3" variant="ghost" onClick={retry}>Try again</Button></Empty>;
}

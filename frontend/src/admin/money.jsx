import { useEffect, useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { UserPlus } from "lucide-react";
import { adminApi } from "../lib/api";
import { daysUntil, formatDate, isoDay, price } from "../lib/utils";
import { FormFields } from "./Form";
import { Button, Drawer, Empty, RowsLoading, useToast } from "./ui";

export const useAccounting = () => useQuery({ queryKey: ["admin", "accounting"], queryFn: () => adminApi("/accounting/") });
export const useBillingSettings = () => useQuery({ queryKey: ["admin", "billing-settings"], queryFn: () => adminApi("/billing-settings/"), staleTime: 60_000 });

export const useBankAccounts = () =>
  useQuery({ queryKey: ["admin", "bank-accounts"], queryFn: () => adminApi("/bank-accounts/", { params: { page_size: 500 } }).then((r) => r.results), staleTime: 60_000 });

export const METHODS = [["bank", "Bank transfer"], ["upi", "UPI"], ["cash", "Cash"], ["card", "Card"], ["cheque", "Cheque"], ["other", "Other"]];

/** The bank account money went into or came out of. Left out while there are no accounts. */
export function useAccountField(label) {
  const { data = [] } = useBankAccounts();
  return useMemo(() => (data.length ? [{ name: "account", label, type: "select", numeric: true, allowEmpty: true, options: data.map((a) => [a.id, a.name]), help: "Also puts it in that account's transactions" }] : []), [data, label]);
}

/** A form in a drawer that saves to one address, or with `send(values)`. */
export function SaveDrawer({ open, onClose, title, intro, fields, start, path, method, saved, toPayload = (v) => v, send }) {
  const qc = useQueryClient();
  const toast = useToast();
  const [values, setValues] = useState(null);
  const [errors, setErrors] = useState({});
  useEffect(() => { if (open) { setValues(null); setErrors({}); } }, [open]);
  const now = values || start;
  const save = useMutation({
    mutationFn: (body) => (send ? send(body) : adminApi(path, { method, body })),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["admin"] }); toast(saved); onClose(); },
    onError: (e) => { setErrors(e.data || {}); toast(e.message, "error"); },
  });
  const submit = (e) => {
    e.preventDefault();
    const typed = Object.fromEntries(fields.map((f) => [f.name, now[f.name] ?? (f.type === "number" ? 0 : f.type === "select" || f.type === "custom" ? null : "")]));
    save.mutate(toPayload({ ...(method === "POST" && start), ...typed }, now));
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
  const account = useAccountField("Received in");
  return (
    <SaveDrawer open={!!invoice} onClose={onClose} title={`Payment for ${invoice?.number}`} fields={[...PAYMENT, ...account]} path="/payments/" method="POST" saved="Payment recorded"
      intro={invoice && `${invoice.client_name} has ${price(invoice.balance)} left to pay.`}
      start={invoice && { invoice: invoice.id, amount: invoice.balance, paid_on: isoDay(), method: "bank" }} />
  );
}

const DETAILS = [
  { name: "gst_number", label: "Your GST number", help: "Leave empty if you aren't registered for GST" },
  { name: "sac_code", label: "SAC code", help: "Printed as HSN on lines without their own" },
  { name: "gst_rate", label: "Usual GST (%)", type: "number", min: 0, step: "0.01", help: "Filled in on new quotations and invoices" },
  { name: "payment_days", label: "Days to pay", type: "number", min: 0, step: "1", help: "Sets the due date of new invoices" },
  { name: "bank_details", label: "Bank or UPI details", type: "textarea", span: 2, rows: 4, help: "Printed on every invoice. Never shown on the website." },
  { name: "invoice_terms", label: "Usual terms on invoices", type: "textarea", span: 2, rows: 3 },
  { name: "quotation_terms", label: "Usual terms on quotations", type: "textarea", span: 2, rows: 3, help: "One per line. Leave empty to use the ready terms of each kind of quotation" },
  { name: "prepared_by", label: "Quotations prepared by", placeholder: "Name, position" },
  { name: "signatory", label: "Quotations signed by" },
  { name: "strapline", label: "Line under the company name", help: "On the letterhead of quotations" },
  { name: "second_phone", label: "Second phone", help: "On the letterhead of quotations" },
  { name: "website", label: "Website", help: "On the letterhead of quotations" },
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

export function LoadFailed({ retry }) {
  return <Empty title="This couldn't be loaded"><Button className="mt-3" variant="ghost" onClick={retry}>Try again</Button></Empty>;
}

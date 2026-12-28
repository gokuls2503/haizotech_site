import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { AlertTriangle, ArrowLeft, Check, HandCoins, Pencil, Printer, ReceiptIndianRupee, Send, Trash2, X } from "lucide-react";
import { adminApi } from "../../lib/api";
import { exact, formatDate } from "../../lib/utils";
import { DetailsDrawer, LoadFailed, METHODS, PayDrawer, SendToClients, useBillingSettings } from "../money";
import { Button, Confirm, Spinner, StatusBadge, useToast } from "../ui";

const DARK = "text-[#0f172a]", SOFT = "text-[#64748b]", LINE = "border-[#e2e8f0]";
const Label = ({ children }) => <div className={`text-[11px] font-semibold uppercase tracking-wider ${SOFT}`}>{children}</div>;

/** The document as the client gets it: always dark on white, on screen and on paper. */
function Paper({ d, s, invoice }) {
  const c = d.client_detail, me = s.company;
  const title = !invoice ? "Quotation" : Number(d.gst_amount) && s.gst_number ? "Tax invoice" : "Invoice";
  const facts = [
    [invoice ? "Invoice number" : "Quotation number", d.number], ["Date", formatDate(d.issued_on)],
    invoice ? d.due_on && ["Due on", formatDate(d.due_on)] : d.valid_until && ["Valid until", formatDate(d.valid_until)],
    invoice && d.quotation_number && ["Quotation", d.quotation_number], d.project_name && ["Project", d.project_name],
    Number(d.gst_amount) > 0 && s.sac_code && ["SAC", s.sac_code],
  ].filter(Boolean);
  const sums = [
    ["Subtotal", exact(d.subtotal)],
    Number(d.discount) > 0 && ["Discount", `− ${exact(d.discount)}`],
    ...d.gst_lines.map((g) => [`${g.label} ${Number(g.rate)}%`, exact(g.amount)]),
  ].filter(Boolean);
  const paid = invoice && Number(d.paid) > 0;
  return (
    <article className="paper rise-in relative mx-auto max-w-[820px] rounded-2xl p-5 text-sm shadow-xl sm:p-10 print:max-w-none print:rounded-none print:p-0 print:shadow-none">
      <header className={`flex flex-wrap items-start justify-between gap-6 border-b pb-6 ${LINE}`}>
        <div className="min-w-0 max-w-sm">
          <div className="flex items-center gap-2.5"><img src="/logo.svg" alt="" className="h-9" /><span className={`font-display text-xl font-bold ${DARK}`}>{me.company_name}</span></div>
          <p className="mt-3 whitespace-pre-line break-words text-xs leading-relaxed">{me.address}</p>
          <p className="mt-1 break-words text-xs">{[me.phone, me.email].filter(Boolean).join(" · ")}</p>
          {s.gst_number && <p className="mt-1 text-xs">GSTIN {s.gst_number}</p>}
        </div>
        <div className="min-w-0 sm:text-right">
          <h1 className="text-2xl font-bold text-[#0f172a] sm:text-3xl">{title}</h1>
          {invoice && d.state === "paid" && <span className="mt-2 inline-flex items-center gap-1 rounded-md border-2 border-[#059669] px-2.5 py-0.5 text-sm font-bold uppercase tracking-wider text-[#059669]"><Check className="h-4 w-4" /> Paid</span>}
          {d.state === "cancelled" && <span className="mt-2 inline-flex rounded-md border-2 border-[#dc2626] px-2.5 py-0.5 text-sm font-bold uppercase tracking-wider text-[#dc2626]">Cancelled</span>}
        </div>
      </header>

      <div className="grid gap-6 py-6 sm:grid-cols-2">
        <div className="min-w-0">
          <Label>{invoice ? "Bill to" : "Prepared for"}</Label>
          <div className={`mt-1.5 break-words font-semibold ${DARK}`}>{c.company || c.name}</div>
          <div className="space-y-0.5 break-words text-xs leading-relaxed">
            {c.company && <p>{c.name}</p>}
            {c.address && <p className="whitespace-pre-line">{c.address}</p>}
            <p>{[c.phone, c.email].filter(Boolean).join(" · ")}</p>
            {c.gst_number && <p>GSTIN {c.gst_number}</p>}
          </div>
        </div>
        <dl className="grid min-w-0 grid-cols-[auto_minmax(0,1fr)] content-start gap-x-6 gap-y-1.5 text-xs sm:justify-self-end">
          {facts.map(([k, v]) => <div key={k} className="contents"><dt className={SOFT}>{k}</dt><dd className={`break-words font-medium ${DARK}`}>{v}</dd></div>)}
        </dl>
      </div>

      <table className="w-full table-fixed tabular-nums">
        <thead className={`bg-[#f1f5f9] text-left text-[11px] uppercase tracking-wider ${SOFT}`}>
          <tr>
            <th className="rounded-l-lg px-3 py-2.5 font-semibold">Description</th>
            <th className="hidden w-16 px-3 py-2.5 text-right font-semibold sm:table-cell">Qty</th>
            <th className="hidden w-32 px-3 py-2.5 text-right font-semibold sm:table-cell">Price</th>
            <th className="w-32 rounded-r-lg px-3 py-2.5 text-right font-semibold">Amount</th>
          </tr>
        </thead>
        <tbody>
          {d.items.map((l, i) => (
            <tr key={i} className={`break-inside-avoid border-b align-top ${LINE}`}>
              <td className={`break-words px-3 py-3 ${DARK}`}>{l.description}<span className={`mt-0.5 block text-xs sm:hidden ${SOFT}`}>{Number(l.quantity)} × {exact(l.rate)}</span></td>
              <td className="hidden px-3 py-3 text-right sm:table-cell">{Number(l.quantity)}</td>
              <td className="hidden px-3 py-3 text-right sm:table-cell">{exact(l.rate)}</td>
              <td className={`px-3 py-3 text-right font-medium ${DARK}`}>{exact(Math.round(l.quantity * l.rate * 100) / 100)}</td>
            </tr>
          ))}
        </tbody>
      </table>

      <dl className="ml-auto mt-4 w-full max-w-xs break-inside-avoid space-y-1.5 px-3 tabular-nums">
        {sums.map(([k, v]) => <div key={k} className="flex justify-between gap-4"><dt>{k}</dt><dd>{v}</dd></div>)}
        <div className={`flex justify-between gap-4 border-t pt-2 text-lg font-bold ${LINE} ${DARK}`}><dt>Total</dt><dd>{exact(d.total)}</dd></div>
        {paid && <div className="flex justify-between gap-4"><dt>Paid</dt><dd>− {exact(d.paid)}</dd></div>}
        {paid && <div className={`flex justify-between gap-4 font-semibold ${DARK}`}><dt>Left to pay</dt><dd>{exact(d.balance)}</dd></div>}
      </dl>

      {(d.notes || (invoice && s.bank_details)) && (
        <div className={`mt-8 grid gap-6 border-t pt-6 text-xs leading-relaxed sm:grid-cols-2 ${LINE}`}>
          {invoice && s.bank_details && <div className="min-w-0 break-inside-avoid"><Label>How to pay</Label><p className="mt-1.5 whitespace-pre-line break-words">{s.bank_details}</p></div>}
          {d.notes && <div className="min-w-0 break-inside-avoid"><Label>Terms and notes</Label><p className="mt-1.5 whitespace-pre-line break-words">{d.notes}</p></div>}
        </div>
      )}
      {me.registered_address && <p className={`mt-8 break-words text-center text-[11px] ${SOFT}`}>Registered address: {me.registered_address.replace(/\s*\n\s*/g, ", ")}</p>}
    </article>
  );
}

export default function DocumentView({ kind }) {
  const { id } = useParams();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const toast = useToast();
  const invoice = kind === "invoices";
  const doc = useQuery({ queryKey: ["admin", kind, "one", id], queryFn: () => adminApi(`/${kind}/${id}/`), retry: false });
  const settings = useBillingSettings();
  const [busy, setBusy] = useState("");
  const [paying, setPaying] = useState(null);
  const [details, setDetails] = useState(false);
  const [removing, setRemoving] = useState(null);
  const remove = useMutation({
    mutationFn: (p) => adminApi(`/payments/${p.id}/`, { method: "DELETE" }),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["admin"] }); setRemoving(null); toast("Payment deleted"); },
    onError: (e) => toast(e.message, "error"),
  });
  const act = useMutation({
    mutationFn: ({ path = "", ...options }) => adminApi(`/${kind}/${id}/${path}`, options),
    onSettled: () => { setBusy(""); qc.invalidateQueries({ queryKey: ["admin"] }); },
    onError: (e) => toast(e.message, "error"),
  });
  const setStatus = (status, message) => { setBusy(status); act.mutate({ method: "PATCH", body: { status } }, { onSuccess: () => toast(message) }); };
  const toInvoice = () => { setBusy("invoice"); act.mutate({ path: "invoice/", method: "POST" }, { onSuccess: (i) => { toast(`Won. Invoice ${i.number} is ready as a draft`); navigate(`/admin/invoices/${i.id}`); } }); };
  const print = () => { // the title becomes the name of the PDF
    const before = document.title;
    document.title = doc.data.number;
    window.addEventListener("afterprint", () => { document.title = before; }, { once: true });
    window.print();
  };

  if (doc.isError || settings.isError) return <LoadFailed retry={() => { doc.refetch(); settings.refetch(); }} />;
  if (!doc.data || !settings.data) return <div className="grid h-[60vh] place-items-center"><Spinner /></div>;
  const d = doc.data, s = settings.data;
  const c = d.client_detail;
  const canPay = invoice && ["sent", "partly_paid", "overdue"].includes(d.state);
  return (
    <div>
      <div className="mx-auto mb-5 flex max-w-[820px] flex-wrap items-center gap-2 print:hidden">
        <Link to={`/admin/${kind}`} className="group inline-flex min-h-10 items-center gap-1.5 text-sm text-slate-400 hover:text-white"><ArrowLeft className="h-4 w-4 transition-transform group-hover:-translate-x-1" /> {invoice ? "Invoices" : "Quotations"}</Link>
        <span className="mr-auto flex min-w-0 items-center gap-2"><span className="truncate font-semibold text-white">{d.number}</span><StatusBadge value={d.state} /></span>
        <div className="flex w-full flex-wrap gap-2 sm:w-auto">
          <Button variant="ghost" onClick={() => navigate(`/admin/${kind}`, { state: { draft: d } })}><Pencil className="h-4 w-4" /> Edit</Button>
          <Button variant="ghost" onClick={print}><Printer className="h-4 w-4" /> Print or save PDF</Button>
          {c.is_prospect && <SendToClients id={d.client} name={d.client_name} />}
          {d.status === "draft" && <Button loading={busy === "sent"} onClick={() => setStatus("sent", "Marked as sent")}><Send className="h-4 w-4" /> Mark as sent</Button>}
          {canPay && <Button onClick={() => setPaying(d)}><HandCoins className="h-4 w-4" /> Record payment</Button>}
          {!invoice && d.status === "sent" && <Button variant="ghost" loading={busy === "declined"} onClick={() => setStatus("declined", "Marked as lost")}><X className="h-4 w-4" /> Lost</Button>}
          {!invoice && (d.invoice_id
            ? <Button onClick={() => navigate(`/admin/invoices/${d.invoice_id}`)}><ReceiptIndianRupee className="h-4 w-4" /> Open {d.invoice_number}</Button>
            : d.status !== "declined" && d.status !== "draft" && <Button loading={busy === "invoice"} onClick={toInvoice}><ReceiptIndianRupee className="h-4 w-4" /> Won: make invoice</Button>)}
        </div>
      </div>
      {Number(d.gst_amount) > 0 && !s.gst_number && (
        <p className="mx-auto mb-5 flex max-w-[820px] items-start gap-2 rounded-xl border border-amber/30 bg-amber/10 p-3 text-sm text-slate-300 print:hidden"><AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber" /><span>This charges GST, but your own GST number isn't filled in. <button type="button" onClick={() => setDetails(true)} className="text-cyan underline">Add it</button>, or set GST to 0.</span></p>
      )}
      <Paper d={d} s={s} invoice={invoice} />
      {invoice && d.payments.length > 0 && (
        <section className="card mx-auto mt-6 max-w-[820px] p-5 print:hidden">
          <h2 className="mb-3 font-semibold">Payments</h2>
          <ul className="divide-y divide-line text-sm">
            {d.payments.map((p) => (
              <li key={p.id} className="flex flex-wrap items-center gap-x-4 gap-y-1 py-2.5">
                <span className="min-w-0 flex-1 basis-40"><span className="block text-white">{formatDate(p.paid_on)}</span><span className="block truncate text-xs text-slate-500">{[p.number, METHODS.find(([m]) => m === p.method)[1], p.reference].filter(Boolean).join(" · ")}</span></span>
                <span className="font-semibold tabular-nums text-white">{exact(p.amount)}</span>
                <button type="button" onClick={() => setRemoving(p)} aria-label={`Delete payment ${p.number}`} className="grid h-9 w-9 place-items-center rounded-lg text-slate-500 transition hover:bg-rose/10 hover:text-rose"><Trash2 className="h-4 w-4" /></button>
              </li>
            ))}
          </ul>
        </section>
      )}
      <PayDrawer invoice={paying} onClose={() => setPaying(null)} />
      <DetailsDrawer open={details} onClose={() => setDetails(false)} />
      <Confirm open={!!removing} onClose={() => setRemoving(null)} onConfirm={() => remove.mutate(removing)} loading={remove.isPending} body={removing && `The payment of ${exact(removing.amount)} will be removed and the invoice will show it as unpaid.`} />
    </div>
  );
}

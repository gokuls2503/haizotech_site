import { useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { AlertTriangle, ArrowLeft, HandCoins, Pencil, Printer, ReceiptIndianRupee, Send, Trash2, X } from "lucide-react";
import { adminApi } from "../../lib/api";
import { exact, formatDate } from "../../lib/utils";
import Bill, { savedSums } from "../Bill";
import Quote, { quoteSums } from "../Quote";
import { DetailsDrawer, LoadFailed, METHODS, PayDrawer, SendToClients, useBillingSettings } from "../money";
import { Button, Confirm, Spinner, StatusBadge, useToast } from "../ui";

export default function DocumentView({ kind }) {
  const { id } = useParams();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const toast = useToast();
  const invoice = kind === "invoices";
  const doc = useQuery({ queryKey: ["admin", kind, "one", id], queryFn: () => adminApi(`/${kind}/${id}/`), retry: false });
  const settings = useBillingSettings();
  const sums = useMemo(() => doc.data && (invoice ? savedSums : quoteSums)(doc.data), [doc.data, invoice]);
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
          <Button variant="ghost" onClick={() => navigate(`/admin/${kind}/${id}/edit`)}><Pencil className="h-4 w-4" /> Edit</Button>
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
      {invoice ? <Bill d={d} s={s} client={c} sums={sums} /> : <Quote d={d} s={s} client={c} sums={sums} />}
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

import { useMemo, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { Link, useNavigate, useParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, Check } from "lucide-react";
import { adminApi } from "../../lib/api";
import { cn, isoDay } from "../../lib/utils";
import { typedSums } from "../Bill";
import { BillTotal, filledLines } from "../BillLines";
import { useProjectOptions } from "../entries";
import { FormFields, useClientOptions } from "../Form";
import { LoadFailed, useBillingSettings } from "../money";
import Quote from "../Quote";
import { KINDS } from "../quoteKinds";
import { Button, Segmented, Spinner, useToast } from "../ui";

const STATUS = [["draft", "Draft"], ["sent", "Sent"], ["accepted", "Won"], ["declined", "Lost"]];
const LISTS = ["notes", "payment_notes"]; // text with one entry per line, edited as a list
const WORDING = ["billing", "subject", "intro", "items", "optional_services", "exclusions", "timeline", "duration", "payment_plan", "payment_notes", "notes"];
const split = (text) => String(text || "").split("\n").filter((l) => l.trim());
const pick = (from, keys) => Object.fromEntries(keys.map((k) => [k, from[k]]));

const wording = (kind, s) => ({ ...KINDS[kind].preset, ...(s.quotation_terms && { notes: split(s.quotation_terms) }) });
const fresh = (s) => ({ kind: "complete", status: "draft", issued_on: isoDay(), valid_until: isoDay(30), greeting: "Dear Sir / Madam,", prepared_by: s.prepared_by, signatory: s.signatory, gst_rate: s.gst_rate, gst_type: "local", ...wording("complete", s) });
const opened = (d) => ({ ...d, ...Object.fromEntries(LISTS.map((k) => [k, split(d[k])])) });

const SCOPE = [
  { name: "description", label: "Name", type: "text", required: true, span: 2, def: "", placeholder: "Public Website" },
  { name: "rate", label: "Price (₹)", type: "number", min: 0, step: "0.01", def: "", required: true },
  { name: "quantity", label: "Quantity", type: "number", min: 0.01, step: "0.01", def: "1", help: "Leave 1 for a single price" },
  { name: "details", label: "Short description", type: "textarea", rows: 2, span: 2, def: "", help: "Printed after the name in the scope of work" },
  { name: "points", label: "What it includes", type: "lines", span: 2, def: [] },
];

const Section = ({ title, note, children }) => (
  <section className="card min-w-0 p-4 sm:p-6">
    <h2 className="font-semibold">{title}</h2>
    {note && <p className="mt-1 text-xs text-slate-500">{note}</p>}
    <div className="mt-4">{children}</div>
  </section>
);

/** Every price beside its name, so none has to be opened just to fill in the amount. */
function Prices({ items, onChange }) {
  const set = (i, rate) => onChange(items.map((l, n) => (n === i ? { ...l, rate } : l)));
  return (
    <div className="mb-5 divide-y divide-line rounded-xl border border-line-strong bg-ink-2/60">
      {items.map((l, i) => (
        <label key={i} className="flex items-center gap-3 px-3 py-2">
          <span className="min-w-0 flex-1 break-words text-sm text-slate-200">{l.description || "Untitled"}{Number(l.quantity) !== 1 && <span className="text-slate-500"> × {Number(l.quantity)}</span>}</span>
          <input className="input w-28 shrink-0 px-2 text-right sm:w-36" type="number" min="0" step="0.01" inputMode="decimal" required placeholder="Price ₹" aria-label={`Price of ${l.description || `line ${i + 1}`}`} value={l.rate ?? ""} onFocus={(e) => e.target.select()} onChange={(e) => set(i, e.target.value)} />
        </label>
      ))}
    </div>
  );
}

function Editor({ start, s, id }) {
  const navigate = useNavigate();
  const qc = useQueryClient();
  const toast = useToast();
  const form = useRef(null);
  const typed = useRef({}); // what was written for the other kinds, in case somebody switches back
  const [values, setValues] = useState(start);
  const [errors, setErrors] = useState({});
  const [view, setView] = useState("fill");
  const { data: clients = [] } = useClientOptions();
  const { data: prospects = [] } = useClientOptions(true);
  const { data: projects = [] } = useProjectOptions();
  const doc = useMemo(() => ({ ...values, ...Object.fromEntries(LISTS.map((k) => [k, (values[k] || []).join("\n")])) }), [values]);
  const client = values.customer || [...clients, ...prospects].find((c) => c.id === values.client);
  const sums = useMemo(() => { const t = typedSums({ ...values, items: filledLines(values.items) }); const gst = Math.round((t.cgst + t.sgst + t.igst) * 100) / 100; return { subtotal: t.subtotal, discount: t.discount, gst, total: Math.round((t.subtotal - t.discount + gst) * 100) / 100 }; }, [values]);

  const choose = (kind) => {
    if (kind === values.kind) return;
    typed.current[values.kind] = pick(values, WORDING);
    setValues((v) => ({ ...v, kind, ...(typed.current[kind] || wording(kind, s)) }));
  };
  const save = useMutation({
    mutationFn: (body) => adminApi(id ? `/quotations/${id}/` : "/quotations/", { method: id ? "PATCH" : "POST", body }),
    onSuccess: (row) => { qc.invalidateQueries({ queryKey: ["admin"] }); toast(id ? "Saved" : `Quotation ${row.number} created`); navigate(`/admin/quotations/${row.id}`, { replace: true }); },
    onError: (e) => { setErrors(e.data && typeof e.data === "object" ? e.data : {}); setView("fill"); toast(e.message, "error"); },
  });
  const submit = (e) => {
    e.preventDefault();
    if (!form.current.checkValidity()) { flushSync(() => setView("fill")); form.current.reportValidity(); return; }
    setErrors({});
    const rows = (list, key) => (list || []).filter((r) => r[key]?.trim());
    save.mutate({
      ...Object.fromEntries(["kind", "client", "customer", "number", "issued_on", "valid_until", "billing", "subject", "greeting", "intro", "exclusions", "duration", "prepared_by", "signatory", "gst_type", "status", "project", "payment_notes", "notes"].filter((k) => doc[k] !== undefined).map((k) => [k, doc[k]])),
      gst_rate: values.gst_rate || "0", discount: values.discount || "0",
      items: filledLines(values.items).map((l) => ({ ...l, details: l.details || "", points: (l.points || []).map((p) => p.trim()).filter(Boolean) })),
      optional_services: rows(values.optional_services, "name").map((r) => ({ name: r.name, amount: r.amount || null })),
      timeline: rows(values.timeline, "milestone"), payment_plan: rows(values.payment_plan, "milestone"),
    });
  };
  const block = (fields) => <FormFields fields={fields} values={values} setValues={setValues} errors={errors} />;
  const items = values.items || [];
  const known = new Set(["client", "customer", "number", "issued_on", "valid_until", "prepared_by", "signatory", "subject", "status", "project", "greeting", "intro", "items", "billing", "discount", "gst_rate", "gst_type", "optional_services", "exclusions", "timeline", "duration", "payment_plan", "payment_notes", "notes"]);
  const elsewhere = Object.entries(errors).filter(([k]) => !known.has(k));
  const buttons = <><Button type="button" variant="ghost" onClick={() => navigate(id ? `/admin/quotations/${id}` : "/admin/quotations")}>Cancel</Button><Button type="button" onClick={submit} loading={save.isPending}>Save quotation</Button></>;
  return (
    <div className="mx-auto max-w-[820px]">
      <div className="mb-5 flex flex-wrap items-center gap-2 print:hidden">
        <Link to="/admin/quotations" className="group inline-flex min-h-10 items-center gap-1.5 text-sm text-slate-400 hover:text-white"><ArrowLeft className="h-4 w-4 transition-transform group-hover:-translate-x-1" /> Quotations</Link>
        <h1 className="mr-auto min-w-0 truncate font-semibold text-white">{id ? `Edit ${start.number}` : "New quotation"}</h1>
        <div className="flex flex-wrap items-center gap-2"><Segmented label="View" options={[["fill", "Fill in"], ["preview", "Preview"]]} value={view} onChange={setView} />{buttons}</div>
      </div>
      {elsewhere.length > 0 && <ul role="alert" className="mb-4 space-y-1 rounded-xl border border-rose/30 bg-rose/10 p-3 text-sm text-rose">{elsewhere.map(([k, e]) => <li key={k}>{[].concat(e)[0]}</li>)}</ul>}
      {view === "preview" && <Quote d={doc} s={s} client={client} sums={sums} />}
      <form ref={form} onSubmit={submit} className={cn("space-y-5", view !== "fill" && "hidden")}>
        <div role="radiogroup" aria-label="Kind of quotation" className="grid gap-3 sm:grid-cols-3">
          {Object.entries(KINDS).map(([key, k]) => (
            <button key={key} type="button" role="radio" aria-checked={values.kind === key} onClick={() => choose(key)}
              className={cn("card relative min-w-0 p-4 pr-10 text-left transition", values.kind === key ? "border-brand bg-brand/10" : "hover:border-line-strong")}>
              <span className="block text-sm font-semibold text-white">{k.label}</span><span className="mt-1 block text-xs text-slate-400">{k.hint}</span>
              {values.kind === key && <Check className="absolute right-3 top-3.5 h-4 w-4 text-cyan" />}
            </button>
          ))}
        </div>
        <Section title="Customer and details" note="You can write {client} and {valid until} anywhere below. They turn into the client’s name and the date.">{block([
          { name: "client", label: "Client", type: "client", required: true, span: 2, prospects: true, newCustomer: true, hidden: (v) => !!v.customer },
          { name: "customer", label: "New customer", type: "customer", span: 2, hidden: (v) => !v.customer },
          { name: "issued_on", label: "Date", type: "date", required: true },
          { name: "valid_until", label: "Valid until", type: "date" },
          { name: "number", label: "Quote number", placeholder: "Given automatically", help: "Leave empty to use the next number" },
          { name: "prepared_by", label: "Prepared by", placeholder: "Name, position" },
          { name: "subject", label: "Line under the title", span: 2 },
          { name: "status", label: "Status", type: "select", options: STATUS, help: "Won puts it in Invoices" },
          { name: "project", label: "Project", type: "select", numeric: true, allowEmpty: true, options: projects.map((p) => [p.id, `${p.code} · ${p.name}`]) },
          { name: "greeting", label: "Greeting", span: 2 },
          { name: "intro", label: "Opening paragraph", type: "textarea", rows: 3, span: 2 },
        ])}</Section>
        <Section title="Work and prices" note="Fill in the prices first. Open a line below to change its name, description or what it includes.">
          {items.length > 0 && <Prices items={items} onChange={(next) => setValues((v) => ({ ...v, items: next }))} />}
          {block([
            { name: "items", label: "Scope of work", type: "items", span: 2, fields: SCOPE },
            { name: "billing", label: "These prices are", type: "select", options: [["once", "One-time"], ["monthly", "Every month"]] },
            { name: "discount", label: "Discount (₹)", type: "number", min: 0, step: "0.01", placeholder: "0" },
            { name: "gst_rate", label: "GST (%)", type: "number", min: 0, step: "0.01", placeholder: "0", help: "0 for no GST" },
            { name: "gst_type", label: "Kind of GST", type: "select", hidden: (v) => !Number(v.gst_rate), options: [["local", "CGST + SGST (same state)"], ["interstate", "IGST (another state)"]], help: "Used on the invoice" },
          ])}
          <BillTotal values={values} />
        </Section>
        <Section title="Optional services" note="Listed with their price but not added to the total. Without a price they show a star, for price on request.">{block([
          { name: "optional_services", label: "Services", type: "items", span: 2, fields: [{ name: "name", label: "Service", type: "text", required: true, span: 2, def: "" }, { name: "amount", label: values.billing === "monthly" ? "Price (₹)" : "Price per month (₹)", type: "number", min: 0, step: "0.01", def: "" }] },
          { name: "exclusions", label: "Not included", type: "textarea", rows: 2, span: 2 },
        ])}</Section>
        <Section title="Timeline">{block([
          { name: "timeline", label: "Steps", type: "items", span: 2, fields: [{ name: "period", label: "Period", type: "text", required: true, def: "", placeholder: "Week 1" }, { name: "milestone", label: "Milestone", type: "textarea", rows: 2, span: 2, def: "" }] },
          { name: "duration", label: "Line below the table", span: 2 },
        ])}</Section>
        <Section title="Payment terms" note="The amounts are worked out from the total. The shares have to add up to 100%.">{block([
          { name: "payment_plan", label: "Payments", type: "items", span: 2, fields: [{ name: "milestone", label: "When", type: "text", required: true, def: "" }, { name: "share", label: "Share (%)", type: "number", min: 0.01, step: "0.01", def: "", required: true }] },
          { name: "payment_notes", label: "Notes", type: "lines", span: 2 },
        ])}</Section>
        <Section title="Terms and signature">{block([
          { name: "notes", label: "Terms & conditions", type: "lines", span: 2 },
          { name: "signatory", label: "Signed by", placeholder: "Name under your signature" },
        ])}</Section>
        <div className="flex flex-wrap justify-end gap-2">{buttons}</div>
      </form>
    </div>
  );
}

/** A new quotation of one of the three kinds, or an existing one. */
export default function QuotationForm() {
  const { id } = useParams();
  const settings = useBillingSettings();
  const doc = useQuery({ queryKey: ["admin", "quotations", "one", id], queryFn: () => adminApi(`/quotations/${id}/`), enabled: !!id, retry: false });
  if (settings.isError || doc.isError) return <LoadFailed retry={() => { settings.refetch(); if (id) doc.refetch(); }} />;
  if (!settings.data || (id && !doc.data)) return <div className="grid h-[60vh] place-items-center"><Spinner /></div>;
  return <Editor key={id || "new"} id={id} s={settings.data} start={doc.data ? opened(doc.data) : fresh(settings.data)} />;
}

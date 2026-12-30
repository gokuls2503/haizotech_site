import { Fragment } from "react";
import { Plus, Trash2 } from "lucide-react";
import { cn, exact, formatDate } from "../lib/utils";
import { BLANK, lineAmount } from "./BillLines";
import { inWords } from "./words";

/** The boxes on the right of the bill, each empty unless it applies. */
export const BOXES = [["po_no", "P.O. No & Date"], ["despatched_through", "Despatched Through"], ["lr_no", "L.R. No & Date"], ["vehicle_no", "Vehicle No"], ["dc_no", "D.C. No & Dt"], ["eway_bill_no", "E way Bill No"]];
const HEADS = ["S.No", "Particulars", "HSN", "Quantity", "Unit"];
const COLUMNS = "sm:grid-cols-[8%_30%_9%_13%_9%_15%_16%]";
const EDGES = [8, 38, 47, 60, 69, 84];
const RULE = "border-[#111]";
const dash = "-";
const day = (iso) => (iso ? formatDate(iso, { day: "2-digit", month: "2-digit", year: "numeric" }) : "");

/** Rupees and paise, each in its own column as on the printed form. */
function Sum({ value, className }) {
  const [rs, p] = exact(Math.abs(value)).slice(1).split(".");
  return <span className={cn("flex justify-end tabular-nums", className)}><span className="min-w-0 break-all">{value < 0 && "−"}{rs}</span><span className="w-7 shrink-0 text-right">{p}</span></span>;
}

/** How many printed lines a text takes in a column about `width` letters wide. */
const linesOf = (text, width) => String(text || "").split("\n").reduce((n, t) => n + Math.max(1, Math.ceil(t.length / width)), 0);
/**
 * Blank space (px) under the last item that brings a short bill down to the foot of an A4 page.
 * Print uses plain blocks, as browsers draw stretched (flex) boxes over each other when they split across pages.
 */
function printGap(items, address, below) {
  const used = 650 + items.reduce((n, l) => n + 8 + 18 * linesOf(l.description, 26), 0) + 28 * Math.max(0, linesOf(address, 44) - 5)
    + below.reduce((n, [, v]) => n + 4 + 17 * linesOf(v, 85), 0);
  return Math.max(0, 1015 - used);
}

function Input({ className, ...props }) {
  return <input className={cn("bill-input", className)} onFocus={(e) => props.type === "number" && e.target.select()} {...props} />;
}

/**
 * The company's invoice bill. `sums` holds subtotal, discount, gst (CGST, SGST, IGST), round_off and total.
 * With `edit` = { set(patch), clients, onAddClient } it is filled in directly, otherwise it is what the client gets.
 */
export default function Bill({ d, s, client: c, sums, edit }) {
  const me = s.company;
  const items = edit ? (d.items?.length ? d.items : [BLANK]) : d.items;
  const setLine = (i, patch) => edit.set({ items: items.map((l, n) => (n === i ? { ...l, ...patch } : l)) });
  const rate = Number(d.gst_rate), between = d.gst_type === "interstate";
  const tax = (name, amount, part) => [amount ? `${name} ${part}%` : name, amount || null];
  const totals = [
    ["SUB TOTAL", sums.subtotal],
    ...(sums.discount ? [["Discount", -sums.discount]] : []),
    tax("CGST", sums.cgst, rate / 2), tax("SGST", sums.sgst, rate / 2), tax("IGST", between && sums.igst, rate),
    ["Round Off", sums.round_off || null],
  ];
  const paid = !edit && Number(d.paid) > 0;
  const below = edit ? [] : [
    s.bank_details && ["Bank details", s.bank_details],
    d.notes && ["Terms and notes", d.notes],
    d.due_on && d.state !== "cancelled" && d.state !== "paid" && ["Payment due", formatDate(d.due_on)],
    paid && d.state !== "paid" && ["Received so far", `${exact(d.paid)}, ${exact(d.balance)} left to pay`],
  ].filter(Boolean);
  const to = c ? [c.company || c.name, c.company && c.name, c.address, c.phone].filter(Boolean) : [];
  const cell = (label, content, className) => <div className={cn("min-w-0 sm:px-2", className)}><span className="block text-[11px] font-bold sm:hidden">{label}</span>{content}</div>;
  return (
    <article className="paper bill mx-auto flex max-w-[820px] flex-col rounded-2xl p-3 text-[13px] leading-snug shadow-xl sm:min-h-[1080px] sm:p-8 print:block print:min-h-0 print:max-w-none print:rounded-none print:p-0 print:shadow-none">
      <div className={cn("flex flex-1 flex-col border-2 print:block", RULE)}>
        <header className="text-center">
          <div className="relative px-2 pb-1 pt-1">
            <h1 className="text-base font-bold">INVOICE BILL</h1>
            {["paid", "cancelled"].includes(d.state) && !edit && <span className={cn("absolute right-2 top-1.5 border-2 px-2 text-xs font-bold uppercase", d.state === "paid" ? "border-[#059669] text-[#059669]" : "border-[#dc2626] text-[#dc2626]")}>{d.state}</span>}
            <p className="text-left">GSTIN: {s.gst_number}</p>
          </div>
          <p className={cn("bill-name break-words border-y-2 px-2 py-1 text-[1.7rem] leading-tight font-bold text-[#f00]", RULE)}>{me.company_name}</p>
          <p className="whitespace-pre-line break-words px-2 py-1.5">COMPANY ADDRESS : {me.address}</p>
          <div className={cn("grid gap-x-4 border-t px-2 py-1 text-left sm:grid-cols-[60%_40%] sm:gap-0 sm:px-0", RULE)}>
            <p className="min-w-0 break-words sm:pl-4">MOBILE NO: {me.phone}</p><p className="min-w-0 break-words sm:px-2">E-MAIL: {me.email}</p>
          </div>
        </header>

        <div className={cn("grid border-t text-[15px] font-bold sm:grid-cols-[60%_40%]", RULE)}>
          <label className="flex min-w-0 items-center gap-2 px-2 py-1"><span className="shrink-0">Bill No :</span>{edit ? <Input aria-label="Bill number" placeholder="Given automatically" value={d.number || ""} onChange={(e) => edit.set({ number: e.target.value })} /> : <span className="min-w-0 break-words">{d.number}</span>}</label>
          <label className={cn("flex min-w-0 items-center gap-2 border-t px-2 py-1 sm:border-l sm:border-t-0", RULE)}><span className="shrink-0">Date:</span>{edit ? <Input type="date" required value={d.issued_on || ""} onChange={(e) => edit.set({ issued_on: e.target.value || null })} /> : day(d.issued_on)}</label>
        </div>

        <div className={cn("grid border-t sm:grid-cols-[60%_40%]", RULE)}>
          <div className="flex min-w-0 flex-col px-2 pb-1 pt-2">
            <div className="flex min-w-0 gap-3">
              <span className="shrink-0 leading-7">To&nbsp; M/s</span>
              <div className="min-w-0 flex-1">
                {edit && (
                  <div className="mb-1 flex flex-wrap items-center gap-x-3 gap-y-1">
                    <select className="bill-input min-w-0 flex-1 basis-40 font-bold" required aria-label="Client" value={d.client ?? ""} onChange={(e) => edit.set({ client: e.target.value ? Number(e.target.value) : null })}>
                      <option value="">Choose a client</option>
                      {edit.clients.map((x) => <option key={x.id} value={x.id}>{x.company ? `${x.company} (${x.name})` : x.name}</option>)}
                    </select>
                    <button type="button" onClick={edit.onAddClient} className="inline-flex min-h-8 items-center gap-1 text-[#0b63c5] hover:underline"><Plus className="h-3.5 w-3.5" /> Add client</button>
                  </div>
                )}
                <div className="bill-lines min-h-[140px] whitespace-pre-line break-words">
                  {c && <><b>{to[0]}</b>{"\n"}{to.slice(1).join("\n")}</>}
                </div>
              </div>
            </div>
            <div className="mt-auto flex flex-wrap justify-between gap-x-6 pt-2 sm:pl-[3.6rem] sm:pr-6"><span>GST NO: {c?.gst_number}</span><span>State Code: {c?.gst_number?.slice(0, 2)}</span></div>
          </div>
          <div className={cn("grid min-w-0 content-between gap-y-1 border-t px-2 py-2 sm:border-l sm:border-t-0", RULE)}>
            {BOXES.map(([name, label]) => (
              <label key={name} className="flex min-h-7 min-w-0 items-center gap-2"><span className="shrink-0">{label}:</span>{edit ? <Input maxLength={80} value={d[name] || ""} onChange={(e) => edit.set({ [name]: e.target.value })} /> : <span className="min-w-0 break-words">{d[name]}</span>}</label>
            ))}
          </div>
        </div>

        <div className={cn("relative flex flex-1 flex-col border-t print:block", RULE)}>
          {EDGES.map((x) => <span key={x} aria-hidden className="absolute inset-y-0 hidden w-px bg-[#111] sm:block" style={{ left: `${x}%` }} />)}
          <div className={cn("hidden items-center border-b py-1 text-center text-sm font-bold sm:grid", COLUMNS, RULE)}>
            {HEADS.map((h) => <span key={h}>{h}</span>)}
            {["Rate", "Amount"].map((h) => <span key={h} className="px-2">{h}<span className="flex justify-end text-xs"><span>Rs.</span><span className="w-7 text-right">P.</span></span></span>)}
          </div>
          {items.map((l, i) => (
            <div key={i} className={cn("grid break-inside-avoid grid-cols-2 gap-x-3 gap-y-1.5 border-b border-[#bbb] p-2 sm:items-start sm:gap-0 sm:border-b-0 sm:px-0 sm:py-1.5 print:py-1", COLUMNS)}>
              <div className="col-span-2 flex items-center justify-between sm:col-span-1 sm:block sm:text-center">
                <span><b className="sm:hidden">S.No </b>{i + 1}</span>
                {edit && items.length > 1 && <button type="button" onClick={() => edit.set({ items: items.filter((_, n) => n !== i) })} aria-label={`Remove line ${i + 1}`} className="ml-1 inline-grid h-8 w-8 place-items-center rounded text-[#64748b] hover:bg-[#fee2e2] hover:text-[#dc2626] sm:ml-0 sm:h-6 sm:w-6"><Trash2 className="h-3.5 w-3.5" /></button>}
              </div>
              {cell("Particulars", edit
                ? <textarea rows={1} maxLength={500} className="bill-input block resize-none [field-sizing:content]" aria-label={`Line ${i + 1} particulars`} placeholder="Work or item" value={l.description} onChange={(e) => setLine(i, { description: e.target.value })} />
                : <span className="whitespace-pre-line break-words">{l.description}</span>, "col-span-2 sm:col-span-1")}
              {cell("HSN", edit ? <Input maxLength={12} className="sm:px-0! sm:text-center" aria-label={`Line ${i + 1} HSN`} placeholder={s.sac_code} value={l.hsn || ""} onChange={(e) => setLine(i, { hsn: e.target.value })} /> : <span className="break-words sm:block sm:text-center">{l.hsn || s.sac_code}</span>, "sm:px-1")}
              {cell("Quantity", edit ? <Input type="number" min="0" step="any" inputMode="decimal" className="sm:text-center" aria-label={`Line ${i + 1} quantity`} value={l.quantity} onChange={(e) => setLine(i, { quantity: e.target.value })} /> : <span className="sm:block sm:text-center">{Number(l.quantity)}</span>)}
              {cell("Unit", edit ? <Input maxLength={16} className="sm:text-center" aria-label={`Line ${i + 1} unit`} placeholder="Nos" value={l.unit || ""} onChange={(e) => setLine(i, { unit: e.target.value })} /> : <span className="break-words sm:block sm:text-center">{l.unit}</span>, "sm:px-1")}
              {cell("Rate", edit ? <Input type="number" min="0" step="any" inputMode="decimal" className="sm:text-right" aria-label={`Line ${i + 1} rate`} placeholder="0.00" value={l.rate} onChange={(e) => setLine(i, { rate: e.target.value })} /> : <Sum value={Number(l.rate)} className="justify-start sm:justify-end" />)}
              {cell("Amount", <Sum value={lineAmount(l)} className={cn("font-bold sm:font-normal", edit && "leading-8")} />, "col-span-2 sm:col-span-1")}
            </div>
          ))}
          {edit && <button type="button" onClick={() => edit.set({ items: [...items, BLANK] })} className="inline-flex min-h-9 items-center gap-1 self-start px-2 text-[#0b63c5] hover:underline sm:ml-[8%]"><Plus className="h-4 w-4" /> Add a line</button>}
          <div className="min-h-4 flex-1 print:h-(--gap) print:min-h-0" style={{ "--gap": `${printGap(items, to.join("\n"), below)}px` }} />
          <dl className={cn("break-inside-avoid border-t sm:ml-[69%]", RULE)}>
            {totals.map(([k, v]) => <div key={k} className="grid grid-cols-[15fr_16fr] py-px"><dt className="px-1 text-center">{k}</dt><dd className="min-w-0 px-2 text-right">{v ? <Sum value={v} /> : dash}</dd></div>)}
            <div className={cn("grid grid-cols-[15fr_16fr] border-t py-0.5 font-bold", RULE)}><dt className="whitespace-nowrap text-center print:text-[11.5px]">GRAND TOTAL</dt><dd className="min-w-0 px-2 text-right">{sums.total ? <Sum value={sums.total} /> : dash}</dd></div>
          </dl>
        </div>

        <footer className={cn("grid break-inside-avoid border-t sm:grid-cols-[60%_40%]", RULE)}>
          <div className="flex min-w-0 gap-3 px-2 pb-2 pt-1"><b className="shrink-0 leading-7">Rupees</b><p className="bill-lines min-h-[84px] min-w-0 flex-1 break-words">{sums.total > 0 && inWords(sums.total)}</p></div>
          <div className={cn("flex min-h-28 flex-col justify-between border-t px-3 py-1.5 sm:border-l sm:border-t-0", RULE)}><b className="text-center">For {me.company_name}</b><span className="text-right">Proprietor</span></div>
        </footer>
      </div>
      {below.length > 0 && (
        <dl className="mt-3 grid break-inside-avoid grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-1 text-xs print:mt-2 print:gap-y-0.5 print:leading-tight">
          {below.map(([k, v]) => <Fragment key={k}><dt className="font-bold">{k}</dt><dd className="whitespace-pre-line break-words">{v}</dd></Fragment>)}
        </dl>
      )}
    </article>
  );
}

/** The amounts of a saved invoice, as the server worked them out. */
export const savedSums = (d) => {
  const gst = (label) => Number(d.gst_lines.find((g) => g.label === label)?.amount || 0);
  return { subtotal: Number(d.subtotal), discount: Number(d.discount), cgst: gst("CGST"), sgst: gst("SGST"), igst: gst("IGST"), round_off: Number(d.round_off), total: Number(d.total) };
};
/** The same while typing. The saved amounts always come from the server. */
export const typedSums = (v) => {
  const paise = (n) => Math.round(n * 100 + 1e-6) / 100;
  const subtotal = paise((v.items || []).reduce((n, l) => n + lineAmount(l), 0)), discount = Number(v.discount || 0);
  const gst = paise(((subtotal - discount) * Number(v.gst_rate || 0)) / 100), between = v.gst_type === "interstate";
  const half = Math.floor((gst * 100) / 2 + 1e-6) / 100, exactTotal = paise(subtotal - discount + gst), total = Math.round(exactTotal);
  return { subtotal, discount, cgst: between ? 0 : paise(gst - half), sgst: between ? 0 : half, igst: between ? gst : 0, round_off: paise(total - exactTotal), total };
};

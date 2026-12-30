import { Plus, Trash2 } from "lucide-react";
import { exact } from "../lib/utils";

export const BLANK = { description: "", quantity: "1", rate: "" };
export const lineAmount = (l) => Math.round(Number(l.quantity || 0) * Number(l.rate || 0) * 100) / 100;
export const filledLines = (lines) => (lines || []).filter((l) => l.description?.trim() || l.rate);

/** The lines of a quotation or invoice: what, how many, at what price. */
export default function BillLines({ value, onChange }) {
  const lines = value?.length ? value : [BLANK];
  const set = (i, patch) => onChange(lines.map((l, n) => (n === i ? { ...l, ...patch } : l)));
  return (
    <div className="space-y-2">
      {lines.map((l, i) => (
        <div key={i} className="grid grid-cols-[4.5rem_minmax(0,1fr)_auto] items-center gap-2 rounded-xl border border-line-strong bg-ink-2/60 p-2.5 sm:grid-cols-[minmax(0,1fr)_4.5rem_7rem_6.5rem_auto]">
          <input className="input col-span-3 sm:col-span-1" aria-label={`Line ${i + 1} description`} placeholder="Work or item" value={l.description} onChange={(e) => set(i, { description: e.target.value })} />
          <input className="input px-2 text-right" type="number" onFocus={(e) => e.target.select()} min="0" step="any" inputMode="decimal" aria-label={`Line ${i + 1} quantity`} placeholder="Qty" value={l.quantity} onChange={(e) => set(i, { quantity: e.target.value })} />
          <input className="input px-2 text-right" type="number" onFocus={(e) => e.target.select()} min="0" step="any" inputMode="decimal" aria-label={`Line ${i + 1} price`} placeholder="Price" value={l.rate} onChange={(e) => set(i, { rate: e.target.value })} />
          <span className="col-span-2 truncate px-1 text-right text-sm font-medium tabular-nums text-white sm:col-span-1">{exact(lineAmount(l))}</span>
          <button type="button" disabled={lines.length === 1} onClick={() => onChange(lines.filter((_, n) => n !== i))} aria-label={`Remove line ${i + 1}`} className="col-start-3 grid h-9 w-9 place-items-center rounded-lg text-slate-500 transition hover:bg-rose/10 hover:text-rose disabled:opacity-25 sm:col-start-auto"><Trash2 className="h-4 w-4" /></button>
        </div>
      ))}
      <button type="button" onClick={() => onChange([...lines, BLANK])} className="inline-flex min-h-9 items-center gap-1 text-sm text-cyan hover:underline"><Plus className="h-4 w-4" /> Add a line</button>
    </div>
  );
}

/** Running total while typing. The saved amounts are worked out by the server. */
export function BillTotal({ values: v }) {
  const subtotal = filledLines(v.items).reduce((n, l) => n + lineAmount(l), 0);
  const gst = Math.round((subtotal - Number(v.discount || 0)) * Number(v.gst_rate || 0)) / 100;
  const rows = [["Subtotal", subtotal], Number(v.discount) > 0 && ["Discount", -v.discount], gst > 0 && [`GST ${Number(v.gst_rate)}%`, gst]].filter(Boolean);
  return (
    <dl className="mt-5 space-y-1.5 rounded-xl border border-line bg-white/[0.03] p-4 text-sm tabular-nums">
      {rows.map(([k, n]) => <div key={k} className="flex justify-between gap-4 text-slate-400"><dt>{k}</dt><dd>{n < 0 ? `− ${exact(-n)}` : exact(n)}</dd></div>)}
      <div className="flex justify-between gap-4 border-t border-line pt-2 text-base font-semibold text-white"><dt>Total</dt><dd>{exact(subtotal - Number(v.discount || 0) + gst)}</dd></div>
    </dl>
  );
}

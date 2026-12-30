import { exact } from "../lib/utils";

export const BLANK = { description: "", quantity: "1", rate: "" };
export const lineAmount = (l) => Math.round(Number(l.quantity || 0) * Number(l.rate || 0) * 100) / 100;
export const filledLines = (lines) => (lines || []).filter((l) => l.description?.trim() || l.rate);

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

import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { CheckCircle2 } from "lucide-react";
import { adminApi } from "../lib/api";
import { cn, daysUntil, formatDate, isoDay, price } from "../lib/utils";
import { Button, Empty } from "./ui";

export const useAccounting = () => useQuery({ queryKey: ["admin", "accounting"], queryFn: () => adminApi("/accounting/") });
export const useBillingSettings = () => useQuery({ queryKey: ["admin", "billing-settings"], queryFn: () => adminApi("/billing-settings/"), staleTime: 60_000 });

export const METHODS = [["bank", "Bank transfer"], ["upi", "UPI"], ["cash", "Cash"], ["card", "Card"], ["cheque", "Cheque"], ["other", "Other"]];

/** Opens the payment form on the Billing page with this invoice filled in. */
export const paymentFor = (invoice) => ["/admin/billing", { state: { draft: { invoice: invoice.id, amount: invoice.balance, paid_on: isoDay(), method: "bank" } } }];

export const whenDue = (date) => {
  if (!date) return "No due date";
  const days = daysUntil(date);
  return days < 0 ? `${-days} ${days === -1 ? "day" : "days"} late` : days === 0 ? "Due today" : `Due ${formatDate(date, { day: "numeric", month: "short" })}`;
};

/** Unpaid invoices, the most urgent first. */
export function ToCollect({ invoices }) {
  if (!invoices.length) return <Empty icon={CheckCircle2} title="Nothing to collect">Every invoice you sent is paid.</Empty>;
  return (
    <ul className="rows-in divide-y divide-line">
      {invoices.map((i) => {
        const [to, options] = paymentFor(i);
        return (
          <li key={i.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 py-3 first:pt-0 last:pb-0">
            <Link to={`/admin/invoices/${i.id}`} className="group min-w-0 flex-1 basis-40">
              <span className="block truncate text-sm font-medium text-white group-hover:underline">{i.client_name}</span>
              <span className="block truncate text-xs text-slate-500">{i.number} · <span className={cn(i.state === "overdue" && "text-rose")}>{whenDue(i.due_on)}</span></span>
            </Link>
            <span className="text-sm font-semibold tabular-nums text-white">{price(i.balance)}</span>
            <Link to={to} {...options} className="inline-flex min-h-9 items-center rounded-xl border border-line-strong px-3 text-xs font-medium text-slate-200 transition hover:border-brand/50 hover:bg-white/5">Record payment</Link>
          </li>
        );
      })}
    </ul>
  );
}

export function LoadFailed({ retry }) {
  return <Empty title="This couldn't be loaded"><Button className="mt-3" variant="ghost" onClick={retry}>Try again</Button></Empty>;
}

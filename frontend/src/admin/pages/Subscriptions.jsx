import { useState } from "react";
import { useSearchParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { motion } from "framer-motion";
import { AppWindow, Building2, CalendarClock, CalendarDays, CalendarRange, Check, CloudCog, CreditCard, ExternalLink, Globe, LayoutGrid, Mail, Package, Pencil, RefreshCw, Sparkles, Trash2 } from "lucide-react";
import { adminApi } from "../../lib/api";
import { cn, daysUntil, formatDate, price } from "../../lib/utils";
import ResourcePage from "../ResourcePage";
import { Badge, Button, PageTitle, Ring, StatCard, StatusBadge, Tabs, useToast } from "../ui";

const KINDS = {
  ai: ["AI tools", Sparkles, "#8b5cf6", "Assistants, coding tools, API credits"],
  domain: ["Domains", Globe, "#02a1f2", "Domain names, yours and your clients'"],
  hosting: ["Hosting & cloud", CloudCog, "#0ea5a4", "Servers, storage, email hosting"],
  software: ["Software", AppWindow, "#f59e0b", "Design, office and other apps"],
  other: ["Other", Package, "#64748b", "Anything else you pay for regularly"],
};
const STATUS = [["active", "Active"], ["trial", "Trial"], ["paused", "Paused"], ["cancelled", "Cancelled"]];
const CYCLES = [["monthly", "Every month", "/ month", 30], ["quarterly", "Every 3 months", "/ 3 months", 91], ["half_yearly", "Every 6 months", "/ 6 months", 182], ["yearly", "Every year", "/ year", 365], ["two_yearly", "Every 2 years", "/ 2 years", 730], ["three_yearly", "Every 3 years", "/ 3 years", 1095], ["once", "One-time payment", "once", 0]];
const CURRENCY = [["INR", "₹ Rupees"], ["USD", "$ US dollars"], ["EUR", "€ Euros"], ["GBP", "£ Pounds"]];

const FIELDS = [
  { name: "category", label: "Type", type: "select", options: Object.entries(KINDS).map(([k, [l]]) => [k, l]) },
  { name: "name", label: "Name", required: true, placeholder: "The tool, or the domain name" },
  { name: "provider", label: "Bought from", placeholder: "Company or registrar" },
  { name: "plan", label: "Plan", placeholder: "Pro, Team, 5 seats…" },
  { name: "cost", label: "Price", type: "number", step: "0.01", help: "Goes into Expenses each time it is due. Prices in other currencies don't." },
  { name: "currency", label: "Currency", type: "select", options: CURRENCY },
  { name: "cycle", label: "Paid", type: "select", options: CYCLES },
  { name: "next_renewal", label: "Renews or expires on", type: "date", hidden: (v) => v.cycle === "once" },
  { name: "status", label: "Status", type: "select", options: STATUS },
  { name: "auto_renew", label: "Renews by itself", type: "bool", hidden: (v) => v.cycle === "once" },
  { name: "account_email", label: "Account email", type: "email", help: "The login it's registered under. Don't store passwords here." },
  { name: "payment_method", label: "Paid with", placeholder: "Company card, UPI…" },
  { name: "website", label: "Where to manage it", type: "url", placeholder: "https://" },
  { name: "client", label: "Bought for a client", type: "client" },
  { name: "started_on", label: "Started on", type: "date", help: "Payments are counted from here, or from the day you add it" },
  { name: "notes", label: "Notes", type: "textarea", span: 2, rows: 3 },
];

function SubscriptionCard({ s, open, remove }) {
  const qc = useQueryClient();
  const toast = useToast();
  const [, I, color] = KINDS[s.category] || KINDS.other;
  const [, , per, length] = CYCLES.find(([k]) => k === s.cycle);
  const renews = s.next_renewal && s.cycle !== "once" && s.status !== "cancelled";
  const days = renews ? daysUntil(s.next_renewal) : null;
  const tone = days === null ? color : days < 0 ? "#EF4444" : days <= 14 ? "#F59E0B" : color;
  const renew = useMutation({
    mutationFn: () => adminApi(`/subscriptions/${s.id}/renew/`, { method: "POST" }),
    onSuccess: (r) => {
      qc.invalidateQueries({ queryKey: ["admin"] }); // the payment goes into Expenses too
      toast(`Renewed. Next date: ${formatDate(r.next_renewal)}`);
    },
    onError: (e) => toast(e.message, "error"),
  });
  const quiet = "grid h-10 w-10 place-items-center rounded-lg text-slate-400 transition hover:bg-white/5 hover:text-white";
  return (
    <motion.article layout className={cn("card group flex min-w-0 flex-col overflow-hidden p-5 transition-[border-color,opacity] duration-300 hover:border-line-strong", (s.status === "cancelled" || s.status === "paused") && "opacity-65")}>
      <span aria-hidden className="grow-in absolute inset-x-0 top-0 h-1" style={{ background: `linear-gradient(90deg, ${color}, transparent)` }} />
      <div className="flex items-start gap-3">
        <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl transition duration-300 group-hover:-rotate-6 group-hover:scale-110" style={{ color, background: `color-mix(in srgb, ${color} 15%, transparent)` }}><I className="h-5 w-5" /></span>
        <div className="min-w-0 flex-1">
          <h3 className="break-words font-semibold leading-snug">{s.name}</h3>
          <p className="truncate text-xs text-slate-500">{[s.provider, s.plan].filter(Boolean).join(" · ") || s.category_label}</p>
        </div>
        <StatusBadge value={s.status} />
      </div>
      <div className="mt-5 flex items-center justify-between gap-4">
        <div className="min-w-0">
          <div className="font-display text-2xl font-bold text-white">{price(s.cost, s.currency)}<span className="ml-1 font-sans text-xs font-normal text-slate-500">{s.cost != null && per}</span></div>
          {renews ? (
            <div className="mt-1 flex items-center gap-1.5 text-xs text-slate-400"><RefreshCw className={cn("h-3.5 w-3.5 shrink-0", s.auto_renew ? "text-mint transition-transform duration-700 group-hover:rotate-180" : "text-slate-500")} />{s.auto_renew ? "Renews" : "Expires"} {formatDate(s.next_renewal)}</div>
          ) : <div className="mt-1 text-xs text-slate-500">{s.cycle === "once" ? "Nothing to renew" : s.status === "cancelled" ? "Won't renew" : "No renewal date yet"}</div>}
        </div>
        {days !== null && (
          // the ring fills as the renewal gets closer
          <Ring size={66} color={tone} value={days <= 0 ? 100 : Math.max(4, 100 - (days / length) * 100)}>
            <span className="block text-base font-bold text-white">{Math.abs(days)}</span><span className="text-[9px] uppercase tracking-wide text-slate-400">{days < 0 ? "late" : days === 1 ? "day" : "days"}</span>
          </Ring>
        )}
      </div>
      {(s.client_name || s.account_email) && (
        <div className="mt-4 space-y-1 text-xs text-slate-400">
          {s.client_name && <p className="flex items-center gap-1.5"><Building2 className="h-3.5 w-3.5 shrink-0 text-slate-500" /><span className="truncate">For {s.client_name}</span></p>}
          {s.account_email && <p className="flex items-center gap-1.5"><Mail className="h-3.5 w-3.5 shrink-0 text-slate-500" /><span className="truncate">{s.account_email}</span></p>}
        </div>
      )}
      <div className="mt-auto flex items-center gap-1 pt-4">
        {renews && <Button size="sm" variant={days <= 14 ? "primary" : "ghost"} className="mr-auto min-h-10" loading={renew.isPending} onClick={() => renew.mutate()}><Check className="h-3.5 w-3.5" /> Mark renewed</Button>}
        <span className={cn("flex", !renews && "ml-auto")}>
          {s.website && <a href={s.website} target="_blank" rel="noreferrer" className={quiet} aria-label={`Open ${s.name}`}><ExternalLink className="h-4 w-4" /></a>}
          <button type="button" className={quiet} onClick={open} aria-label={`Edit ${s.name}`}><Pencil className="h-4 w-4" /></button>
          <button type="button" className={cn(quiet, "hover:bg-rose/10 hover:text-rose")} onClick={remove} aria-label={`Delete ${s.name}`}><Trash2 className="h-4 w-4" /></button>
        </span>
      </div>
    </motion.article>
  );
}

/** Totals, then the kinds of subscription as big filter buttons. */
function Overview({ sum, kind, setKind }) {
  const tiles = [["", ["All", LayoutGrid, "#1e82e8"], sum.total], ...Object.entries(KINDS).map(([k, v]) => [k, v, sum.by_category[k] || 0])];
  const paid = (cycle) => {
    const [main, ...others] = sum.payments.filter((p) => p.cycle === cycle).sort((a) => (a.currency === "INR" ? -1 : 1));
    return {
      value: main ? price(main.amount, main.currency) : "₹0",
      hint: others.length ? `plus ${others.map((p) => price(p.amount, p.currency)).join(" and ")}` : main ? `${main.count} paid ${CYCLES.find(([c]) => c === cycle)[1].toLowerCase()}` : "None",
    };
  };
  const rest = sum.payments.filter((p) => !["monthly", "yearly"].includes(p.cycle));
  return (
    <>
      <div className="mb-4 grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        <StatCard icon={CalendarDays} label="Monthly payments" tone="#8B5CF6" {...paid("monthly")} />
        <StatCard icon={CalendarRange} label="Yearly payments" tone="#1E82E8" {...paid("yearly")} delay={0.04} />
        <StatCard icon={CreditCard} label="Active" value={sum.active} hint={`${sum.total} in the list`} tone="#10B981" delay={0.07} />
        <StatCard icon={CalendarClock} label="Renewing within 30 days" value={sum.due_count} hint={sum.overdue ? `${sum.overdue} with a date that has passed` : "None overdue"} tone={sum.overdue ? "#EF4444" : "#F59E0B"} delay={0.14} />
      </div>
      {rest.length > 0 && <p className="mb-4 text-sm text-slate-400">Also paid: {rest.map((p) => `${price(p.amount, p.currency)} ${p.cycle === "once" ? "one time" : CYCLES.find(([c]) => c === p.cycle)[1].toLowerCase()}`).join(", ")}</p>}
      <div role="group" aria-label="Type" className="rows-in mb-5 grid grid-cols-2 gap-2 sm:grid-cols-3 xl:grid-cols-6">
        {tiles.map(([k, [label, I, color], n]) => {
          const on = kind === k;
          return (
            <button key={k} type="button" aria-pressed={on} onClick={() => setKind(k)} className={cn("group relative flex min-w-0 items-center gap-2.5 rounded-2xl border px-3 py-2.5 text-left transition duration-300 hover:-translate-y-0.5", on ? "border-transparent" : "border-line bg-panel/60 hover:border-line-strong")}>
              {on && <motion.span layoutId="sub-kind" className="absolute inset-0 rounded-2xl" style={{ background: `color-mix(in srgb, ${color} 18%, transparent)`, boxShadow: `inset 0 0 0 1.5px ${color}` }} transition={{ type: "spring", stiffness: 380, damping: 32 }} />}
              <span className="relative grid h-9 w-9 shrink-0 place-items-center rounded-xl transition duration-300 group-hover:-rotate-12 group-hover:scale-110" style={{ color, background: `color-mix(in srgb, ${color} 15%, transparent)` }}><I className="h-4 w-4" /></span>
              <span className="relative min-w-0"><span className="block truncate text-xs text-slate-400">{label}</span><span className="block font-display text-lg font-bold leading-tight text-white">{n}</span></span>
            </button>
          );
        })}
      </div>
    </>
  );
}

function Starters({ open }) {
  return (
    <div className="card rise-in p-6 text-center sm:p-10">
      <h2 className="text-xl font-bold">Add what you pay for</h2>
      <p className="mx-auto mt-2 max-w-md text-sm text-slate-400">Put your AI tools, domains and hosting here to see what they cost each month and year, and when each one renews. What are you adding first?</p>
      <div className="rows-in mx-auto mt-6 grid max-w-3xl gap-3 sm:grid-cols-2">
        {Object.entries(KINDS).slice(0, 4).map(([k, [label, I, color, about]]) => (
          <button key={k} type="button" onClick={() => open({ category: k, ...(k === "domain" && { cycle: "yearly" }) })} className="group flex items-center gap-3 rounded-2xl border border-line bg-white/[0.02] p-4 text-left transition duration-300 hover:-translate-y-1 hover:border-line-strong">
            <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl transition duration-300 group-hover:-rotate-12 group-hover:scale-110" style={{ color, background: `color-mix(in srgb, ${color} 15%, transparent)` }}><I className="h-5 w-5" /></span>
            <span className="min-w-0"><span className="block font-medium text-white">{label}</span><span className="block text-xs text-slate-500">{about}</span></span>
          </button>
        ))}
      </div>
    </div>
  );
}

function Subscribers() {
  return (
    <ResourcePage
      embedded title="Subscribers" endpoint="subscribers" rowTitle={(r) => r.email} defaults={{ is_active: true }}
      filters={[{ name: "is_active", label: "Status", options: [["true", "Active"], ["false", "Unsubscribed"]] }]}
      fields={[{ name: "email", label: "Email", type: "email", required: true, span: 2 }, { name: "is_active", label: "Active", type: "bool" }]}
      columns={[
        { key: "email", label: "Email" },
        { key: "is_active", label: "Status", render: (r) => <Badge tone={r.is_active ? "green" : "gray"}>{r.is_active ? "Active" : "Unsubscribed"}</Badge> },
        { key: "created_at", label: "Joined", render: (r) => formatDate(r.created_at) },
      ]}
      empty="People who sign up for blog updates on the website appear here."
    />
  );
}

export default function Subscriptions() {
  const [params, setParams] = useSearchParams();
  const tab = params.get("tab") === "subscribers" ? "subscribers" : "paid";
  const [kind, setKind] = useState("");
  const { data: sum } = useQuery({ queryKey: ["admin", "subscriptions", "summary"], queryFn: () => adminApi("/subscriptions/summary/") });
  return (
    <div>
      <PageTitle title="Subscriptions" subtitle="AI tools, domains, hosting and software you pay for, and the people who subscribe to your blog" />
      <Tabs className="mb-5 w-fit max-w-full" value={tab} onChange={(t) => setParams(t === "paid" ? {} : { tab: t }, { replace: true })}
        tabs={[["paid", "What we pay for", sum?.active], ["subscribers", "Blog subscribers", sum?.subscribers]]} />
      {tab === "subscribers" ? <Subscribers /> : (
        <>
          {sum?.total > 0 && <Overview sum={sum} kind={kind} setKind={setKind} />}
          <ResourcePage
            embedded title="Subscriptions" endpoint="subscriptions" fields={FIELDS} fixed={{ category: kind }}
            defaults={{ category: kind || "ai", status: "active", currency: "INR", cycle: kind === "domain" ? "yearly" : "monthly", auto_renew: true }}
            filters={[{ name: "status", label: "Status", options: STATUS }, { name: "cycle", label: "Paid", options: CYCLES }]}
            toPayload={(v) => (v.cycle === "once" ? { ...v, next_renewal: null } : v)}
            card={(s, on) => <SubscriptionCard key={s.id} s={s} {...on} />}
            emptyContent={sum && sum.total === 0 ? (open) => <Starters open={open} /> : null}
          />
        </>
      )}
    </div>
  );
}

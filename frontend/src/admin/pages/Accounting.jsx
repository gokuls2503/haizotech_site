import { useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { motion } from "framer-motion";
import { ArrowRight, CalendarDays, CalendarRange, ChartColumn, HandCoins, Landmark, Sun, Table2 } from "lucide-react";
import { cn, formatDate, isoDay, money, price, shortMoney } from "../../lib/utils";
import { LoadFailed, ToCollect, useAccounting } from "../money";
import ResourcePage from "../ResourcePage";
import { Badge, Empty, PageTitle, Progress, Segmented, Spinner, StatCard, Tabs } from "../ui";

const RANGES = { daily: ["Daily", "the last 14 days"], weekly: ["Weekly", "the last 12 weeks"], monthly: ["Monthly", "the last 12 months"] };
const day = (iso) => new Date(`${iso}T00:00`);
const longName = (iso, range) =>
  range === "monthly" ? formatDate(day(iso), { month: "long", year: "numeric" })
    : range === "weekly" ? `Week from ${formatDate(day(iso), { day: "numeric", month: "short" })}`
      : formatDate(day(iso), { weekday: "short", day: "numeric", month: "short" });

/** The next round number at or above the highest amount, split into a few even steps. */
function axis(max) {
  if (!max) return [0, 1000];
  const raw = max / 4, power = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 2.5, 5, 10].find((n) => n * power >= raw) * power;
  return Array.from({ length: Math.ceil(max / step) + 1 }, (_, i) => i * step);
}

/** One column per day, week or month. Each column can be pointed at, tapped or reached with the keyboard. */
function Received({ points, range }) {
  const [on, setOn] = useState(null);
  const amounts = points.map((p) => Number(p.amount));
  const ticks = axis(Math.max(...amounts)), top = ticks.at(-1), last = points.length - 1;
  // the day or month name sits under its column; the month or year only where it changes
  const small = (i) => formatDate(day(points[i].start), range === "monthly" ? { year: "numeric" } : { month: "short" });
  return (
    <div className="flex gap-2" onPointerLeave={() => setOn(null)}>
      <div aria-hidden className="relative h-52 w-11 shrink-0 text-right text-[11px] tabular-nums text-slate-500">
        {ticks.map((t) => <span key={t} className="absolute right-0 -translate-y-1/2" style={{ top: `${100 - (t / top) * 100}%` }}>{shortMoney(t)}</span>)}
      </div>
      <div className="relative min-w-0 flex-1">
        <div aria-hidden className="absolute inset-x-0 top-0 h-52">{ticks.map((t) => <span key={t} className={cn("absolute inset-x-0 h-px", t ? "bg-line" : "bg-line-strong")} style={{ top: `${100 - (t / top) * 100}%` }} />)}</div>
        <ul className="relative flex">
          {points.map((p, i) => (
            <li key={p.start} className="min-w-0 flex-1">
              <button type="button" aria-label={`${longName(p.start, range)}: ${price(p.amount)}`} onPointerEnter={() => setOn(i)} onClick={() => setOn(i)} onFocus={() => setOn(i)} onBlur={() => setOn(null)} className="block w-full rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-brand">
                <span className={cn("flex h-52 items-end justify-center rounded-t-lg transition-colors", on === i && "bg-white/[0.05]")}>
                  <motion.span className="block w-[62%] max-w-6 rounded-t" style={{ background: "var(--accent)" }} initial={{ height: 0 }} animate={{ height: `${(amounts[i] / top) * 100}%`, opacity: on === null || on === i ? 1 : 0.45 }} transition={{ height: { delay: i * 0.03, duration: 0.6, ease: [0.22, 1, 0.36, 1] }, opacity: { duration: 0.15 } }} />
                </span>
                <span aria-hidden className={cn("mt-2 block text-center text-[11px] leading-tight", i === last ? "font-semibold text-white" : "text-slate-400")}>
                  {formatDate(day(p.start), range === "monthly" ? { month: "short" } : { day: "numeric" })}
                  <span className="block h-3.5 whitespace-nowrap text-[10px] font-normal text-slate-500">{(i === 0 || small(i) !== small(i - 1)) && small(i)}</span>
                </span>
              </button>
            </li>
          ))}
        </ul>
        {on !== null && (
          <div role="status" className="pointer-events-none absolute top-0 z-10 whitespace-nowrap rounded-xl border border-line-strong bg-panel px-3 py-2 shadow-xl"
            style={{ left: `${((on + 0.5) / points.length) * 100}%`, transform: `translateX(-${(on / last) * 100}%)` }}>
            <div className="font-semibold text-white">{price(points[on].amount)}</div>
            <div className="text-xs text-slate-400">{longName(points[on].start, range)}{on === last && " so far"}</div>
          </div>
        )}
      </div>
    </div>
  );
}

function ReceivedTable({ points, range }) {
  return (
    <div className="max-h-72 overflow-auto scroll-thin">
      <table className="w-full text-sm">
        <thead><tr className="border-b border-line text-left text-xs text-slate-500"><th className="py-2 font-medium">{{ daily: "Day", weekly: "Week", monthly: "Month" }[range]}</th><th className="py-2 text-right font-medium">Received</th></tr></thead>
        <tbody>{[...points].reverse().map((p) => <tr key={p.start} className="border-b border-line last:border-0"><td className="py-2 text-slate-300">{longName(p.start, range)}</td><td className="py-2 text-right tabular-nums text-white">{price(p.amount)}</td></tr>)}</tbody>
      </table>
    </div>
  );
}

function Block({ title, to, link, delay = 0, className, children }) {
  return (
    <section className={cn("card rise-in min-w-0 p-4 sm:p-5", className)} style={{ animationDelay: `${delay}s` }}>
      <div className="mb-4 flex items-center justify-between gap-3">
        <h2 className="font-semibold">{title}</h2>
        {to && <Link to={to} className="group flex shrink-0 items-center gap-1 py-1 text-xs text-cyan">{link} <ArrowRight className="h-3 w-3 transition-transform group-hover:translate-x-1" /></Link>}
      </div>
      {children}
    </section>
  );
}

function Overview({ a }) {
  const [range, setRange] = useState("daily");
  const [view, setView] = useState("chart");
  const points = a[range];
  const sum = points.reduce((n, p) => n + Number(p.amount), 0);
  const got = Number(a.month.amount), spent = Number(a.spent.amount), left = got - spent;
  const by = a.spent.by_category;
  return (
    <>
      <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        {[[Sun, "Today", a.today, "yesterday", "#F59E0B"], [CalendarDays, "This week", a.week, "last week", "#1E82E8"], [CalendarRange, "This month", a.month, "last month", "#059669"]].map(([I, label, v, before, tone], i) => (
          <StatCard key={label} icon={I} label={label} value={money(v.amount)} hint={`${money(v.before)} ${before}`} tone={tone} delay={i * 0.07} />
        ))}
        <StatCard icon={Landmark} label="This financial year" value={money(a.year.amount)} hint={`Since ${formatDate(day(a.year.start))}`} tone="#6366F1" delay={0.21} />
      </div>

      <section className="card rise-in mt-4 p-4 sm:mt-6 sm:p-5" style={{ animationDelay: "0.15s" }}>
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0">
            <h2 className="font-semibold">Money received</h2>
            <p className="text-sm text-slate-400">{price(sum)} in {RANGES[range][1]}</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Segmented label="Period" value={range} onChange={setRange} options={Object.entries(RANGES).map(([k, [l]]) => [k, l])} />
            <Segmented label="Show as" value={view} onChange={setView} options={[["chart", "", ChartColumn], ["table", "", Table2]]} />
          </div>
        </div>
        {view === "table" ? <ReceivedTable points={points} range={range} /> : <Received key={range} points={points} range={range} />}
        {!sum && <p className="mt-3 text-center text-sm text-slate-500">Nothing received in this period. <Link to="/admin/invoices" className="text-cyan hover:underline">Record a payment on an invoice</Link></p>}
      </section>

      <div className="mt-4 grid gap-4 sm:mt-6 sm:gap-6 lg:grid-cols-2">
        <Block title="This month" to="/admin/accounting?tab=expenses" link="Expenses" delay={0.2}>
          <dl className="grid grid-cols-3 gap-3">
            {[["Received", got], ["Spent", spent], [left < 0 ? "Short by" : "Left over", Math.abs(left)]].map(([k, v], i) => (
              <div key={k} className={cn("min-w-0", i && "border-l border-line pl-3")}><dt className="text-xs text-slate-400">{k}</dt><dd className={cn("mt-1 break-words text-sm font-semibold sm:text-xl", i === 2 && left < 0 ? "text-rose" : "text-white")}>{money(v)}</dd></div>
            ))}
          </dl>
          {by.length > 0 ? (
            <ul className="mt-6 space-y-3">
              {by.map((c) => <li key={c.category}><div className="mb-1.5 flex justify-between gap-3 text-xs"><span className="truncate text-slate-400">{c.category}</span><span className="tabular-nums text-white">{price(c.amount)}</span></div><Progress value={(c.amount / by[0].amount) * 100} color="var(--accent)" /></li>)}
            </ul>
          ) : <p className="mt-6 text-sm text-slate-500">No expenses entered this month. <Link to="/admin/accounting?tab=expenses&new=1" className="text-cyan hover:underline">Add one</Link></p>}
        </Block>

        <Block title={a.owed.count ? `To collect: ${price(a.owed.amount)}` : "To collect"} to="/admin/invoices" link="Invoices" delay={0.25}>
          {a.overdue.count > 0 && <p className="mb-4 rounded-xl bg-rose/10 px-3 py-2 text-sm text-rose">{price(a.overdue.amount)} is overdue on {a.overdue.count} {a.overdue.count === 1 ? "invoice" : "invoices"}</p>}
          <ToCollect invoices={a.to_collect} />
          {a.quotes.count > 0 && (
            <Link to="/admin/quotations" className="group mt-4 flex items-center justify-between gap-3 rounded-xl border border-line px-3 py-2.5 text-sm text-slate-400 transition hover:border-line-strong hover:text-white">
              <span>{a.quotes.count} sent {a.quotes.count === 1 ? "quotation is" : "quotations are"} waiting for an answer: <b className="font-semibold text-white">{money(a.quotes.amount)}</b></span><ArrowRight className="h-4 w-4 shrink-0 transition-transform group-hover:translate-x-1" />
            </Link>
          )}
        </Block>

        <Block title="Latest payments" to="/admin/invoices" link="Invoices" delay={0.3} className="lg:col-span-2">
          {a.recent.length ? (
            <ul className="rows-in divide-y divide-line">
              {a.recent.map((p) => (
                <li key={p.id} className="flex items-center gap-3 py-2.5 first:pt-0 last:pb-0">
                  <span className="min-w-0 flex-1"><span className="block truncate text-sm text-white">{p.client_name}</span><span className="block truncate text-xs text-slate-500">{formatDate(p.paid_on)} · {p.method_label}{p.invoice_number && ` · ${p.invoice_number}`}</span></span>
                  <span className="text-sm font-semibold tabular-nums text-white">{price(p.amount)}</span>
                </li>
              ))}
            </ul>
          ) : <Empty icon={HandCoins} title="No payments yet">They show here once you record them on an invoice.</Empty>}
        </Block>
      </div>
    </>
  );
}

const CATEGORIES = [["salary", "Salaries"], ["rent", "Rent & bills"], ["software", "Software & hosting"], ["equipment", "Equipment"], ["travel", "Travel"], ["marketing", "Marketing"], ["tax", "Taxes & fees"], ["other", "Other"]];

function Expenses() {
  return (
    <ResourcePage
      embedded title="Expenses" endpoint="expenses" defaults={{ spent_on: isoDay(), category: "other" }}
      filters={[{ name: "category", label: "Type", options: CATEGORIES }]}
      fields={[
        { name: "title", label: "What for", required: true, span: 2, placeholder: "Office rent, laptop…" },
        { name: "amount", label: "Amount (₹)", type: "number", required: true, min: 0.01, step: "0.01" },
        { name: "spent_on", label: "Date", type: "date", required: true, max: isoDay() },
        { name: "category", label: "Type", type: "select", options: CATEGORIES },
        { name: "paid_to", label: "Paid to" },
        { name: "notes", label: "Notes", type: "textarea", span: 2, rows: 2 },
      ]}
      columns={[
        { key: "title", label: "Expense", render: (r) => <div className="min-w-0"><div className="font-medium text-white">{r.title}</div><div className="truncate text-xs text-slate-500">{[r.paid_to, r.subscription && "From Subscriptions"].filter(Boolean).join(" · ")}</div></div> },
        { key: "amount", label: "Amount", className: "tabular-nums", render: (r) => price(r.amount) },
        { key: "spent_on", label: "Date", className: "whitespace-nowrap", render: (r) => formatDate(r.spent_on) },
        { key: "category", label: "Type", render: (r) => <Badge>{r.category_label}</Badge> },
      ]}
      empty="Subscriptions are added here by themselves when they are due. Add anything else the company spends to see what is left over each month."
    />
  );
}

export default function Accounting() {
  const [params, setParams] = useSearchParams();
  const tab = params.get("tab") === "expenses" ? "expenses" : "overview";
  const { data: a, isError, refetch } = useAccounting();
  return (
    <div>
      <PageTitle title="Accounting" subtitle="Money received each day, week and month, what is still owed, and what was spent" />
      <Tabs className="mb-5 w-fit max-w-full" value={tab} onChange={(t) => setParams(t === "overview" ? {} : { tab: t }, { replace: true })} tabs={[["overview", "Sales overview"], ["expenses", "Expenses"]]} />
      {tab === "expenses" ? <Expenses /> : a ? <Overview a={a} /> : isError ? <LoadFailed retry={refetch} /> : <div className="grid h-[40vh] place-items-center"><Spinner /></div>}
    </div>
  );
}

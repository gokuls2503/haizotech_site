import { useState } from "react";
import { ArrowDownLeft, ArrowUpRight, HandCoins, Landmark, Pencil, Plus, ReceiptText, Trash2 } from "lucide-react";
import { cn, formatDate, isoDay, money, price } from "../../lib/utils";
import { DeleteRow, ExpenseDrawer, IncomeDrawer } from "../entries";
import { LoadFailed, SaveDrawer, useBankAccounts } from "../money";
import ResourcePage from "../ResourcePage";
import { Badge, Button, Empty, RowsLoading, StatCard, Tabs } from "../ui";

const DIRECTIONS = [["in", "Money in"], ["out", "Money out"]];
const ACCOUNT = [
  { name: "name", label: "Account name", required: true, placeholder: "HDFC current account" },
  { name: "last_digits", label: "Last 4 digits" },
  { name: "opening_balance", label: "Starting balance (₹)", type: "number", step: "0.01", help: "What was in it before the first transaction you enter here" },
  { name: "notes", label: "Notes", type: "textarea", span: 2, rows: 2 },
];
const signed = (n) => (n < 0 ? `−${money(-n)}` : money(n));

export default function Bank() {
  const { data: accounts, isError, refetch } = useBankAccounts();
  const [chosen, setChosen] = useState(null);
  const [form, setForm] = useState(null); // the account being edited, or {} for a new one
  const [deleting, setDeleting] = useState(null);
  const [entry, setEntry] = useState({}); // { kind: "income" | "expense", id? }
  if (!accounts) return isError ? <LoadFailed retry={refetch} /> : <div className="card"><RowsLoading /></div>;
  const a = accounts.find((x) => x.id === chosen) || accounts[0];
  const drawer = <SaveDrawer open={!!form} onClose={() => setForm(null)} title={form?.id ? "Edit account" : "New bank account"} fields={ACCOUNT} start={form || {}}
    path={form?.id ? `/bank-accounts/${form.id}/` : "/bank-accounts/"} method={form?.id ? "PATCH" : "POST"} saved={form?.id ? "Saved" : "Account added"} />;
  if (!a) return <><Empty icon={Landmark} title="No bank account yet"><p>Add your account to record what comes in and goes out of it.</p><Button className="mt-4" onClick={() => setForm({})}><Plus className="h-4 w-4" /> Add bank account</Button></Empty>{drawer}</>;
  const close = () => setEntry(({ id }) => ({ id }));
  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center gap-2">
        {accounts.length > 1
          ? <Tabs className="max-w-full" value={a.id} onChange={setChosen} tabs={accounts.map((x) => [x.id, x.name])} />
          : <h2 className="min-w-0 break-words text-lg font-semibold">{a.name}</h2>}
        {a.last_digits && <span className="font-mono text-xs text-slate-500">••{a.last_digits}</span>}
        <div className="flex flex-wrap gap-2 sm:ml-auto">
          <Button variant="ghost" onClick={() => setForm(a)} aria-label={`Edit ${a.name}`}><Pencil className="h-4 w-4" /></Button>
          <Button variant="ghost" onClick={() => setDeleting(a)} aria-label={`Delete ${a.name}`}><Trash2 className="h-4 w-4" /></Button>
          <Button variant="ghost" onClick={() => setForm({})}><Plus className="h-4 w-4" /> Add account</Button>
        </div>
      </div>
      <div className="mb-5 grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-3">
        <div className="col-span-2 lg:col-span-1"><StatCard icon={Landmark} label="Balance" value={signed(Number(a.balance))} hint={`Started with ${signed(Number(a.opening_balance))}`} tone="#6366F1" /></div>
        <StatCard icon={ArrowDownLeft} label="In this month" value={money(a.month.in)} tone="#059669" delay={0.07} />
        <StatCard icon={ArrowUpRight} label="Out this month" value={money(a.month.out)} tone="#F59E0B" delay={0.14} />
      </div>
      <div className="mb-4 flex flex-wrap gap-2">
        <Button variant="ghost" onClick={() => setEntry({ kind: "income" })}><HandCoins className="h-4 w-4" /> Add income</Button>
        <Button variant="ghost" onClick={() => setEntry({ kind: "expense" })}><ReceiptText className="h-4 w-4" /> Add expense</Button>
      </div>
      <ResourcePage
        key={a.id} embedded title="Transactions" endpoint="bank-transactions" fixed={{ account: a.id }} defaults={{ direction: "in", date: isoDay() }}
        toPayload={(v) => ({ ...v, account: a.id })} rowTitle={(r) => `${r.name}, ${price(r.amount)}`}
        editElsewhere={(r) => { if (r.payment || r.expense) { setEntry({ kind: r.payment ? "income" : "expense", id: r.payment || r.expense }); return true; } }}
        deleteNote={(r) => (r.payment || r.expense) && `It only leaves this account. To delete it completely, use the ${r.payment ? "Income" : "Expenses"} tab.`}
        filters={[{ name: "direction", label: "In or out", options: DIRECTIONS }]}
        fields={[
          { name: "title", label: "What was it", required: true, span: 2, placeholder: "Cash taken out, transfer from savings…", help: "Only for money that isn't income or an expense. Those have their own buttons, so they are counted in your sales and spending." },
          { name: "direction", label: "In or out", type: "select", options: DIRECTIONS },
          { name: "amount", label: "Amount (₹)", type: "number", required: true, min: 0.01, step: "0.01" },
          { name: "date", label: "Date", type: "date", required: true, max: isoDay() },
          { name: "reference", label: "Reference", placeholder: "UTR or cheque number" },
          { name: "notes", label: "Notes", type: "textarea", span: 2, rows: 2 },
        ]}
        columns={[
          { key: "name", label: "Transaction", render: (r) => <div className="min-w-0"><div className="font-medium text-white">{r.name}</div>{r.reference && <div className="truncate text-xs text-slate-500">{r.reference}</div>}</div> },
          { key: "amount", label: "Amount", className: "whitespace-nowrap", render: (r) => <span className={cn("font-medium tabular-nums", r.direction === "in" ? "text-mint" : "text-white")}>{r.direction === "in" ? "+" : "−"}{price(r.amount)}</span> },
          { key: "date", label: "Date", className: "whitespace-nowrap", render: (r) => formatDate(r.date) },
          { key: "kind", label: "Type", render: (r) => <Badge tone={r.payment ? "green" : "gray"}>{r.payment ? "Income" : r.expense ? "Expense" : r.direction === "in" ? "Other money in" : "Other money out"}</Badge> },
        ]}
        empty="Add income, an expense, or any other money that moved in this account."
      />
      {drawer}
      <IncomeDrawer open={entry.kind === "income"} id={entry.id} onClose={close} preset={{ account: a.id }} />
      <ExpenseDrawer open={entry.kind === "expense"} id={entry.id} onClose={close} preset={{ account: a.id }} />
      <DeleteRow row={deleting} endpoint="bank-accounts" name={(x) => x.name} onClose={() => setDeleting(null)}
        note={() => "The other transactions you typed in for this account are deleted with it. Your income and expenses stay."} />
    </div>
  );
}

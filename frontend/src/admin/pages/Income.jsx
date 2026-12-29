import { price, formatDate } from "../../lib/utils";
import { incomeNote, incomePayload, newIncome, useIncomeFields } from "../entries";
import { METHODS } from "../money";
import ResourcePage from "../ResourcePage";
import { Badge } from "../ui";

/** All money received: payments on invoices, and what is entered here. */
export default function Income() {
  return (
    <ResourcePage
      embedded title="Income" endpoint="payments" defaults={newIncome()} fields={useIncomeFields()} toPayload={incomePayload}
      rowTitle={(r) => `${price(r.amount)} from ${r.received_from}`} deleteNote={incomeNote}
      filters={[{ name: "method", label: "Paid by", options: METHODS }]}
      columns={[
        { key: "received_from", label: "From", render: (r) => <div className="min-w-0"><div className="font-medium text-white">{r.received_from}</div><div className="truncate text-xs text-slate-500">{[r.number, r.invoice_number, r.reference].filter(Boolean).join(" · ")}</div></div> },
        { key: "amount", label: "Amount", className: "tabular-nums", render: (r) => price(r.amount) },
        { key: "paid_on", label: "Received on", className: "whitespace-nowrap", render: (r) => formatDate(r.paid_on) },
        { key: "method", label: "Paid by", render: (r) => <Badge>{r.method_label}</Badge> },
        { key: "account", label: "Account", render: (r) => r.account_name || "—" },
      ]}
      empty="Add money you received from a project, a client or anywhere else, with the date it came in. Payments on invoices are listed here by themselves."
    />
  );
}

import { useState } from "react";
import { Link, useLocation, useNavigate, useParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft } from "lucide-react";
import { adminApi } from "../../lib/api";
import { isoDay } from "../../lib/utils";
import Bill, { BOXES, typedSums } from "../Bill";
import { filledLines } from "../BillLines";
import { useProjectOptions } from "../entries";
import { FormFields, useClientOptions } from "../Form";
import { LoadFailed, useBillingSettings } from "../money";
import { Button, Spinner, useToast } from "../ui";

const STATUS = [["draft", "Draft"], ["sent", "Sent"], ["cancelled", "Cancelled"]];
const SAVED = ["client", "number", "issued_on", "due_on", "gst_rate", "gst_type", "status", "project", "notes", ...BOXES.map(([name]) => name)];
const fresh = (s) => ({ status: "draft", issued_on: isoDay(), due_on: isoDay(s.payment_days), items: [], gst_rate: s.gst_rate, gst_type: "local", notes: s.invoice_terms });

function Editor({ start, s, id }) {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const qc = useQueryClient();
  const toast = useToast();
  const [values, setValues] = useState(start);
  const [errors, setErrors] = useState({});
  const { data: clients = [] } = useClientOptions();
  const { data: prospects = [] } = useClientOptions(true);
  const { data: projects = [] } = useProjectOptions();
  const people = [...clients, ...prospects];
  const set = (patch) => setValues((v) => ({ ...v, ...patch }));
  const save = useMutation({
    mutationFn: (body) => adminApi(id ? `/invoices/${id}/` : "/invoices/", { method: id ? "PATCH" : "POST", body }),
    onSuccess: (row) => { qc.invalidateQueries({ queryKey: ["admin"] }); toast(id ? "Saved" : `Invoice ${row.number} created`); navigate(`/admin/invoices/${row.id}`, { replace: true }); },
    onError: (e) => { setErrors(e.data && typeof e.data === "object" ? e.data : {}); toast(e.message, "error"); },
  });
  const submit = (e) => {
    e.preventDefault();
    setErrors({});
    save.mutate({ ...Object.fromEntries(SAVED.filter((k) => values[k] !== undefined).map((k) => [k, values[k]])), items: filledLines(values.items), gst_rate: values.gst_rate || "0", discount: values.discount || "0" });
  };
  const fields = [
    { name: "gst_rate", label: "GST (%)", type: "number", min: 0, step: "0.01", placeholder: "0", help: "18 prints CGST 9% and SGST 9%, or IGST 18%. 0 for no GST" },
    { name: "gst_type", label: "Kind of GST", type: "select", options: [["local", "CGST + SGST (same state)"], ["interstate", "IGST (another state)"]] },
    { name: "discount", label: "Discount (₹)", type: "number", min: 0, step: "0.01", placeholder: "0", help: "Gets its own line on the bill" },
    { name: "due_on", label: "Payment due", type: "date" },
    { name: "status", label: "Status", type: "select", options: STATUS },
    { name: "project", label: "Project", type: "select", numeric: true, allowEmpty: true, options: projects.map((p) => [p.id, `${p.code} · ${p.name}`]) },
    { name: "notes", label: "Terms or notes", type: "textarea", span: 2, rows: 3, help: "Printed under the bill" },
  ];
  const elsewhere = Object.entries(errors).filter(([k]) => !fields.some((f) => f.name === k));
  const buttons = <><Button type="button" variant="ghost" onClick={() => navigate(id ? `/admin/invoices/${id}` : "/admin/invoices")}>Cancel</Button><Button type="submit" loading={save.isPending}>Save invoice</Button></>;
  return (
    <form onSubmit={submit} className="mx-auto max-w-[820px]">
      <div className="mb-5 flex flex-wrap items-center gap-2">
        <Link to="/admin/invoices" className="group inline-flex min-h-10 items-center gap-1.5 text-sm text-slate-400 hover:text-white"><ArrowLeft className="h-4 w-4 transition-transform group-hover:-translate-x-1" /> Invoices</Link>
        <h1 className="mr-auto min-w-0 truncate font-semibold text-white">{id ? `Edit ${start.number}` : "New invoice"}</h1>
        <div className="flex gap-2">{buttons}</div>
      </div>
      {elsewhere.length > 0 && <ul role="alert" className="mb-4 space-y-1 rounded-xl border border-rose/30 bg-rose/10 p-3 text-sm text-rose">{elsewhere.map(([k, e]) => <li key={k}>{[].concat(e)[0]}</li>)}</ul>}
      <Bill d={values} s={s} client={people.find((c) => c.id === values.client)} sums={typedSums(values)}
        edit={{ set, clients: people, onAddClient: () => navigate("/admin/clients?new=1", { state: { draft: values, from: pathname } }) }} />
      <section className="card mt-6 p-4 sm:p-6">
        <h2 className="mb-4 font-semibold">GST, due date and status</h2>
        <FormFields fields={fields} values={values} setValues={setValues} errors={errors} />
      </section>
      <div className="mt-5 flex flex-wrap justify-end gap-2">{buttons}</div>
    </form>
  );
}

/** A new invoice, or an existing one, filled in on the bill itself. */
export default function InvoiceForm() {
  const { id } = useParams();
  const draft = useLocation().state?.draft; // on the way back from adding a client
  const settings = useBillingSettings();
  const doc = useQuery({ queryKey: ["admin", "invoices", "one", id], queryFn: () => adminApi(`/invoices/${id}/`), enabled: !!id, retry: false });
  if (settings.isError || doc.isError) return <LoadFailed retry={() => { settings.refetch(); if (id) doc.refetch(); }} />;
  if (!settings.data || (id && !doc.data)) return <div className="grid h-[60vh] place-items-center"><Spinner /></div>;
  return <Editor key={id || "new"} id={id} s={settings.data} start={draft || doc.data || fresh(settings.data)} />;
}

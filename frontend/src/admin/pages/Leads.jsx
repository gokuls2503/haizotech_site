import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { motion } from "framer-motion";
import { Building2, Columns3, List, Mail, Phone, UserCheck } from "lucide-react";
import { adminApi } from "../../lib/api";
import { cn, formatDate, money, timeAgo } from "../../lib/utils";
import ResourcePage from "../ResourcePage";
import { Avatar, Badge, Button, Drawer, PageTitle, Segmented, Spinner, StatusBadge, useToast } from "../ui";
import { FormFields } from "../Form";

const STATUS = [["new", "New"], ["contacted", "Contacted"], ["qualified", "Qualified"], ["proposal", "Proposal sent"], ["won", "Won"], ["lost", "Lost"]];
const SERVICE = [["custom_software", "Custom software"], ["web_mobile", "Web & mobile"], ["ai_systems", "AI systems"], ["network_it", "Network & IT"], ["not_sure", "Not sure"]];
const BUDGET = [["lt_2l", "Under ₹2L"], ["2_5l", "₹2–5L"], ["5_15l", "₹5–15L"], ["gt_15l", "₹15L+"], ["not_sure", "Not sure"]];
const SOURCE = [["website", "Website"], ["referral", "Referral"], ["linkedin", "LinkedIn"], ["whatsapp", "WhatsApp"], ["other", "Other"]];
const STAGE_COLOR = { new: "#02A1F2", contacted: "#1E82E8", qualified: "#6366F1", proposal: "#F59E0B", won: "#10B981", lost: "#475569" };

const FIELDS = [
  { name: "name", label: "Name", required: true },
  { name: "email", label: "Email", type: "email", required: true },
  { name: "company", label: "Company" },
  { name: "phone", label: "Phone" },
  { name: "service", label: "Service", type: "select", options: SERVICE },
  { name: "budget", label: "Budget", type: "select", options: BUDGET },
  { name: "status", label: "Stage", type: "select", options: STATUS },
  { name: "source", label: "Source", type: "select", options: SOURCE },
  { name: "assigned_to", label: "Owner", type: "user" },
  { name: "value", label: "Deal value (₹)", type: "number" },
  { name: "message", label: "Enquiry", type: "textarea", span: 2, rows: 5 },
  { name: "notes", label: "Internal notes", type: "textarea", span: 2, rows: 4 },
];

function LeadDrawer({ lead, onClose }) {
  const qc = useQueryClient();
  const toast = useToast();
  const [values, setValues] = useState(lead || {});
  const [errors, setErrors] = useState({});
  const inv = () => qc.invalidateQueries({ queryKey: ["admin"] });
  const save = useMutation({
    mutationFn: (body) => adminApi(`/leads/${lead.id}/`, { method: "PATCH", body }),
    onSuccess: () => { inv(); toast("Lead saved"); onClose(); },
    onError: (e) => { setErrors(e.data || {}); toast(e.message, "error"); },
  });
  const convert = useMutation({
    mutationFn: () => adminApi(`/leads/${lead.id}/convert/`, { method: "POST" }),
    onSuccess: () => { inv(); toast("Converted to client"); onClose(); },
  });
  return (
    <Drawer open={!!lead} onClose={onClose} title={lead?.name} width="max-w-2xl"
      footer={<>
        {lead && !lead.client && <Button variant="ghost" className="mr-auto" onClick={() => convert.mutate()} loading={convert.isPending}><UserCheck className="h-4 w-4" /> Convert to client</Button>}
        <Button variant="ghost" onClick={onClose}>Cancel</Button>
        <Button type="submit" form="lead-form" loading={save.isPending}>Save</Button>
      </>}>
      {lead && (
        <>
          <div className="mb-6 flex flex-wrap gap-2 text-sm">
            <a href={`mailto:${lead.email}`} className="flex items-center gap-1.5 rounded-lg border border-line px-3 py-1.5 hover:text-white"><Mail className="h-3.5 w-3.5" /> Email</a>
            {lead.phone && <a href={`tel:${lead.phone}`} className="flex items-center gap-1.5 rounded-lg border border-line px-3 py-1.5 hover:text-white"><Phone className="h-3.5 w-3.5" /> Call</a>}
            {lead.client_name && <Badge tone="green"><Building2 className="h-3 w-3" /> Client: {lead.client_name}</Badge>}
            <span className="ml-auto text-xs text-slate-500">Received {formatDate(lead.created_at)}{lead.ip_address && ` · ${lead.ip_address}`}</span>
          </div>
          <form id="lead-form" onSubmit={(e) => { e.preventDefault(); const names = FIELDS.map((f) => f.name); save.mutate(Object.fromEntries(names.map((n) => [n, values[n] === "" ? null : values[n]]))); }}>
            <FormFields fields={FIELDS} values={values} setValues={setValues} errors={errors} />
          </form>
        </>
      )}
    </Drawer>
  );
}

function Pipeline() {
  const qc = useQueryClient();
  const [over, setOver] = useState(null);
  const [open, setOpen] = useState(null);
  const key = ["admin", "leads", "pipeline"];
  const { data, isLoading } = useQuery({ queryKey: key, queryFn: () => adminApi("/leads/", { params: { page_size: 500 } }) });
  const leads = data?.results || [];
  const move = useMutation({
    mutationFn: ({ id, status }) => adminApi(`/leads/${id}/`, { method: "PATCH", body: { status } }),
    onMutate: ({ id, status }) => qc.setQueryData(key, (old) => old && ({ ...old, results: old.results.map((l) => (l.id === id ? { ...l, status } : l)) })),
    onSettled: () => qc.invalidateQueries({ queryKey: ["admin"] }),
  });

  if (isLoading) return <Spinner className="mx-auto mt-20" />;
  return (
    <>
      <div className="rows-in flex gap-4 overflow-x-auto pb-4 pt-1 scroll-thin">
        {STATUS.map(([s, label]) => {
          const col = leads.filter((l) => l.status === s);
          const value = col.reduce((a, l) => a + Number(l.value || 0), 0);
          return (
            <div key={s} onDragOver={(e) => { e.preventDefault(); setOver(s); }} onDragLeave={() => setOver(null)}
              onDrop={(e) => { e.preventDefault(); setOver(null); move.mutate({ id: Number(e.dataTransfer.getData("text/plain")), status: s }); }}
              style={{ "--c": STAGE_COLOR[s] }} className={cn("board-col flex w-72 shrink-0 flex-col p-3", over === s && "is-over")}>
              <div className="mb-3 px-1">
                <div className="flex items-center gap-2"><span className="h-2 w-2 rounded-full" style={{ background: STAGE_COLOR[s] }} /><span className="text-sm font-semibold text-white">{label}</span><span className="rounded bg-white/5 px-1.5 text-xs text-slate-400">{col.length}</span></div>
                {value > 0 && <div className="mt-1 text-xs text-slate-500">{money(value)}</div>}
              </div>
              <div className="flex min-h-[200px] flex-1 flex-col gap-2">
                {col.length === 0 && <div className={cn("grid flex-1 place-items-center rounded-xl border border-dashed text-xs transition-colors", over === s ? "border-[var(--c)] text-slate-300" : "border-line text-slate-500")}>Drop a lead here</div>}
                {col.map((l) => (
                  <motion.div layout layoutId={`lead-${l.id}`} key={l.id} draggable onDragStart={(e) => e.dataTransfer.setData("text/plain", String(l.id))} onClick={() => setOpen(l)}
                    className="board-card cursor-grab p-3.5 active:cursor-grabbing">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0"><div className="truncate text-sm font-medium text-white">{l.name}</div><div className="truncate text-xs text-slate-500">{l.company || l.email}</div></div>
                      {l.assigned_to_detail && <Avatar user={l.assigned_to_detail} size={22} />}
                    </div>
                    <p className="mt-2 line-clamp-2 text-xs text-slate-400">{l.message}</p>
                    <div className="mt-3 flex flex-wrap items-center gap-1.5">
                      <Badge tone="blue">{l.service_label}</Badge>
                      <Badge>{l.budget_label}</Badge>
                      <span className="ml-auto text-[11px] text-slate-500">{timeAgo(l.created_at)}</span>
                    </div>
                  </motion.div>
                ))}
              </div>
            </div>
          );
        })}
      </div>
      {open && <LeadDrawer key={open.id} lead={open} onClose={() => setOpen(null)} />}
    </>
  );
}

export default function Leads() {
  const [view, setView] = useState("board");
  const toggle = <Segmented label="Layout" value={view} onChange={setView} options={[["board", "Pipeline", Columns3], ["table", "Table", List]]} />;
  if (view === "table") {
    return (
      <ResourcePage
        title="Leads" subtitle="Enquiries from the website and elsewhere" endpoint="leads" fields={FIELDS}
        defaults={{ status: "new", source: "referral", service: "not_sure", budget: "not_sure" }}
        rowTitle={(r) => r.name} extraActions={toggle}
        filters={[{ name: "status", label: "Stage", options: STATUS }, { name: "service", label: "Service", options: SERVICE }, { name: "source", label: "Source", options: SOURCE }]}
        columns={[
          { key: "name", label: "Name", render: (r) => <div><div className="font-medium text-white">{r.name}</div><div className="text-xs text-slate-500">{r.email}</div></div> },
          { key: "company", label: "Company" },
          { key: "service", label: "Service", render: (r) => r.service_label },
          { key: "budget", label: "Budget", render: (r) => r.budget_label },
          { key: "status", label: "Stage", render: (r) => <StatusBadge value={r.status} /> },
          { key: "owner", label: "Owner", render: (r) => r.assigned_to_detail ? <Avatar user={r.assigned_to_detail} size={24} /> : "—" },
          { key: "created_at", label: "Received", render: (r) => <span className="text-slate-400">{formatDate(r.created_at)}</span> },
        ]}
      />
    );
  }
  return (
    <div>
      <PageTitle title="Leads" subtitle="Drag cards between stages. Website enquiries land in New.">{toggle}</PageTitle>
      <Pipeline />
    </div>
  );
}

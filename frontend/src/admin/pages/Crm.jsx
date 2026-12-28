import { useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { Download, ExternalLink, Loader2 } from "lucide-react";
import { tokens } from "../../lib/api";
import { formatDate } from "../../lib/utils";
import ResourcePage from "../ResourcePage";
import { Badge, StatusBadge, useToast } from "../ui";

/** Résumés are private: fetch with the JWT, then hand the blob to the browser. */
function ResumeButton({ id, name }) {
  const [busy, setBusy] = useState(false);
  const toast = useToast();
  const download = async () => {
    setBusy(true);
    try {
      const res = await fetch(`/api/admin/applications/${id}/resume/`, { headers: { Authorization: `Bearer ${tokens.access}` } });
      if (!res.ok) throw new Error("Couldn't download the résumé");
      const blob = await res.blob();
      const fname = res.headers.get("content-disposition")?.match(/filename="?([^"]+)"?/)?.[1] || `${name}-resume`;
      const url = URL.createObjectURL(blob);
      Object.assign(document.createElement("a"), { href: url, download: fname }).click();
      URL.revokeObjectURL(url);
    } catch (e) {
      toast(e.message, "error");
    } finally {
      setBusy(false);
    }
  };
  return (
    <button type="button" onClick={download} disabled={busy} className="inline-flex items-center gap-2 rounded-lg border border-line px-3 py-2 hover:text-white">
      {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />} Download résumé
    </button>
  );
}

export function Clients() {
  // "Add client" in another form sends that half-filled form along: go back to it when done
  const { state } = useLocation();
  const navigate = useNavigate();
  const backToProject = (client) => navigate(state.from, { replace: true, state: { draft: client ? { ...state.draft, client: client.id } : state.draft } });
  return (
    <ResourcePage
      title="Clients" subtitle="Companies and people you deliver for" endpoint="clients" onDone={state?.draft ? backToProject : undefined} rowTitle={(r) => r.company || r.name}
      defaults={{ is_active: true }}
      filters={[{ name: "is_active", label: "Status", options: [["true", "Active"], ["false", "Inactive"]] }]}
      fields={[
        { name: "name", label: "Contact name", required: true },
        { name: "company", label: "Company", required: true },
        { name: "email", label: "Email", type: "email" },
        { name: "phone", label: "Phone", required: true },
        { name: "website", label: "Website", type: "url" },
        { name: "industry", label: "Industry" },
        { name: "gst_number", label: "GST number", placeholder: "Printed on their invoices" },
        { name: "is_active", label: "Active", type: "bool" },
        { name: "address", label: "Address", type: "textarea", span: 2, rows: 2 },
        { name: "notes", label: "Notes", type: "textarea", span: 2 },
      ]}
      columns={[
        { key: "company", label: "Company name", render: (r) => <span className="font-medium text-white">{r.company || "—"}</span> },
        { key: "name", label: "Client name" },
        { key: "phone", label: "Number", className: "whitespace-nowrap", render: (r) => (r.phone ? <a href={`tel:${r.phone.replace(/[^\d+]/g, "")}`} onClick={(e) => e.stopPropagation()} className="hover:text-white hover:underline">{r.phone}</a> : "—") },
        { key: "industry", label: "Industry", render: (r) => r.industry || "—" },
        { key: "project_count", label: "Projects" },
        { key: "is_active", label: "Status", render: (r) => <Badge tone={r.is_active ? "green" : "gray"}>{r.is_active ? "Active" : "Inactive"}</Badge> },
      ]}
    />
  );
}

const APP_STATUS = [["new", "New"], ["reviewing", "Reviewing"], ["interview", "Interview"], ["offer", "Offer"], ["hired", "Hired"], ["rejected", "Rejected"]];

export function Applications() {
  return (
    <ResourcePage
      title="Applications" subtitle="Candidates from the careers page" endpoint="applications" canCreate={false} rowTitle={(r) => r.name}
      filters={[{ name: "status", label: "Status", options: APP_STATUS }]}
      fields={[
        { name: "status", label: "Status", type: "select", options: APP_STATUS },
        { name: "notes", label: "Internal notes", type: "textarea", span: 2, rows: 5 },
      ]}
      drawerExtra={(r) => (
        <div className="mt-8 space-y-4 border-t border-line pt-6 text-sm">
          <dl className="grid grid-cols-[120px_1fr] gap-y-2">
            <dt className="text-slate-500">Role</dt><dd className="text-white">{r.job_title}</dd>
            <dt className="text-slate-500">Email</dt><dd><a href={`mailto:${r.email}`} className="text-cyan">{r.email}</a></dd>
            <dt className="text-slate-500">Phone</dt><dd>{r.phone || "—"}</dd>
            <dt className="text-slate-500">Portfolio</dt><dd>{r.portfolio_url ? <a href={r.portfolio_url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-cyan">{r.portfolio_url} <ExternalLink className="h-3 w-3" /></a> : "—"}</dd>
            <dt className="text-slate-500">Applied</dt><dd>{formatDate(r.created_at)}</dd>
          </dl>
          {r.has_resume && <ResumeButton id={r.id} name={r.name} />}
          {r.cover_letter && <div><div className="mb-1 text-slate-500">Cover letter</div><p className="whitespace-pre-wrap rounded-lg bg-ink-2 p-4 text-slate-300">{r.cover_letter}</p></div>}
        </div>
      )}
      columns={[
        { key: "name", label: "Candidate", render: (r) => <div><div className="font-medium text-white">{r.name}</div><div className="text-xs text-slate-500">{r.email}</div></div> },
        { key: "job_title", label: "Role" },
        { key: "status", label: "Status", render: (r) => <StatusBadge value={r.status} /> },
        { key: "created_at", label: "Applied", render: (r) => formatDate(r.created_at) },
      ]}
    />
  );
}

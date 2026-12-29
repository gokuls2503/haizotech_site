import { useMutation, useQueryClient } from "@tanstack/react-query";
import { ExternalLink } from "lucide-react";
import { adminApi } from "../../lib/api";
import { Icon } from "../../lib/icons";
import { cn, formatDate } from "../../lib/utils";
import ResourcePage from "../ResourcePage";
import { Badge, StatusBadge, useToast } from "../ui";

/** Shows or hides an entry straight from the list. */
function PublishToggle({ endpoint, row }) {
  const qc = useQueryClient();
  const toast = useToast();
  const set = useMutation({
    mutationFn: () => adminApi(`/${endpoint}/${row.id}/`, { method: "PATCH", body: { is_published: !row.is_published } }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["admin", endpoint] });
      qc.invalidateQueries({ queryKey: ["public"] });
      toast(row.is_published ? "Hidden from the website" : "Now on the website");
    },
    onError: (e) => toast(e.message, "error"),
  });
  return (
    <button type="button" role="switch" aria-checked={row.is_published} aria-label="Show on website" disabled={set.isPending}
      onClick={(e) => { e.stopPropagation(); set.mutate(); }} className="flex items-center gap-2 py-1 text-xs text-slate-400 disabled:opacity-50">
      <span className={cn("relative h-5 w-9 rounded-full transition", row.is_published ? "bg-brand" : "bg-white/10 ring-1 ring-line-strong")}>
        <span className={cn("absolute top-0.5 h-4 w-4 rounded-full bg-[#fff] shadow transition-all", row.is_published ? "left-[18px]" : "left-0.5")} />
      </span>
      {row.is_published ? "Live" : "Hidden"}
    </button>
  );
}
const published = (endpoint) => ({ key: "is_published", label: "Visibility", render: (r) => <PublishToggle endpoint={endpoint} row={r} /> });
const publishFilter = { name: "is_published", label: "Visibility", options: [["true", "Live"], ["false", "Hidden"]] };
const commonTail = [
  { name: "order", label: "Sort order", type: "number", help: "Lower numbers show first" },
  { name: "is_published", label: "Show on website", type: "bool", on: "Live", off: "Hidden" },
];
const viewLink = (path) => (r) => (
  <a href={`${path}/${r.slug}`} target="_blank" rel="noreferrer" onClick={(e) => e.stopPropagation()} className="inline-flex items-center gap-1 text-xs text-cyan hover:underline">
    View <ExternalLink className="h-3 w-3" />
  </a>
);

export function Services() {
  return (
    <ResourcePage
      title="Services" subtitle="Shown on the home page and /services" endpoint="services" ordering="order"
      defaults={{ is_published: true, icon: "code-xml", bullets: [], tech: [], order: 0 }}
      filters={[publishFilter, { name: "is_core", label: "Type", options: [["true", "Core"], ["false", "Practice"]] }]}
      fields={[
        { name: "title", label: "Title", required: true },
        { name: "slug", label: "URL slug", help: "Leave empty to generate" },
        { name: "summary", label: "Summary", type: "textarea", span: 2, rows: 2, required: true },
        { name: "icon", label: "Icon", type: "icon", span: 2 },
        { name: "bullets", label: "Key points", type: "lines", span: 2 },
        { name: "tech", label: "Technologies", type: "list", span: 2 },
        { name: "is_core", label: "Core service (has its own page)", type: "bool" },
        ...commonTail,
        { name: "description", label: "Page content (Markdown)", type: "markdown", span: 2 },
      ]}
      columns={[
        { key: "title", label: "Service", render: (r) => <div className="flex items-center gap-3"><Icon name={r.icon} className="h-4 w-4 text-cyan" /><span className="font-medium text-white">{r.title}</span></div> },
        { key: "is_core", label: "Type", render: (r) => <Badge tone={r.is_core ? "blue" : "gray"}>{r.is_core ? "Core" : "Practice"}</Badge> },
        { key: "order", label: "Order" },
        published("services"),
        { key: "view", label: "", render: (r) => r.is_core && viewLink("/services")(r) },
      ]}
    />
  );
}

export function Products() {
  return (
    <ResourcePage
      title="Products" subtitle="Your proprietary products" endpoint="products" ordering="order" rowTitle={(r) => r.name}
      defaults={{ is_published: true, use_animation: true, accent: "#1E82E8", bullets: [], tech: [], order: 0 }}
      filters={[publishFilter]}
      fields={[
        { name: "name", label: "Name", required: true },
        { name: "slug", label: "URL slug", help: "Leave empty to generate" },
        { name: "tagline", label: "Tagline", required: true, span: 2 },
        { name: "summary", label: "Summary", type: "textarea", span: 2, rows: 3, required: true },
        { name: "status_label", label: "Status label", placeholder: "Developer tools · live" },
        { name: "highlight", label: "Highlight badge", placeholder: "Devices in sync under 20 ms" },
        { name: "image", label: "Image", type: "image", span: 2 },
        { name: "use_animation", label: "Picture shown", type: "bool", on: "Built-in animation", off: "The image above", hidden: (v) => !["flokwave", "ejectsite"].includes(v.slug), span: 2 },
        { name: "external_url", label: "External link", type: "url" },
        { name: "accent", label: "Accent colour", type: "color" },
        { name: "bullets", label: "Features", type: "lines", span: 2 },
        { name: "tech", label: "Built with", type: "list", span: 2 },
        ...commonTail,
        { name: "description", label: "Page content (Markdown)", type: "markdown", span: 2 },
      ]}
      columns={[
        { key: "name", label: "Product", render: (r) => <div className="flex items-center gap-3"><span className="h-3 w-3 rounded" style={{ background: r.accent }} /><span className="font-medium text-white">{r.name}</span></div> },
        { key: "tagline", label: "Tagline", className: "max-w-xs truncate" },
        { key: "status_label", label: "Status" },
        published("products"),
        { key: "view", label: "", render: viewLink("/our-work") },
      ]}
    />
  );
}

export function Industries() {
  return (
    <ResourcePage
      title="Industries" subtitle="The 'Industries we build for' explorer" endpoint="industries" ordering="order" rowTitle={(r) => r.name}
      defaults={{ is_published: true, icon: "building-2", order: 0 }}
      filters={[publishFilter]}
      fields={[
        { name: "name", label: "Name", required: true },
        { name: "tag", label: "Tag", placeholder: "HIPAA-ready" },
        { name: "description", label: "Description", type: "textarea", span: 2, rows: 2, required: true },
        { name: "image", label: "Image", type: "image", span: 2 },
        { name: "icon", label: "Icon", type: "icon", span: 2 },
        ...commonTail,
      ]}
      columns={[
        { key: "name", label: "Industry", render: (r) => <div className="flex items-center gap-3">{r.image && <img src={r.image} alt="" className="h-8 w-12 rounded object-cover" />}<span className="font-medium text-white">{r.name}</span></div> },
        { key: "tag", label: "Tag" },
        { key: "order", label: "Order" },
        published("industries"),
      ]}
    />
  );
}

export function Posts() {
  return (
    <ResourcePage
      title="Blog posts" subtitle="Write in Markdown; publish when ready" endpoint="posts" ordering="-created_at"
      defaults={{ status: "draft", category: "Engineering", tags: [] }}
      filters={[{ name: "status", label: "Status", options: [["draft", "Draft"], ["published", "Published"]] }]}
      fields={[
        { name: "title", label: "Title", required: true, span: 2 },
        { name: "slug", label: "URL slug", help: "Leave empty to generate" },
        { name: "category", label: "Category", placeholder: "Engineering, AI, Product…" },
        { name: "status", label: "Status", type: "select", options: [["draft", "Draft"], ["published", "Published"]] },
        { name: "published_at", label: "Publish date", type: "datetime", help: "Set automatically on first publish" },
        { name: "excerpt", label: "Excerpt", type: "textarea", span: 2, rows: 2 },
        { name: "cover", label: "Cover image", type: "image", span: 2 },
        { name: "tags", label: "Tags", type: "list", span: 2 },
        { name: "body", label: "Body", type: "markdown", span: 2, rows: 18, required: true },
      ]}
      columns={[
        { key: "title", label: "Title", render: (r) => <span className="font-medium text-white">{r.title}</span> },
        { key: "category", label: "Category" },
        { key: "status", label: "Status", render: (r) => <StatusBadge value={r.status} /> },
        { key: "author_name", label: "Author" },
        { key: "published_at", label: "Published", render: (r) => formatDate(r.published_at) },
        { key: "view", label: "", render: (r) => r.status === "published" && viewLink("/blog")(r) },
      ]}
    />
  );
}

const JOB_TYPES = [["full_time", "Full-time"], ["part_time", "Part-time"], ["contract", "Contract"], ["internship", "Internship"]];
export function Jobs() {
  return (
    <ResourcePage
      title="Job openings" subtitle="Roles on the careers page" endpoint="jobs" ordering="order"
      defaults={{ is_open: true, is_published: true, employment_type: "full_time", department: "Engineering", location: "Coimbatore / Remote", requirements: [], order: 0 }}
      filters={[{ name: "is_open", label: "Status", options: [["true", "Open"], ["false", "Closed"]] }]}
      fields={[
        { name: "title", label: "Role title", required: true, span: 2 },
        { name: "department", label: "Department" },
        { name: "location", label: "Location" },
        { name: "employment_type", label: "Type", type: "select", options: JOB_TYPES },
        { name: "is_open", label: "Accepting applications", type: "bool", on: "Open", off: "Closed" },
        { name: "summary", label: "Summary", type: "textarea", span: 2, rows: 2, required: true },
        { name: "requirements", label: "Requirements", type: "lines", span: 2 },
        ...commonTail,
        { name: "description", label: "Full description (Markdown)", type: "markdown", span: 2 },
      ]}
      columns={[
        { key: "title", label: "Role", render: (r) => <span className="font-medium text-white">{r.title}</span> },
        { key: "department", label: "Department" },
        { key: "employment_type_label", label: "Type" },
        { key: "is_open", label: "Status", render: (r) => <Badge tone={r.is_open ? "green" : "gray"}>{r.is_open ? "Open" : "Closed"}</Badge> },
        published("jobs"),
      ]}
    />
  );
}

const RATINGS = [5, 4, 3, 2, 1].map((n) => [n, `${"★".repeat(n)}${"☆".repeat(5 - n)}  (${n})`]);
const PREVIEWS = [["live", "Live website"], ["image", "Screenshot"]];
/** What visitors really see on the card, and why. */
function previewState(r) {
  if (r.preview !== "live" || !r.website_url) return { tone: "gray", label: "Screenshot" };
  if (r.preview_status === "ok") return { tone: "green", label: "Live website", note: "The live website is shown on the card." };
  if (r.preview_status === "blocked") return { tone: "amber", label: "Screenshot (site refuses)", note: "This website doesn't allow itself to be shown inside another site, so the card uses the screenshot." };
  return { tone: "amber", label: "Screenshot (no answer)", note: "The website didn't answer when it was last checked, so the card uses the screenshot. Save again to retry." };
}

export function CaseStudies() {
  return (
    <ResourcePage
      title="Client work" subtitle={`Handed-over projects and client reviews: the "What we've done so far" section on the Our work page`}
      endpoint="case-studies" rowTitle={(r) => r.title}
      defaults={{ is_published: true, accent: "#1E82E8", outcomes: [], tech: [], order: 0, rating: 5, preview: "live" }}
      filters={[publishFilter]}
      fields={[
        { name: "title", label: "Project name", required: true, placeholder: "Fleet dispatch platform" },
        { name: "client_name", label: "Client / company", required: true },
        { name: "industry", label: "Industry", placeholder: "Logistics" },
        { name: "delivered", label: "Handed over", placeholder: "Mar 2026" },
        { name: "summary", label: "What we built", type: "textarea", span: 2, rows: 3, required: true },
        { name: "website_url", label: "Customer website link", type: "url", span: 2, placeholder: "https://client.com", help: "Shown as a 'visit site' button; opens in a new tab" },
        { name: "preview", label: "Show on the card", type: "select", span: 2, options: PREVIEWS, help: "Live website shows the link above. Some websites refuse this; the screenshot is then used instead" },
        { name: "image", label: "Screenshot or image", type: "image", span: 2 },
        { name: "outcomes", label: "Results", type: "lines", span: 2, placeholder: "e.g. Dispatch time cut from 20 to 4 minutes" },
        { name: "tech", label: "Built with", type: "list", span: 2 },
        { name: "accent", label: "Accent colour", type: "color" },
        { name: "rating", label: "Client rating", type: "select", numeric: true, allowEmpty: true, options: RATINGS },
        { name: "review", label: "Client review", type: "textarea", span: 2, rows: 3 },
        { name: "reviewer_name", label: "Reviewer name" },
        { name: "reviewer_role", label: "Reviewer role", placeholder: "Operations Head" },
        ...commonTail.map((f) => (f.name === "order" ? { ...f, help: "Newest first. Lower numbers show before higher ones" } : f)),
      ]}
      columns={[
        { key: "title", label: "Project", render: (r) => <div className="min-w-0"><div className="font-medium text-white">{r.title}</div><div className="text-xs text-slate-500">{r.client_name}</div></div> },
        { key: "rating", label: "Rating", render: (r) => r.rating ? <span className="whitespace-nowrap text-amber">{"★".repeat(r.rating)}</span> : "—" },
        { key: "website_url", label: "Website", render: (r) => r.website_url && (
          <a href={r.website_url} target="_blank" rel="noreferrer" onClick={(e) => e.stopPropagation()} className="inline-flex items-center gap-1 text-xs text-cyan hover:underline">
            Visit <ExternalLink className="h-3 w-3" />
          </a>
        ) },
        { key: "preview", label: "Card shows", render: (r) => { const s = previewState(r); return <Badge tone={s.tone}>{s.label}</Badge>; } },
        published("case-studies"),
      ]}
      drawerExtra={(r) => previewState(r).note && <p className="mt-6 border-t border-line pt-4 text-sm text-slate-400">{previewState(r).note}</p>}
    />
  );
}

export function Testimonials() {
  return (
    <ResourcePage
      title="Testimonials" subtitle="Client quotes (the section hides itself when empty)" endpoint="testimonials" ordering="order" rowTitle={(r) => r.name}
      defaults={{ is_published: true, order: 0 }}
      filters={[publishFilter]}
      fields={[
        { name: "name", label: "Name", required: true },
        { name: "role", label: "Role" },
        { name: "company", label: "Company" },
        { name: "quote", label: "Quote", type: "textarea", span: 2, rows: 4, required: true },
        ...commonTail,
      ]}
      columns={[
        { key: "name", label: "Name", render: (r) => <div><div className="font-medium text-white">{r.name}</div><div className="text-xs text-slate-500">{[r.role, r.company].filter(Boolean).join(", ")}</div></div> },
        { key: "quote", label: "Quote", className: "max-w-md truncate" },
        published("testimonials"),
      ]}
    />
  );
}

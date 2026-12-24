import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Building2, ChartNoAxesColumn, Phone } from "lucide-react";
import { adminApi } from "../../lib/api";
import { FormFields } from "../Form";
import { Button, PageTitle, Spinner, useToast } from "../ui";

const SECTIONS = [
  ["Company", Building2, "#1e82e8", [
    { name: "company_name", label: "Company name" },
    { name: "tagline", label: "Tagline", span: 2 },
    { name: "announcement", label: "Announcement banner", span: 2, help: "Optional strip at the top of every page. Leave empty to hide." },
  ]],
  ["Contact details", Phone, "#10b981", [
    { name: "email", label: "Email", type: "email" },
    { name: "phone", label: "Phone" },
    { name: "whatsapp", label: "WhatsApp number", help: "Digits with country code, e.g. 918807341655" },
    { name: "response_time", label: "Response time promise" },
    { name: "address", label: "Working address", type: "textarea", span: 2, rows: 2, help: "Shown on the contact and about pages and in the footer" },
    { name: "registered_address", label: "Registered address", type: "textarea", span: 2, rows: 2, help: "Shown in the footer of every page" },
    { name: "linkedin", label: "LinkedIn URL", type: "url" },
    { name: "instagram", label: "Instagram URL", type: "url" },
  ]],
  ["Headline stats", ChartNoAxesColumn, "#f59e0b", [{ name: "stats", label: "Shown on the home and about pages", type: "stats", span: 2 }]],
];

export default function Settings() {
  const qc = useQueryClient();
  const toast = useToast();
  const { data, isLoading } = useQuery({ queryKey: ["admin", "settings"], queryFn: () => adminApi("/settings/") });
  const [values, setValues] = useState({});
  const [errors, setErrors] = useState({});
  useEffect(() => { if (data) setValues(data); }, [data]);

  const save = useMutation({
    mutationFn: (body) => adminApi("/settings/", { method: "PATCH", body }),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["admin", "settings"] }); qc.invalidateQueries({ queryKey: ["public"] }); toast("Website settings saved"); },
    onError: (e) => { setErrors(e.data || {}); toast(e.message, "error"); },
  });

  if (isLoading) return <Spinner className="mx-auto mt-20" />;
  return (
    <form onSubmit={(e) => { e.preventDefault(); const { updated_at, ...body } = values; save.mutate(body); }}>
      <PageTitle title="Site settings" subtitle="Company details used across the website. Page text and sections are under Pages.">
        <Button type="submit" loading={save.isPending}>Save changes</Button>
      </PageTitle>
      <div className="space-y-6">
        {SECTIONS.map(([title, I, color, fields], i) => (
          <section key={title} className="card rise-in p-5 sm:p-6" style={{ animationDelay: `${i * 0.1}s` }}>
            <h2 className="group mb-5 flex items-center gap-3 font-semibold"><span className="grid h-9 w-9 place-items-center rounded-xl transition duration-300 group-hover:-rotate-12" style={{ color, background: `color-mix(in srgb, ${color} 15%, transparent)` }}><I className="h-4 w-4" /></span>{title}</h2>
            <FormFields fields={fields} values={values} setValues={setValues} errors={errors} />
          </section>
        ))}
      </div>
    </form>
  );
}

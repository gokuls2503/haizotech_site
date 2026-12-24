import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowDown, ArrowUp, ChevronDown, ExternalLink, Eye, EyeOff, RotateCcw } from "lucide-react";
import { PAGE, PAGES, resolvePage, sectionDefaults } from "../../content/schema";
import { adminApi } from "../../lib/api";
import { cn } from "../../lib/utils";
import { FormFields } from "../Form";
import { Badge, Button, PageTitle, Spinner, useToast } from "../ui";

// Unsaved edits survive moving around the admin; they're only lost when the tab is closed (which warns).
const drafts = new Map();

const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
/** Editor state -> what the API stores. */
const toData = (p) => ({ ...(p.hidden && { hidden: true }), order: p.order, ...tidy(p.sections) });
/** Drops blank and repeated lines from lists of text. */
function tidy(v) {
  if (Array.isArray(v)) return v.every((x) => typeof x === "string") ? [...new Set(v.map((x) => x.trim()).filter(Boolean))] : v.map(tidy);
  if (v && typeof v === "object") return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, tidy(x)]));
  return v;
}

export default function Pages() {
  const { page: param } = useParams();
  const page = PAGE[param] || PAGE.home;
  const nav = useNavigate();
  const { data, isPending, isError, refetch } = useQuery({
    queryKey: ["admin", "content", page.key],
    queryFn: () => adminApi(`/content/${page.key}/`),
  });
  return (
    <div>
      <PageTitle title="Pages" subtitle="Change the text, pictures and sections of every page on the website">
        <a href={page.key === "legal" ? "/privacy" : page.path} target="_blank" rel="noreferrer" className="btn-ghost py-2 text-sm">View page <ExternalLink className="h-4 w-4" /></a>
      </PageTitle>
      <nav aria-label="Pages" className="mb-6 flex flex-wrap gap-2">
        {PAGES.map((p) => (
          <button key={p.key} type="button" aria-current={p.key === page.key ? "page" : undefined} onClick={() => nav(`/admin/content/pages/${p.key}`)}
            className={cn("relative min-h-9 rounded-full border px-3.5 text-sm transition-colors", p.key === page.key ? "border-transparent text-white" : "border-line text-slate-400 hover:border-line-strong hover:text-white")}>
            {p.key === page.key && <motion.span layoutId="page-pill" className="accent-pill absolute -inset-px rounded-full" transition={{ type: "spring", stiffness: 420, damping: 34 }} />}
            <span className="relative">{p.label}</span>{drafts.has(p.key) && <span className="relative ml-1.5 text-amber" title="Unsaved changes">•</span>}
          </button>
        ))}
      </nav>
      {isPending ? <Spinner className="mx-auto mt-20" /> : isError ? (
        <div className="card p-8 text-center text-sm text-slate-400">This page couldn't be loaded. <button type="button" className="text-cyan hover:underline" onClick={() => refetch()}>Try again</button></div>
      ) : <Editor key={page.key} page={page} saved={data.data} />}
    </div>
  );
}

function Editor({ page, saved }) {
  const qc = useQueryClient();
  const toast = useToast();
  const original = resolvePage(page, saved);
  const [value, setValue] = useState(() => drafts.get(page.key) || original);
  const [open, setOpen] = useState(null);
  const dirty = !same(value, original);

  if (dirty) drafts.set(page.key, value); else drafts.delete(page.key);
  useEffect(() => {
    const warn = (e) => { if (drafts.size) e.preventDefault(); };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, []);

  const save = useMutation({
    mutationFn: () => adminApi(`/content/${page.key}/`, { method: "PUT", body: { data: toData(value) } }),
    onSuccess: (res) => {
      drafts.delete(page.key);
      qc.setQueryData(["admin", "content", page.key], res);
      qc.invalidateQueries({ queryKey: ["public"] });
      setValue(resolvePage(page, res.data));
      toast("Saved. The website is updated.");
    },
    onError: (e) => toast(e.message, "error"),
  });

  const setSection = (key) => (update) =>
    setValue((v) => ({ ...v, sections: { ...v.sections, [key]: typeof update === "function" ? update(v.sections[key]) : update } }));
  const move = (i, by) => setValue((v) => {
    const order = [...v.order];
    [order[i], order[i + by]] = [order[i + by], order[i]];
    return { ...v, order };
  });

  const byKey = Object.fromEntries(page.sections.map((s) => [s.key, s]));
  const fixed = page.sections.filter((s) => s.fixed);
  const top = fixed.filter((s) => page.sections.indexOf(s) === 0 || !value.order.length);
  const rest = fixed.filter((s) => !top.includes(s));
  const card = (s, i) => (
    <SectionCard key={s.key} section={s} value={value.sections[s.key]} set={setSection(s.key)}
      open={open === s.key} toggle={() => setOpen(open === s.key ? null : s.key)}
      up={i > 0 ? () => move(i, -1) : null} down={i !== undefined && i < value.order.length - 1 ? () => move(i, 1) : null} />
  );

  return (
    <form onSubmit={(e) => { e.preventDefault(); save.mutate(); }}>
      {page.canHide && (
        <div className="card mb-4 flex flex-wrap items-center justify-between gap-3 p-4">
          <div className="min-w-0">
            <div className="font-medium text-white">Show the {page.label} page</div>
            <p className="text-xs text-slate-500">Switched off, visitors can't open it and links to it disappear from the menu and footer.</p>
          </div>
          <Switch on={!value.hidden} onChange={(on) => setValue((v) => ({ ...v, hidden: !on }))} label={`Show the ${page.label} page`} />
        </div>
      )}
      <div className="rows-in space-y-2">
        {top.map((s) => card(s))}
        {value.order.map((k, i) => card(byKey[k], i))}
        {rest.length > 0 && <h2 className="px-1 pt-5 text-xs font-semibold uppercase tracking-wider text-slate-500">Also on this page</h2>}
        {rest.map((s) => card(s))}
      </div>
      <p className="mt-4 text-xs text-slate-500">
        In any text, {"{company}"}, {"{email}"}, {"{phone}"}, {"{address}"} and {"{response_time}"} are replaced with the details from Site settings.
      </p>
      <div className={cn("sticky bottom-3 z-20 mt-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl border bg-panel p-3 pl-4 shadow-xl transition-[border-color,transform] duration-300", dirty ? "-translate-y-1 border-amber/60" : "border-line")}>
        <span role="status" className="flex items-center gap-2 text-sm text-slate-400"><span aria-hidden className={cn("h-2 w-2 rounded-full transition-colors", dirty ? "soft-blink bg-amber" : "bg-mint")} />{dirty ? "You have unsaved changes" : "Everything is saved"}</span>
        <div className="flex gap-2">
          {dirty && <Button type="button" variant="ghost" onClick={() => setValue(original)}>Undo changes</Button>}
          <Button type="submit" loading={save.isPending} disabled={!dirty}>Save</Button>
        </div>
      </div>
    </form>
  );
}

function Switch({ on, onChange, label }) {
  return (
    <button type="button" role="switch" aria-checked={on} aria-label={label} onClick={() => onChange(!on)} className="flex shrink-0 items-center gap-2 p-1 text-xs text-slate-400">
      {on ? "Shown" : "Hidden"}
      <span className={cn("relative h-6 w-11 rounded-full transition", on ? "bg-brand" : "bg-white/10 ring-1 ring-line-strong")}>
        <span className={cn("absolute top-0.5 h-5 w-5 rounded-full bg-[#fff] shadow transition-all", on ? "left-[22px]" : "left-0.5")} />
      </span>
    </button>
  );
}

function SectionCard({ section: s, value, set, open, toggle, up, down }) {
  const defaults = sectionDefaults(s);
  const changed = !same({ ...value, visible: true }, { ...defaults, visible: true });
  const editable = s.fields.length > 0;
  const arrow = "rounded p-1.5 text-slate-400 hover:bg-white/5 hover:text-white disabled:opacity-25";
  return (
    <motion.section layout="position" className={cn("card transition-[border-color,opacity] duration-300", open && "!border-brand/50", !value.visible && "opacity-70")}>
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1 p-3 sm:flex-nowrap sm:px-4">
        <button type="button" onClick={toggle} aria-expanded={open} className="flex min-h-10 min-w-0 flex-1 basis-full items-center gap-3 text-left sm:basis-auto">
          <ChevronDown className={cn("h-4 w-4 shrink-0 text-slate-500 transition-transform", !open && "-rotate-90")} />
          {value.visible ? <Eye className="h-4 w-4 shrink-0 text-mint" /> : <EyeOff className="h-4 w-4 shrink-0 text-slate-500" />}
          <span className="min-w-0 truncate font-medium text-white">{s.title}</span>
          {changed && <Badge tone="blue">Edited</Badge>}
        </button>
        {!s.fixed && (
          <div className="ml-auto flex shrink-0 items-center gap-1">
            <button type="button" className={arrow} disabled={!up} onClick={up} aria-label={`Move ${s.title} up`}><ArrowUp className="h-4 w-4" /></button>
            <button type="button" className={arrow} disabled={!down} onClick={down} aria-label={`Move ${s.title} down`}><ArrowDown className="h-4 w-4" /></button>
            <Switch on={value.visible} onChange={(visible) => set((v) => ({ ...v, visible }))} label={`Show ${s.title}`} />
          </div>
        )}
      </div>
      <AnimatePresence initial={false}>
      {open && (
        <motion.div className="overflow-hidden" initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}>
        <div className="border-t border-line p-4 sm:p-5">
          {s.note && <p className="mb-4 text-sm text-slate-400">{s.note}</p>}
          {editable && <FormFields fields={s.fields} values={value} setValues={set} />}
          {changed && (
            <button type="button" onClick={() => set({ ...defaults, visible: value.visible })} className="mt-5 inline-flex items-center gap-1.5 text-xs text-slate-400 hover:text-white">
              <RotateCcw className="h-3.5 w-3.5" /> Bring back the original content of this section
            </button>
          )}
        </div>
        </motion.div>
      )}
      </AnimatePresence>
    </motion.section>
  );
}

import { useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import Markdown from "react-markdown";
import { ArrowDown, ArrowUp, ChevronDown, ImageUp, Loader2, Plus, Trash2, X } from "lucide-react";
import { blankRow } from "../content/schema";
import { adminApi } from "../lib/api";
import { ICON_NAMES, Icon } from "../lib/icons";
import { cn } from "../lib/utils";
import BillLines from "./BillLines";

export const useUserOptions = () =>
  useQuery({ queryKey: ["admin", "users", "lookup"], queryFn: () => adminApi("/users/lookup/"), staleTime: 60_000 });
/** Clients, or the people who asked for a quotation but aren't clients yet. */
export const useClientOptions = (prospects = false, enabled = true) =>
  useQuery({
    queryKey: ["admin", "clients", prospects ? "prospects" : "options"],
    queryFn: () => adminApi("/clients/", { params: { page_size: 500, ...(prospects && { prospects: true }) } }).then((r) => r.results),
    staleTime: 60_000, enabled,
  });

function ListInput({ value = [], onChange, placeholder }) {
  const [draft, setDraft] = useState("");
  const add = () => {
    const v = draft.trim();
    if (v && !value.includes(v)) onChange([...value, v]);
    setDraft("");
  };
  return (
    <div className="rounded-lg border border-line-strong bg-ink-2 p-2 focus-within:border-brand">
      <div className="flex flex-wrap gap-1.5">
        {value.map((v, i) => (
          <span key={v + i} className="inline-flex items-center gap-1 rounded-md bg-white/5 px-2 py-1 text-xs text-slate-200">
            {v}
            <button type="button" onClick={() => onChange(value.filter((_, n) => n !== i))} className="text-slate-500 hover:text-rose" aria-label={`Remove ${v}`}><X className="h-3 w-3" /></button>
          </span>
        ))}
        <input
          className="min-w-[140px] flex-1 bg-transparent px-1 py-1 text-sm text-white outline-none placeholder:text-slate-500"
          value={draft}
          placeholder={placeholder || "Type and press Enter"}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === ",") { e.preventDefault(); add(); }
            if (e.key === "Backspace" && !draft && value.length) onChange(value.slice(0, -1));
          }}
          onBlur={add}
        />
      </div>
    </div>
  );
}

/** One entry per line. Blank lines and repeats are dropped when leaving the box. */
function LinesInput({ value = [], onChange, placeholder }) {
  return (
    <>
      <textarea className="input" rows={Math.min(12, Math.max(3, value.length + 1))} value={value.join("\n")} placeholder={placeholder}
        onChange={(e) => onChange(e.target.value ? e.target.value.split("\n") : [])}
        onBlur={() => {
          const clean = [...new Set(value.map((v) => v.trim()).filter(Boolean))];
          if (clean.join("\n") !== value.join("\n")) onChange(clean);
        }} />
      <p className="mt-1 text-xs text-slate-500">One per line</p>
    </>
  );
}

function ImageInput({ value, onChange }) {
  const [state, setState] = useState({ busy: false, error: "" });
  const input = useRef(null);
  const upload = async (file) => {
    if (!file) return;
    setState({ busy: true, error: "" });
    const body = new FormData();
    body.append("file", file);
    try {
      const { url } = await adminApi("/uploads/", { method: "POST", body });
      onChange(url);
      setState({ busy: false, error: "" });
    } catch (e) {
      setState({ busy: false, error: e.message });
    }
    if (input.current) input.current.value = "";
  };
  return (
    <div>
      <div className="flex flex-wrap items-center gap-2">
        {value && <img src={value} alt="" className="h-14 w-20 shrink-0 rounded-lg border border-line bg-white/5 object-contain" />}
        <input className="input min-w-0 flex-1 basis-40" value={value ?? ""} placeholder="Upload, or paste an image address" onChange={(e) => onChange(e.target.value)} />
        <button type="button" disabled={state.busy} onClick={() => input.current.click()} className="btn-ghost shrink-0 px-3 py-2 text-sm">
          {state.busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <ImageUp className="h-4 w-4" />} Upload
        </button>
        {value && <button type="button" onClick={() => onChange("")} className="rounded-lg p-2 text-slate-500 hover:bg-rose/10 hover:text-rose" aria-label="Remove image"><Trash2 className="h-4 w-4" /></button>}
      </div>
      <input ref={input} type="file" accept="image/png,image/jpeg,image/webp,image/avif,image/gif" className="hidden" onChange={(e) => upload(e.target.files[0])} />
      <p className={cn("mt-1 text-xs", state.error ? "text-rose" : "text-slate-500")} role={state.error ? "alert" : undefined}>{state.error || "JPG, PNG, WebP, AVIF or GIF, up to 8 MB"}</p>
    </div>
  );
}

function IconInput({ value, onChange }) {
  const [open, setOpen] = useState(false);
  return (
    <div>
      <button type="button" aria-expanded={open} onClick={() => setOpen(!open)} className="flex items-center gap-2 rounded-lg border border-line-strong bg-ink-2 px-3 py-2 text-sm text-slate-300 hover:text-white">
        <Icon name={value} className="h-5 w-5 text-cyan" /> Change icon <ChevronDown className={cn("h-4 w-4 text-slate-500 transition-transform", open && "rotate-180")} />
      </button>
      {open && (
        <div className="mt-2 grid grid-cols-7 gap-1.5 sm:grid-cols-12">
          {ICON_NAMES.map((n) => (
            <button type="button" key={n} title={n} aria-label={n} aria-pressed={value === n} onClick={() => { onChange(n); setOpen(false); }}
              className={cn("grid aspect-square place-items-center rounded-lg border transition", value === n ? "border-brand bg-brand/15 text-cyan" : "border-line text-slate-400 hover:text-white")}>
              <Icon name={n} className="h-4 w-4" />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

/** A list of small forms: add, remove, reorder. `field.fields` describes one row. */
function ItemsInput({ field, value = [], onChange }) {
  const [open, setOpen] = useState(null);
  const main = field.fields.find((f) => f.type === "text")?.name;
  const move = (i, by) => {
    const next = [...value];
    [next[i], next[i + by]] = [next[i + by], next[i]];
    onChange(next);
    setOpen(open === i ? i + by : open === i + by ? i : open);
  };
  const btn = "rounded p-1.5 text-slate-500 hover:bg-white/5 hover:text-white disabled:opacity-25";
  return (
    <div className="space-y-2">
      {value.map((row, i) => (
        <div key={i} className="rounded-lg border border-line-strong bg-ink-2/60">
          <div className="flex items-center gap-1 p-1.5">
            <button type="button" aria-expanded={open === i} onClick={() => setOpen(open === i ? null : i)} className="flex min-h-9 min-w-0 flex-1 items-center gap-2 px-1.5 text-left text-sm text-slate-200">
              <ChevronDown className={cn("h-4 w-4 shrink-0 text-slate-500 transition-transform", open !== i && "-rotate-90")} />
              <span className="truncate">{row[main] || "Untitled"}</span>
            </button>
            <button type="button" className={btn} disabled={i === 0} onClick={() => move(i, -1)} aria-label="Move up"><ArrowUp className="h-4 w-4" /></button>
            <button type="button" className={btn} disabled={i === value.length - 1} onClick={() => move(i, 1)} aria-label="Move down"><ArrowDown className="h-4 w-4" /></button>
            <button type="button" className={cn(btn, "hover:bg-rose/10 hover:text-rose")} onClick={() => { onChange(value.filter((_, n) => n !== i)); setOpen(null); }} aria-label={`Remove ${row[main] || "item"}`}><Trash2 className="h-4 w-4" /></button>
          </div>
          {open === i && (
            <div className="border-t border-line p-3">
              <FormFields fields={field.fields} values={{ ...blankRow(field.fields), ...row }}
                setValues={(fn) => onChange(value.map((r, n) => (n === i ? fn({ ...blankRow(field.fields), ...r }) : r)))} />
            </div>
          )}
        </div>
      ))}
      <button type="button" onClick={() => { onChange([...value, blankRow(field.fields)]); setOpen(value.length); }} className="inline-flex items-center gap-1 py-1 text-sm text-cyan hover:underline"><Plus className="h-4 w-4" /> Add</button>
    </div>
  );
}

function StatsInput({ value = [], onChange }) {
  const update = (i, k, v) => onChange(value.map((row, n) => (n === i ? { ...row, [k]: v } : row)));
  return (
    <div className="space-y-2">
      {value.map((row, i) => (
        <div key={i} className="flex gap-2">
          <input className="input w-28" placeholder="100%" value={row.value} onChange={(e) => update(i, "value", e.target.value)} />
          <input className="input flex-1" placeholder="Label" value={row.label} onChange={(e) => update(i, "label", e.target.value)} />
          <button type="button" onClick={() => onChange(value.filter((_, n) => n !== i))} className="rounded-lg px-2 text-slate-500 hover:bg-rose/10 hover:text-rose" aria-label="Remove"><Trash2 className="h-4 w-4" /></button>
        </div>
      ))}
      <button type="button" onClick={() => onChange([...value, { value: "", label: "" }])} className="inline-flex items-center gap-1 text-xs text-cyan hover:underline"><Plus className="h-3.5 w-3.5" /> Add stat</button>
    </div>
  );
}

function MarkdownInput({ value, onChange, rows = 12 }) {
  const [preview, setPreview] = useState(false);
  return (
    <div>
      <div className="mb-1.5 flex gap-1 text-xs">
        {["Write", "Preview"].map((t, i) => (
          <button key={t} type="button" onClick={() => setPreview(!!i)} className={cn("rounded px-2 py-1", preview === !!i ? "bg-white/10 text-white" : "text-slate-500 hover:text-white")}>{t}</button>
        ))}
      </div>
      {preview ? (
        <div className="prose-hz min-h-[200px] rounded-lg border border-line-strong bg-ink-2 p-4 text-sm"><Markdown>{value || "_Nothing to preview_"}</Markdown></div>
      ) : (
        <textarea rows={rows} className="input font-mono text-[13px]" value={value || ""} onChange={(e) => onChange(e.target.value)} />
      )}
    </div>
  );
}

function UserSelect({ value, onChange, multiple, required }) {
  const { data = [] } = useUserOptions();
  if (multiple) {
    const set = new Set(value || []);
    return (
      <div className="flex flex-wrap gap-1.5">
        {data.map((u) => (
          <button type="button" key={u.id} onClick={() => { set.has(u.id) ? set.delete(u.id) : set.add(u.id); onChange([...set]); }}
            className={cn("flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs transition", set.has(u.id) ? "border-brand bg-brand/15 text-white" : "border-line text-slate-400 hover:text-white")}>
            <span className="h-2 w-2 rounded-full" style={{ background: u.avatar_color }} />{u.name}
          </button>
        ))}
      </div>
    );
  }
  return (
    <select className="input" required={required} value={value ?? ""} onChange={(e) => onChange(e.target.value ? Number(e.target.value) : null)}>
      <option value="">{required ? "Choose a person" : "— Unassigned —"}</option>
      {data.map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}
    </select>
  );
}

/** `prospects` also lists new customers; `newCustomer` adds or corrects one in the same form (see CustomerInput). */
function ClientSelect({ value, onChange, required, onAdd, prospects, newCustomer }) {
  const { data = [] } = useClientOptions();
  const { data: people = [] } = useClientOptions(true, !!prospects);
  const option = (c) => <option key={c.id} value={c.id}>{c.company ? `${c.company} (${c.name})` : c.name}</option>;
  const person = newCustomer && people.find((c) => c.id === value);
  const button = "btn-ghost shrink-0 px-3 py-2 text-sm";
  return (
    <div className="flex flex-wrap gap-2">
      <select className="input min-w-0 flex-1" required={required} value={value ?? ""} onChange={(e) => onChange(e.target.value ? Number(e.target.value) : null)}>
        <option value="">{required ? "Choose a client" : "— None —"}</option>
        {people.length ? <><optgroup label="Clients">{data.map(option)}</optgroup><optgroup label="New customers">{people.map(option)}</optgroup></> : data.map(option)}
      </select>
      {person && <button type="button" onClick={() => onChange(value, { customer: person })} className={button}>Edit details</button>}
      {newCustomer && <button type="button" onClick={() => onChange(null, { customer: {} })} className={button}><Plus className="h-4 w-4" /> New customer</button>}
      {onAdd && <button type="button" onClick={onAdd} className="btn-ghost shrink-0 px-3 py-2 text-sm"><Plus className="h-4 w-4" /> Add client</button>}
    </div>
  );
}

const CUSTOMER = [
  { name: "name", label: "Name", required: true },
  { name: "company", label: "Company" },
  { name: "phone", label: "Phone", required: true },
  { name: "email", label: "Email", type: "email" },
  { name: "address", label: "Address", type: "textarea", span: 2, rows: 2 },
  { name: "gst_number", label: "GST number" },
];

/** Someone who isn't a client yet, typed in with their quotation. */
function CustomerInput({ value, onChange, errors }) {
  return (
    <div className="rounded-xl border border-line-strong bg-white/[0.03] p-4">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
        <p className="text-xs text-slate-400">Stays out of the Clients page until you send them there.</p>
        <button type="button" onClick={() => onChange(null)} className="min-h-9 text-sm text-cyan hover:underline">{value.id ? "Keep as it was" : "Choose from the list instead"}</button>
      </div>
      <FormFields fields={CUSTOMER} values={value} setValues={(fn) => onChange(fn(value))} errors={errors} />
    </div>
  );
}

export function Field({ field, value, onChange, error }) {
  const { type = "text", options = [], placeholder } = field;
  let control;
  switch (type) {
    case "textarea":
      control = <textarea rows={field.rows || 4} className="input" value={value ?? ""} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} />;
      break;
    case "markdown":
      control = <MarkdownInput value={value} onChange={onChange} rows={field.rows} />;
      break;
    case "select":
      control = (
        <select className="input" required={field.required} value={value ?? ""} onChange={(e) => onChange(field.numeric ? (e.target.value === "" ? null : Number(e.target.value)) : e.target.value)}>
          {field.allowEmpty && <option value="">—</option>}
          {options.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
        </select>
      );
      break;
    case "bool":
      control = (
        <button type="button" role="switch" aria-checked={!!value} onClick={() => onChange(!value)} className="flex items-center gap-3">
          <span className={cn("relative h-6 w-11 rounded-full transition", value ? "bg-brand" : "bg-white/10")}>
            <span className={cn("absolute top-0.5 h-5 w-5 rounded-full bg-[#fff] shadow transition-all", value ? "left-[22px]" : "left-0.5")} />
          </span>
          <span className="text-sm text-slate-300">{value ? field.on || "Yes" : field.off || "No"}</span>
        </button>
      );
      break;
    case "list":
      control = <ListInput value={value || []} onChange={onChange} placeholder={placeholder} />;
      break;
    case "lines":
      control = <LinesInput value={value || []} onChange={onChange} placeholder={placeholder} />;
      break;
    case "items":
      control = <ItemsInput field={field} value={value || []} onChange={onChange} />;
      break;
    case "bill":
      control = <BillLines value={value} onChange={onChange} />;
      break;
    case "image":
      control = <ImageInput value={value} onChange={onChange} />;
      break;
    case "stats":
      control = <StatsInput value={value || []} onChange={onChange} />;
      break;
    case "color":
      control = (
        <div className="flex items-center gap-2">
          <input type="color" className="h-9 w-12 cursor-pointer rounded border border-line-strong bg-transparent" value={value || "#1E82E8"} onChange={(e) => onChange(e.target.value)} />
          <input className="input" value={value || ""} onChange={(e) => onChange(e.target.value)} />
        </div>
      );
      break;
    case "icon":
      control = <IconInput value={value} onChange={onChange} />;
      break;
    case "user":
      control = <UserSelect value={value} onChange={onChange} required={field.required} />;
      break;
    case "users":
      control = <UserSelect value={value} onChange={onChange} multiple />;
      break;
    case "client":
      control = <ClientSelect value={value} onChange={onChange} required={field.required} onAdd={field.onAdd} prospects={field.prospects} newCustomer={field.newCustomer} />;
      break;
    case "custom":
      control = <field.Input value={value} onChange={onChange} />;
      break;
    case "customer":
      control = <CustomerInput value={value} onChange={onChange} errors={error} />;
      break;
    case "number":
      control = <input type="number" onFocus={(e) => e.target.select()} step={field.step || "any"} className="input" required={field.required} min={field.min} value={value ?? ""} onChange={(e) => onChange(e.target.value === "" ? null : e.target.value)} placeholder={placeholder} />;
      break;
    case "date":
      control = <input type="date" className="input" required={field.required} max={field.max} value={value ?? ""} onChange={(e) => onChange(e.target.value || null)} />;
      break;
    case "datetime":
      control = <input type="datetime-local" className="input" value={value ? value.slice(0, 16) : ""} onChange={(e) => onChange(e.target.value ? new Date(e.target.value).toISOString() : null)} />;
      break;
    default:
      control = <input type={type} className="input" value={value ?? ""} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} required={field.required} autoComplete={type === "password" ? "new-password" : undefined} />;
  }
  return (
    <div className={cn("field-glow min-w-0", field.span === 2 && "sm:col-span-2")}>
      <label className="label">{field.label}{field.required && " *"}</label>
      {control}
      {field.help && <p className="mt-1 text-xs text-slate-500">{field.help}</p>}
      {error && type !== "customer" && <p className="mt-1 text-xs text-rose">{[].concat(error)[0]}</p>}
    </div>
  );
}

/** Renders a grid of fields bound to `values`. `field.also(value, values)` returns other values to change along with it. */
export function FormFields({ fields, values, setValues, errors = {} }) {
  return (
    <div className="form-in grid gap-4 sm:grid-cols-2">
      {fields.filter((f) => !f.hidden?.(values)).map((f) => (
        <Field key={f.name} field={f} value={values[f.name]} error={errors[f.name]} onChange={(v, more) => setValues((s) => ({ ...s, [f.name]: v, ...f.also?.(v, s), ...more }))} />
      ))}
    </div>
  );
}

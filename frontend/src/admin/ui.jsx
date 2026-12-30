import { createContext, useCallback, useContext, useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Link, useLocation } from "react-router-dom";
import { AnimatePresence, motion } from "framer-motion";
import { AlertTriangle, CheckCircle2, Inbox, Loader2, X } from "lucide-react";
import { Counter } from "../components/motion";
import { cn, initials } from "../lib/utils";
import { entryFor } from "./nav";
import { EmptyScene, Scene } from "./scenes";

/* ------------------------------------------------------------------ toast */
const ToastCtx = createContext(() => {});
export const useToast = () => useContext(ToastCtx);

export function ToastProvider({ children }) {
  const [items, setItems] = useState([]);
  const push = useCallback((message, type = "success") => {
    const id = Math.random();
    setItems((i) => [...i, { id, message, type }]);
    setTimeout(() => setItems((i) => i.filter((t) => t.id !== id)), 3500);
  }, []);
  return (
    <ToastCtx.Provider value={push}>
      {children}
      <div className="pointer-events-none fixed inset-x-4 top-4 z-[100] flex flex-col items-center gap-2 print:hidden">
        <AnimatePresence>
          {items.map((t) => (
            <motion.div layout role="status" key={t.id} initial={{ opacity: 0, y: -40, scale: 0.8 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: -30 }}
              className={cn("relative flex items-center gap-2.5 overflow-hidden rounded-xl border px-4 py-3 text-sm shadow-2xl backdrop-blur",
                t.type === "error" ? "border-rose/40 bg-panel text-rose" : "border-mint/30 bg-panel text-white")}>
              {t.type === "error" ? <AlertTriangle className="h-4 w-4 shrink-0" /> : <CheckCircle2 className="h-4 w-4 shrink-0 text-mint" />}
              {t.message}
              <span aria-hidden className={cn("toast-time absolute inset-x-0 bottom-0 h-0.5", t.type === "error" ? "bg-rose" : "bg-mint")} />
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
    </ToastCtx.Provider>
  );
}

/* ---------------------------------------------------------------- buttons */
export function Button({ variant = "primary", size = "md", loading, className, children, ...rest }) {
  const v = {
    primary: "cta-shine relative overflow-hidden bg-gradient-to-r from-brand-600 to-brand text-on-accent shadow-lg shadow-brand/25 hover:shadow-brand/45 hover:brightness-110",
    ghost: "border border-line-strong bg-white/[0.02] text-slate-200 hover:border-brand/50 hover:bg-white/5",
    subtle: "text-slate-300 hover:bg-white/5 hover:text-white",
    danger: "bg-rose/15 text-rose hover:bg-rose/25",
  }[variant];
  const s = { sm: "min-h-8 px-2.5 text-xs", md: "min-h-10 px-4 text-sm", lg: "px-5 py-2.5 text-sm" }[size];
  return (
    <button className={cn("inline-flex items-center justify-center gap-1.5 rounded-xl font-medium transition duration-200 active:scale-95 disabled:pointer-events-none disabled:opacity-50 [&>svg]:shrink-0", v, s, className)} disabled={loading || rest.disabled} {...rest}>
      {loading && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
      {children}
    </button>
  );
}

/* --------------------------------------------------------- modal / drawer */
function useEsc(onClose) {
  useEffect(() => {
    const h = (e) => e.key === "Escape" && onClose?.();
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  }, [onClose]);
}

export function Modal({ open, onClose, title, children, width = "max-w-lg" }) {
  useEsc(open ? onClose : null);
  return createPortal(
    <AnimatePresence>
      {open && (
        <motion.div className="fixed inset-0 z-[90] grid place-items-center bg-black/60 p-4 backdrop-blur-sm" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onMouseDown={onClose}>
          <motion.div role="dialog" aria-modal="true" className={cn("w-full rounded-2xl border border-line-strong bg-panel shadow-2xl", width)}
            initial={{ y: 40, scale: 0.9 }} animate={{ y: 0, scale: 1 }} exit={{ y: 20, scale: 0.95, opacity: 0 }} transition={{ type: "spring", stiffness: 340, damping: 26 }} onMouseDown={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between border-b border-line px-5 py-4">
              <h3 className="text-base font-semibold">{title}</h3>
              <button onClick={onClose} className="rounded-md p-1 text-slate-400 hover:bg-white/5 hover:text-white" aria-label="Close"><X className="h-4 w-4" /></button>
            </div>
            <div className="max-h-[75vh] overflow-y-auto p-5 scroll-thin">{children}</div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body
  );
}

export function Drawer({ open, onClose, title, children, footer, width = "max-w-xl" }) {
  useEsc(open ? onClose : null);
  return createPortal(
    <AnimatePresence>
      {open && (
        <motion.div className="fixed inset-0 z-[90] bg-black/50 backdrop-blur-sm" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onMouseDown={onClose}>
          <motion.aside role="dialog" aria-modal="true" className={cn("absolute inset-y-0 right-0 flex w-full flex-col border-l border-line-strong bg-panel shadow-2xl sm:inset-y-3 sm:right-3 sm:rounded-2xl sm:border", width)}
            initial={{ x: "105%" }} animate={{ x: 0 }} exit={{ x: "105%" }} transition={{ type: "spring", damping: 30, stiffness: 300 }} onMouseDown={(e) => e.stopPropagation()}>
            <div className="drawer-head flex items-center justify-between gap-3 border-b border-line px-5 py-4 sm:rounded-t-2xl sm:px-6">
              <h3 className="text-base font-semibold">{title}</h3>
              <button onClick={onClose} className="rounded-md p-1 text-slate-400 hover:bg-white/5 hover:text-white" aria-label="Close"><X className="h-5 w-5" /></button>
            </div>
            <div className="flex-1 overflow-y-auto p-5 scroll-thin sm:p-6">{children}</div>
            {footer && <div className="flex flex-wrap justify-end gap-2 border-t border-line px-5 py-4 sm:px-6">{footer}</div>}
          </motion.aside>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body
  );
}

export function Confirm({ open, onClose, onConfirm, title = "Are you sure?", body, confirmLabel = "Delete", loading }) {
  return (
    <Modal open={open} onClose={onClose} title={title} width="max-w-sm">
      <p className="text-sm text-slate-400">{body}</p>
      <div className="mt-6 flex justify-end gap-2">
        <Button variant="ghost" onClick={onClose}>Cancel</Button>
        <Button variant="danger" onClick={onConfirm} loading={loading}>{confirmLabel}</Button>
      </div>
    </Modal>
  );
}

/* ------------------------------------------------------------- display */
const TONES = {
  gray: "bg-white/5 text-slate-300 ring-white/10",
  blue: "bg-brand/15 text-brand-soft ring-brand/30",
  cyan: "bg-cyan/15 text-cyan ring-cyan/30",
  green: "bg-mint/15 text-mint ring-mint/30",
  amber: "bg-amber/15 text-amber ring-amber/30",
  red: "bg-rose/15 text-rose ring-rose/30",
  violet: "bg-violet/15 text-violet-soft ring-violet/30",
};
export function Badge({ tone = "gray", children, className }) {
  return <span className={cn("inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-xs font-medium ring-1 ring-inset", TONES[tone], className)}>{children}</span>;
}

export const STATUS_TONES = {
  // projects
  planning: "violet", active: "blue", on_hold: "amber", completed: "green", cancelled: "gray",
  // tasks
  todo: "gray", in_progress: "blue", review: "amber", done: "green",
  // leads
  new: "cyan", contacted: "blue", qualified: "violet", proposal: "amber", won: "green", lost: "gray",
  // applications
  reviewing: "blue", interview: "violet", offer: "amber", hired: "green", rejected: "gray",
  // posts
  draft: "gray", published: "green",
  // subscriptions
  trial: "violet", paused: "amber",
  // quotations and invoices
  sent: "blue", accepted: "green", declined: "gray", expired: "amber", paid: "green", partly_paid: "violet", overdue: "red",
};
const STATUS_NAMES = { accepted: "won", declined: "lost" };
export function StatusBadge({ value, label }) {
  return <Badge tone={STATUS_TONES[value] || "gray"}>{label || STATUS_NAMES[value] || String(value).replace(/_/g, " ")}</Badge>;
}

export const PRIORITY = { 1: ["Low", "gray"], 2: ["Medium", "blue"], 3: ["High", "amber"], 4: ["Urgent", "red"] };
export function PriorityBadge({ value }) {
  const [label, tone] = PRIORITY[value] || PRIORITY[2];
  return <Badge tone={tone}>{label}</Badge>;
}

export function Avatar({ user, size = 28, className }) {
  if (!user) return <div className={cn("grid place-items-center rounded-full border border-dashed border-line-strong text-[10px] text-slate-500", className)} style={{ width: size, height: size }}>?</div>;
  return (
    <div title={user.name} className={cn("grid shrink-0 place-items-center rounded-full font-semibold text-on-accent ring-2 ring-panel", className)}
      style={{ width: size, height: size, fontSize: size * 0.38, background: user.avatar_color || "#1E82E8" }}>
      {initials(user.name)}
    </div>
  );
}

export function Progress({ value = 0, color = "#1E82E8", className }) {
  return (
    <div className={cn("progress h-1.5 w-full overflow-hidden rounded-full bg-white/[0.08]", className)}>
      <motion.div className="relative h-full overflow-hidden rounded-full" style={{ background: color }} initial={{ width: 0 }} animate={{ width: `${value}%` }} transition={{ duration: 0.8, ease: [0.22, 1, 0.36, 1] }} />
    </div>
  );
}

export function Empty({ icon: I = Inbox, title = "Nothing here yet", children }) {
  return (
    <div className="rise-in flex flex-col items-center justify-center rounded-2xl border border-dashed border-line-strong px-4 py-10 text-center">
      <EmptyScene icon={I} />
      <p className="mt-3 font-medium text-slate-300">{title}</p>
      {children && <div className="mt-1 text-sm text-slate-500">{children}</div>}
    </div>
  );
}

export function Spinner({ className }) {
  return <Loader2 className={cn("h-5 w-5 animate-spin text-brand", className)} />;
}

/** The banner at the top of every page, in the page's own colour with its own moving picture (see nav.js). */
export function PageTitle({ title, subtitle, children }) {
  const { pathname } = useLocation();
  const here = entryFor(pathname);
  return (
    <div className="card page-banner mb-6 overflow-hidden">
      <div className="relative flex flex-wrap items-center gap-x-6 gap-y-4 p-5 sm:p-6 md:pr-60">
        <div className="min-w-0 flex-1 basis-64">
          <h1 aria-label={title} className="text-2xl font-bold sm:text-3xl">
            {title.split(" ").map((w, i) => <span key={i} aria-hidden><span className="word-in inline-block" style={{ animationDelay: `${0.08 + i * 0.07}s` }}>{w}</span>{" "}</span>)}
          </h1>
          {subtitle && <p className="mt-1.5 max-w-xl text-sm text-slate-400">{subtitle}</p>}
        </div>
        {children && <div className="flex flex-wrap items-center gap-2">{children}</div>}
      </div>
      <div className="pop-in pointer-events-none absolute inset-y-0 right-4 hidden items-center md:flex"><Scene name={here?.scene} className="h-[104px] w-auto" /></div>
    </div>
  );
}

export function Tabs({ tabs, value, onChange, className }) {
  const id = useId();
  const row = useRef(null);
  useEffect(() => { // on a phone the chosen tab may be past the edge
    const on = row.current.querySelector("[aria-pressed=true]");
    if (on) row.current.scrollLeft = on.offsetLeft - (row.current.clientWidth - on.offsetWidth) / 2;
  }, [value]);
  return (
    <div ref={row} className={cn("scroll-x relative flex gap-1 rounded-xl border border-line bg-panel/60 p-1", className)}>
      {tabs.map(([key, label, count]) => (
        <button key={key} type="button" aria-pressed={value === key} onClick={() => onChange(key)} className={cn("relative min-h-9 shrink-0 whitespace-nowrap rounded-lg px-3.5 text-sm font-medium transition-colors", value === key ? "text-white" : "text-slate-400 hover:text-white")}>
          {value === key && <motion.span layoutId={id} className="accent-pill absolute inset-0 rounded-lg" transition={{ type: "spring", stiffness: 420, damping: 34 }} />}
          <span className="relative">{label}{count != null && <span className="ml-1.5 rounded-md bg-white/10 px-1.5 text-xs text-slate-300">{count}</span>}</span>
        </button>
      ))}
    </div>
  );
}

/** A small either/or switch whose highlight slides. options: [[value, label, Icon?]]; without a label the icon stands alone. */
export function Segmented({ options, value, onChange, label, className }) {
  const id = useId();
  return (
    <div role="group" aria-label={label} className={cn("scroll-x flex max-w-full gap-1 rounded-xl border border-line bg-panel/60 p-1", className)}>
      {options.map(([v, text, I]) => (
        <button key={v} type="button" aria-pressed={value === v} aria-label={text ? undefined : `${v} view`} onClick={() => onChange(v)} className={cn("relative inline-flex min-h-8 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg px-2.5 text-xs font-medium transition-colors", value === v ? "text-white" : "text-slate-400 hover:text-white")}>
          {value === v && <motion.span layoutId={id} className="accent-pill absolute inset-0 rounded-lg" transition={{ type: "spring", stiffness: 420, damping: 34 }} />}
          {I && <I className="relative h-3.5 w-3.5" />}{text && <span className="relative">{text}</span>}
        </button>
      ))}
    </div>
  );
}

/** Round progress; whatever is inside sits in the middle. `value` is 0-100. */
export function Ring({ value = 0, color = "#1E82E8", size = 56, stroke = 5, children, className }) {
  const r = (size - stroke) / 2, mid = size / 2;
  const part = Math.max(0, Math.min(100, value)) / 100;
  return (
    <span className={cn("relative grid shrink-0 place-items-center", className)} style={{ width: size, height: size }}>
      <svg aria-hidden width={size} height={size} className="absolute inset-0 -rotate-90" fill="none" strokeLinecap="round">
        <circle cx={mid} cy={mid} r={r} strokeWidth={stroke} className="stroke-white/[0.08]" />
        <motion.circle cx={mid} cy={mid} r={r} strokeWidth={stroke} stroke={color} initial={{ pathLength: 0, opacity: 0 }} animate={{ pathLength: part, opacity: part ? 1 : 0 }} transition={{ duration: 1.1, ease: [0.22, 1, 0.36, 1], delay: 0.15 }} />
      </svg>
      <span className="relative text-center leading-none">{children}</span>
    </span>
  );
}

/** Tick a task off: the tick draws itself and throws a few sparks. */
export function DoneButton({ done, onClick, label }) {
  return (
    <button type="button" onClick={onClick} aria-label={label} className="group/done relative -m-2 grid h-10 w-10 shrink-0 place-items-center">
      <span className={cn("grid h-6 w-6 place-items-center rounded-full border-2 transition duration-200 group-active/done:scale-75", done ? "border-mint bg-mint" : "border-line-strong group-hover/done:scale-110 group-hover/done:border-mint")}>
        <svg viewBox="0 0 16 16" className="h-3.5 w-3.5" fill="none" stroke="#fff" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
          <motion.path d="m3.5 8.5 3 3 6-7" initial={false} animate={{ pathLength: done ? 1 : 0, opacity: done ? 1 : 0 }} transition={{ duration: 0.25 }} />
        </svg>
      </span>
      {done && <span aria-hidden className="absolute inset-0">{Array.from({ length: 8 }, (_, i) => <i key={i} className="spark" style={{ "--a": `${i * 45}deg`, background: ["#10b981", "#35c8f5", "#ffc94d"][i % 3] }} />)}</span>}
    </button>
  );
}

/** Grey bars in the shape of a list while it loads. */
export function RowsLoading({ rows = 4 }) {
  return <div role="status" aria-label="Loading" className="divide-y divide-line">{Array.from({ length: rows }, (_, i) => (
    <div key={i} className="flex animate-pulse items-center gap-4 px-4 py-4" style={{ animationDelay: `${i * 0.12}s` }}><span className="h-8 w-8 shrink-0 rounded-lg bg-white/[0.06]" /><span className="h-3 w-1/3 rounded bg-white/[0.06]" /><span className="ml-auto h-3 w-1/5 rounded bg-white/[0.05]" /></div>
  ))}</div>;
}

export function StatCard({ icon: I, label, value, hint, tone = "#1E82E8", to, delay = 0 }) {
  const inner = (
    <>
      <div aria-hidden className="absolute -right-8 -top-8 h-28 w-28 rounded-full opacity-25 blur-2xl transition duration-500 group-hover:scale-150 group-hover:opacity-40" style={{ background: tone }} />
      <div className="relative flex items-start justify-between gap-2">
        <span className="text-sm text-slate-400">{label}</span>
        {I && <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl transition duration-300 group-hover:-rotate-12 group-hover:scale-110" style={{ color: tone, background: `color-mix(in srgb, ${tone} 15%, transparent)` }}><I className="h-4 w-4" /></span>}
      </div>
      <Counter value={value} className={cn("relative mt-2 block font-display font-bold tabular-nums text-white", String(value).length > 5 ? "text-xl sm:text-3xl" : "text-3xl sm:text-4xl")} />
      {hint && <div className="relative mt-1 text-xs text-slate-500">{hint}</div>}
      <span aria-hidden className="grow-in absolute inset-x-0 bottom-0 h-0.5" style={{ background: `linear-gradient(90deg, ${tone}, transparent)`, animationDelay: `${delay + 0.3}s` }} />
    </>
  );
  const cls = "card rise-in group relative block h-full min-w-0 overflow-hidden p-4 transition duration-300 hover:-translate-y-1 hover:border-line-strong sm:p-5";
  return to ? <Link to={to} className={cls} style={{ animationDelay: `${delay}s` }}>{inner}</Link> : <div className={cls} style={{ animationDelay: `${delay}s` }}>{inner}</div>;
}

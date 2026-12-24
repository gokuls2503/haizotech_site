import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { AnimatePresence, motion } from "framer-motion";
import { CornerDownLeft, Plus, Search } from "lucide-react";
import { adminApi } from "../lib/api";
import { useAuth } from "../lib/auth";
import { cn } from "../lib/utils";
import { ACTIONS, NAV, PROFILE, allowed, entryFor } from "./nav";

/** Ctrl/Cmd + K: jump to any page, project or common job by typing a few letters. */
export default function CommandMenu({ open, setOpen }) {
  useEffect(() => {
    const onKey = (e) => { if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") { e.preventDefault(); setOpen((o) => !o); } };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [setOpen]);
  return createPortal(<AnimatePresence>{open && <Panel close={() => setOpen(false)} />}</AnimatePresence>, document.body);
}

function Panel({ close }) {
  const { user } = useAuth();
  const nav = useNavigate();
  const [q, setQ] = useState("");
  const [active, setActive] = useState(0);
  const list = useRef(null);
  const { data } = useQuery({ queryKey: ["admin", "projects", "menu"], queryFn: () => adminApi("/projects/", { params: { page_size: 100 } }), staleTime: 60_000 });

  const items = useMemo(() => {
    const pages = [...NAV.filter((g) => allowed(user, g.role)).flatMap((g) => g.items.filter((i) => allowed(user, i.role)).map((i) => ({ ...i, kind: g.group }))), { ...PROFILE, kind: "Account" }];
    const jobs = ACTIONS.filter((a) => allowed(user, a.role)).map((a) => ({ ...a, kind: "Action", icon: Plus, color: entryFor(a.like).color }));
    const projects = (data?.results || []).map((p) => ({ to: `/admin/projects/${p.id}`, label: p.name, words: `${p.code} ${p.client_name || ""}`, kind: "Project", icon: entryFor("/admin/projects").icon, color: p.color }));
    const words = q.toLowerCase().split(/\s+/).filter(Boolean);
    return [...jobs, ...pages, ...projects].filter((i) => words.every((w) => `${i.label} ${i.words || ""} ${i.kind}`.toLowerCase().includes(w)));
  }, [user, data, q]);

  useEffect(() => { list.current?.querySelector('[aria-selected="true"]')?.scrollIntoView({ block: "nearest" }); }, [active]);
  const go = (i) => { if (i) { close(); nav(i.to); } };
  const onKeyDown = (e) => {
    if (e.key === "Escape") close();
    if (e.key === "Enter") { e.preventDefault(); go(items[active]); }
    if (e.key === "ArrowDown" || e.key === "ArrowUp") { e.preventDefault(); if (items.length) setActive((a) => (a + (e.key === "ArrowDown" ? 1 : -1) + items.length) % items.length); }
  };
  return (
    <motion.div className="fixed inset-0 z-[95] bg-black/60 px-4 pt-[12vh] backdrop-blur-sm" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onMouseDown={close}>
      <motion.div role="dialog" aria-modal="true" aria-label="Search the admin" onMouseDown={(e) => e.stopPropagation()} className="mx-auto max-w-xl overflow-hidden rounded-2xl border border-line-strong bg-panel shadow-2xl"
        initial={{ y: -24, scale: 0.96 }} animate={{ y: 0, scale: 1 }} exit={{ y: -16, scale: 0.97 }} transition={{ type: "spring", stiffness: 380, damping: 28 }}>
        <div className="flex items-center gap-3 border-b border-line px-4">
          <Search className="h-4 w-4 shrink-0 text-cyan" />
          <input autoFocus role="combobox" aria-expanded="true" aria-controls="cmd-list" aria-activedescendant={items[active] ? `cmd-${active}` : undefined} aria-label="Search" value={q} placeholder="Go to a page, a project, or add something…"
            onChange={(e) => { setQ(e.target.value); setActive(0); }} onKeyDown={onKeyDown} className="min-w-0 flex-1 bg-transparent py-4 text-base text-white outline-none placeholder:text-slate-500 focus-visible:outline-none sm:text-sm" />
          <kbd className="hidden rounded border border-line px-1.5 py-0.5 text-[10px] text-slate-500 sm:block">Esc</kbd>
        </div>
        <ul id="cmd-list" ref={list} role="listbox" aria-label="Results" className="max-h-[50vh] overflow-y-auto p-2 scroll-thin">
          {items.map((i, n) => (
            <li key={i.to} id={`cmd-${n}`} role="option" aria-selected={n === active} onPointerMove={() => setActive(n)} onClick={() => go(i)} className="relative flex min-h-11 cursor-pointer items-center gap-3 rounded-xl px-3 text-sm">
              {n === active && <motion.span layoutId="cmd-active" className="absolute inset-0 rounded-xl bg-brand/15 ring-1 ring-brand/30" transition={{ type: "spring", stiffness: 600, damping: 42 }} />}
              <span className="relative grid h-7 w-7 shrink-0 place-items-center rounded-lg" style={{ color: i.color, background: `color-mix(in srgb, ${i.color} 16%, transparent)` }}><i.icon className="h-4 w-4" /></span>
              <span className={cn("relative min-w-0 flex-1 truncate", n === active ? "text-white" : "text-slate-300")}>{i.label}</span>
              <span className="relative text-xs text-slate-500">{i.kind}</span>
              {n === active && <CornerDownLeft className="relative h-3.5 w-3.5 text-cyan" />}
            </li>
          ))}
          {items.length === 0 && <li className="px-3 py-8 text-center text-sm text-slate-500">Nothing called "{q}"</li>}
        </ul>
      </motion.div>
    </motion.div>
  );
}

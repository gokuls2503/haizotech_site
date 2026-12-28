import { useEffect, useState } from "react";
import { Link, NavLink, Outlet, useLocation } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { AnimatePresence, motion } from "framer-motion";
import { ChevronDown, ExternalLink, LogOut, Menu, Search, X } from "lucide-react";
import { adminApi } from "../lib/api";
import { useAuth } from "../lib/auth";
import { cn } from "../lib/utils";
import { ThemeToggle } from "../lib/theme";
import CommandMenu from "./CommandMenu";
import { NAV, allowed, entryFor } from "./nav";
import { Avatar } from "./ui";

const CLOSED = "hz_admin_closed";
const readClosed = () => { try { return JSON.parse(localStorage.getItem(CLOSED)) || []; } catch { return []; } };

export const useDashboard = () => useQuery({ queryKey: ["admin", "dashboard"], queryFn: () => adminApi("/dashboard/"), refetchInterval: 60_000 });

/** Things waiting for someone, shown as counts in the menu. */
function useBadges() {
  const { data: d } = useDashboard();
  return { overdue: d?.tasks.overdue_mine, leads: d?.leads?.new, applications: d?.applications_new, renewals: d?.renewals?.count };
}

function NavItem({ item: i, badge, onNavigate, id }) {
  return (
    <NavLink to={i.to} end={i.end} onClick={onNavigate} style={{ "--c": i.color }}
      className={({ isActive }) => cn("group relative flex min-h-10 items-center gap-3 rounded-xl px-2 text-sm transition-colors lg:min-h-9", isActive ? "text-white" : "text-slate-400 hover:text-white")}>
      {({ isActive }) => (
        <>
          {isActive && (
            <motion.span layoutId={`admin-nav-${id}`} className="absolute inset-0 rounded-xl" transition={{ type: "spring", stiffness: 420, damping: 34 }}
              style={{ background: "linear-gradient(90deg, color-mix(in srgb, var(--c) 26%, transparent), color-mix(in srgb, var(--c) 6%, transparent))", boxShadow: "inset 3px 0 0 var(--c)" }} />
          )}
          <span className={cn("relative grid h-7 w-7 shrink-0 place-items-center rounded-lg transition duration-300 group-hover:scale-110 group-hover:-rotate-6", isActive ? "text-on-accent" : "text-[var(--c)]")}
            style={{ background: isActive ? "var(--c)" : "color-mix(in srgb, var(--c) 13%, transparent)" }}><i.icon className="h-4 w-4" /></span>
          <span className="relative transition-transform duration-300 group-hover:translate-x-0.5">{i.label}</span>
          {badge > 0 && (
            <motion.span key={badge} initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ type: "spring", stiffness: 420, damping: 16 }} className="relative ml-auto grid h-5 min-w-5 place-items-center rounded-full bg-rose/15 px-1.5 text-[11px] font-semibold text-rose">{badge}</motion.span>
          )}
        </>
      )}
    </NavLink>
  );
}

function Sidebar({ onNavigate, onSearch, id }) {
  const { user, logout } = useAuth();
  const { pathname } = useLocation();
  const badges = useBadges();
  const [closed, setClosed] = useState(readClosed);
  const toggle = (g) => setClosed((c) => {
    const next = c.includes(g) ? c.filter((x) => x !== g) : [...c, g];
    try { localStorage.setItem(CLOSED, JSON.stringify(next)); } catch { /* private mode */ }
    return next;
  });
  const here = entryFor(pathname);
  return (
    <div className="flex h-full flex-col">
      <Link to="/admin" className="group flex items-center gap-2.5 px-5 pb-4 pt-5" onClick={onNavigate}>
        <img src="/logo.svg" alt="" className="h-7 transition-transform duration-700 ease-out group-hover:rotate-[360deg]" />
        <span className="font-display font-bold text-white">Haizo<span className="text-cyan">Tech</span></span>
        <span className="ml-1 rounded-md bg-brand/15 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-cyan">Admin</span>
      </Link>
      <button type="button" onClick={onSearch} className="group mx-3 mb-4 flex min-h-10 items-center gap-2.5 rounded-xl border border-line bg-white/[0.03] px-3 text-sm text-slate-500 transition hover:border-brand/50 hover:text-slate-300">
        <Search className="h-4 w-4 transition-transform duration-300 group-hover:scale-110 group-hover:text-cyan" /> Find anything
        <kbd className="ml-auto hidden rounded border border-line px-1.5 text-[10px] leading-5 lg:block">{/Mac|iPhone|iPad/.test(navigator.platform) ? "⌘ K" : "Ctrl K"}</kbd>
      </button>
      <nav className="flex-1 space-y-4 overflow-y-auto px-3 pb-6 scroll-thin">
        {NAV.filter((g) => allowed(user, g.role)).map((g) => {
          const items = g.items.filter((i) => allowed(user, i.role));
          const shut = closed.includes(g.group);
          const waiting = shut ? items.reduce((n, i) => n + (badges[i.badge] || 0), 0) : 0;
          return (
            <div key={g.group}>
              <button type="button" aria-expanded={!shut} onClick={() => toggle(g.group)} className="flex w-full items-center gap-1.5 px-2 pb-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-500 transition-colors hover:text-slate-300">
                {g.group}
                {waiting > 0 && <span className="h-1.5 w-1.5 rounded-full bg-rose" />}
                <ChevronDown className={cn("ml-auto h-3.5 w-3.5 transition-transform duration-300", shut && "-rotate-90")} />
              </button>
              <AnimatePresence initial={false}>
                {(!shut || items.includes(here)) && (
                  <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.25 }} className="space-y-0.5 overflow-hidden">
                    {items.filter((i) => !shut || i === here).map((i) => <NavItem key={i.to} item={i} badge={badges[i.badge]} onNavigate={onNavigate} id={id} />)}
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          );
        })}
      </nav>
      <div className="border-t border-line p-3">
        <Link to="/admin/profile" onClick={onNavigate} className="group flex items-center gap-3 rounded-xl p-2 transition-colors hover:bg-white/[0.04]">
          <span className="relative transition-transform duration-300 group-hover:scale-110"><Avatar user={user} size={34} /><span className="absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full bg-mint ring-2 ring-panel"><span aria-hidden className="live-ping absolute inset-0 rounded-full bg-mint" /></span></span>
          <div className="min-w-0 flex-1">
            <div className="truncate text-sm font-medium text-white">{user.name}</div>
            <div className="truncate text-xs capitalize text-slate-500">{user.role}</div>
          </div>
        </Link>
        <div className="mt-1 flex gap-1">
          <a href="/" target="_blank" className="group flex min-h-9 flex-1 items-center justify-center gap-1.5 rounded-lg text-xs text-slate-400 transition-colors hover:bg-white/[0.04] hover:text-white"><ExternalLink className="h-3.5 w-3.5 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" /> View site</a>
          <ThemeToggle className="shrink-0 border-transparent" />
          <button onClick={logout} className="group flex min-h-9 flex-1 items-center justify-center gap-1.5 rounded-lg text-xs text-slate-400 transition-colors hover:bg-rose/10 hover:text-rose"><LogOut className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" /> Sign out</button>
        </div>
      </div>
    </div>
  );
}

/** The light on a card follows the pointer: one listener for the whole admin, drawn by .admin .card::before. */
const followPointer = (e) => {
  const card = e.target.closest?.(".card");
  if (!card) return;
  const r = card.getBoundingClientRect();
  card.style.setProperty("--mx", `${e.clientX - r.left}px`);
  card.style.setProperty("--my", `${e.clientY - r.top}px`);
};

export default function AdminLayout() {
  const [open, setOpen] = useState(false);
  const [finding, setFinding] = useState(false);
  const { pathname } = useLocation();
  const here = entryFor(pathname);
  useEffect(() => { document.title = here ? `${here.label} · HaizoTech Admin` : "HaizoTech Admin"; }, [here]);
  useEffect(() => { setOpen(false); window.scrollTo({ top: 0, behavior: "instant" }); }, [pathname]);
  const search = () => { setOpen(false); setFinding(true); };

  return (
    <div className="admin relative isolate min-h-screen bg-ink" style={{ "--accent": here?.color || "#1e82e8" }} onPointerMove={followPointer}>
      <div aria-hidden className="pointer-events-none fixed inset-0 -z-10 overflow-hidden print:hidden">
        <div className="grid-bg absolute inset-0 opacity-60" />
        <div className="admin-aura drift absolute -right-40 -top-56 h-[620px] w-[620px]" />
        <div className="admin-aura drift drift-b absolute -bottom-72 left-1/4 h-[560px] w-[560px] opacity-70" />
      </div>
      <aside className="fixed inset-y-3 left-3 z-30 hidden w-60 overflow-hidden rounded-2xl border border-line bg-panel/80 shadow-xl shadow-black/10 backdrop-blur-xl lg:block print:hidden">
        <Sidebar id="desk" onSearch={search} />
      </aside>
      <AnimatePresence>
        {open && (
          <motion.div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm lg:hidden" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setOpen(false)}>
            <motion.aside className="relative h-full w-72 max-w-[85vw] border-r border-line bg-ink-2" initial={{ x: -300 }} animate={{ x: 0 }} exit={{ x: -300 }} transition={{ type: "spring", stiffness: 320, damping: 32 }} onClick={(e) => e.stopPropagation()}>
              <button className="absolute right-3 top-4 z-10 grid h-9 w-9 place-items-center rounded-lg text-slate-400" onClick={() => setOpen(false)} aria-label="Close menu"><X className="h-5 w-5" /></button>
              <Sidebar id="phone" onNavigate={() => setOpen(false)} onSearch={search} />
            </motion.aside>
          </motion.div>
        )}
      </AnimatePresence>
      <div className="lg:pl-[252px] print:pl-0">
        <header className="sticky top-0 z-30 flex h-14 items-center gap-1.5 border-b border-line bg-ink/80 px-3 backdrop-blur lg:hidden print:hidden">
          <button onClick={() => setOpen(true)} className="grid h-10 w-10 place-items-center rounded-lg text-white" aria-label="Open menu"><Menu className="h-5 w-5" /></button>
          <span className="min-w-0 truncate font-display font-bold text-white">{here?.label || "HaizoTech Admin"}</span>
          <button onClick={search} className="ml-auto grid h-10 w-10 place-items-center rounded-lg text-slate-300" aria-label="Find anything"><Search className="h-5 w-5" /></button>
          <ThemeToggle />
        </header>
        <motion.main key={pathname} initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }} className="mx-auto max-w-[1400px] p-4 sm:p-6 lg:pt-3 print:p-0">
          <Outlet />
        </motion.main>
      </div>
      <CommandMenu open={finding} setOpen={setFinding} />
    </div>
  );
}

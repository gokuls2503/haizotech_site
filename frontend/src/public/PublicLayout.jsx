import { useEffect, useRef, useState } from "react";
import { Link, NavLink, Outlet, useLocation } from "react-router-dom";
import { AnimatePresence, motion, useInView, useReducedMotion, useScroll, useSpring } from "framer-motion";
import { ArrowRight, ArrowUpRight, Landmark, Mail, MapPin, Menu, Phone, X } from "lucide-react";
import { useSettings } from "../lib/usePublic";
import { InstagramIcon, LinkedInIcon, WhatsAppIcon } from "../lib/icons";
import { ContentLink, ContentProvider, Seo, isPageOn, usePages, useSection } from "../lib/content";
import { cn } from "../lib/utils";
import { Magnetic } from "../components/motion";
import { ThemeToggle } from "../lib/theme";
import FooterScene from "./FooterScene";
import NotFound from "./pages/NotFound";

export function Logo({ className }) {
  const c = useSection("global", "header");
  return (
    <Link to="/" className={cn("flex min-w-0 items-center gap-2.5", className)} aria-label={`${c.name}${c.name_accent} home`}>
      {c.logo && <img src={c.logo} alt="" className="h-8 w-auto max-w-36 object-contain" />}
      <span className="truncate font-display text-lg font-bold tracking-tight text-white">
        {c.name}<span className="text-cyan">{c.name_accent}</span>
      </span>
    </Link>
  );
}

/** Links from the admin, minus any that point to a page that's switched off. */
function useLinks(list) {
  const pages = usePages();
  return list.filter((l) => l.label && l.to && isPageOn(pages, l.to));
}
const isPage = (to) => /^\/(?!\/)[^#]*$/.test(to);

function Navbar() {
  const [scrolled, setScrolled] = useState(false);
  const [open, setOpen] = useState(false);
  const { pathname } = useLocation();
  const c = useSection("global", "header");
  const menu = useLinks(c.menu);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 12);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);
  useEffect(() => setOpen(false), [pathname]);

  return (
    <header
      className={cn(
        "fixed inset-x-0 top-0 z-50 transition-all duration-300",
        scrolled ? "border-b border-line bg-ink/75 backdrop-blur-xl" : "bg-transparent"
      )}
    >
      <div className="container-x flex h-16 items-center justify-between">
        <Logo />
        <nav className="hidden items-center gap-1 lg:flex">
          {menu.map((n, i) => !isPage(n.to) ? (
            <ContentLink key={i} to={n.to} className="px-3.5 py-2 text-sm font-medium text-slate-300 transition hover:text-white">{n.label}</ContentLink>
          ) : (
            <NavLink key={i} to={n.to} className="relative px-3.5 py-2 text-sm font-medium text-slate-300 transition hover:text-white">
              {({ isActive }) => (
                <>
                  {isActive && (
                    <motion.span layoutId="nav-pill" className="absolute inset-0 rounded-lg bg-white/[0.07]" transition={{ type: "spring", stiffness: 380, damping: 30 }} />
                  )}
                  <span className={cn("relative", isActive && "text-white")}>{n.label}</span>
                </>
              )}
            </NavLink>
          ))}
        </nav>
        <div className="flex items-center gap-2">
          <ThemeToggle />
          {c.cta_label && (
            <Magnetic className="hidden sm:block">
              <ContentLink to={c.cta_to} className="btn-primary py-2.5">
                {c.cta_label} <ArrowUpRight className="h-4 w-4" />
              </ContentLink>
            </Magnetic>
          )}
          <button className="rounded-lg p-2 text-white lg:hidden" onClick={() => setOpen((o) => !o)} aria-label="Toggle menu" aria-expanded={open}>
            {open ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
          </button>
        </div>
      </div>

      <AnimatePresence>
        {open && (
          <motion.nav
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            className="overflow-hidden border-t border-line bg-ink/95 backdrop-blur-xl lg:hidden"
          >
            <div className="container-x flex flex-col gap-1 py-4">
              {[...menu, ...(menu.some((n) => n.to === "/contact") ? [] : [{ to: "/contact", label: "Contact" }])].map((n, i) => (
                <motion.div key={i} initial={{ opacity: 0, x: -12 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: i * 0.04 }}>
                  {isPage(n.to) ? (
                    <NavLink
                      to={n.to}
                      className={({ isActive }) => cn("block rounded-lg px-3 py-3 text-base font-medium", isActive ? "bg-white/[0.07] text-white" : "text-slate-300")}
                    >
                      {n.label}
                    </NavLink>
                  ) : (
                    <ContentLink to={n.to} onClick={() => setOpen(false)} className="block rounded-lg px-3 py-3 text-base font-medium text-slate-300">{n.label}</ContentLink>
                  )}
                </motion.div>
              ))}
            </div>
          </motion.nav>
        )}
      </AnimatePresence>
    </header>
  );
}

const EASE = [0.22, 1, 0.36, 1];
const group = (gap, delay = 0) => ({ show: { transition: { staggerChildren: gap, delayChildren: delay } } });
const up = { hidden: { opacity: 0, y: 18 }, show: { opacity: 1, y: 0, transition: { duration: 0.5, ease: EASE } } };
const fromLeft = { hidden: { opacity: 0, x: -20 }, show: { opacity: 1, x: 0, transition: { duration: 0.45, ease: EASE } } };
const popIn = { hidden: { opacity: 0, scale: 0.3, rotate: -30 }, show: { opacity: 1, scale: 1, rotate: 0, transition: { type: "spring", stiffness: 300, damping: 15 } } };

/** Slides aside on hover to make room for a small arrow, over an underline that draws itself. */
function FooterLink({ l }) {
  return (
    <ContentLink to={l.to} className="group/link relative inline-flex max-w-full items-center text-slate-400 transition-colors hover:text-white focus-visible:text-white">
      <ArrowRight aria-hidden className="absolute left-0 h-3.5 w-3.5 -translate-x-2 text-cyan opacity-0 transition duration-300 group-hover/link:translate-x-0 group-hover/link:opacity-100 group-focus-visible/link:translate-x-0 group-focus-visible/link:opacity-100" />
      <span className="relative min-w-0 transition-transform duration-300 group-hover/link:translate-x-5 group-focus-visible/link:translate-x-5">
        {l.label}
        <span aria-hidden className="absolute inset-x-0 -bottom-0.5 h-px origin-left scale-x-0 bg-cyan transition-transform duration-300 group-hover/link:scale-x-100 group-focus-visible/link:scale-x-100" />
      </span>
    </ContentLink>
  );
}

function Footer() {
  const reduce = useReducedMotion();
  const ref = useRef(null);
  const inView = useInView(ref);
  // no margin: the footer is the end of the page, so nothing can scroll further into view
  const enter = { initial: reduce ? false : "hidden", whileInView: "show", viewport: { once: true, amount: 0.15 } };
  const { data: s } = useSettings();
  const c = useSection("global", "footer");
  const pages = usePages();
  const on = (l) => l.label && l.to && isPageOn(pages, l.to);
  const cols = c.columns.map((col) => ({ ...col, links: col.links.filter(on) })).filter((col) => col.links.length);
  return (
    <footer ref={ref} className={cn("relative isolate mt-24 overflow-hidden border-t border-line bg-ink-2/60", !inView && "scene-paused")}>
      <span aria-hidden className="stat-light absolute inset-x-0 top-0 h-px" />
      <div aria-hidden className="drift pointer-events-none absolute -left-40 -top-40 -z-10 h-[460px] w-[460px] bg-[radial-gradient(circle,rgb(30_130_232/0.16),transparent_65%)]" />
      <div aria-hidden className="drift drift-b pointer-events-none absolute -bottom-32 -right-32 -z-10 h-[460px] w-[460px] bg-[radial-gradient(circle,rgb(99_102_241/0.16),transparent_65%)]" />
      <div className="container-x grid gap-12 pb-10 pt-16 lg:grid-cols-[1.4fr_2fr]">
        <motion.div className="min-w-0" {...enter} variants={group(0.08)}>
          <motion.div variants={up} className="w-fit max-w-full"><Logo className="[&>img]:transition-transform [&>img]:duration-700 [&>img]:ease-out hover:[&>img]:rotate-[360deg]" /></motion.div>
          <motion.p variants={up} className="mt-4 max-w-sm text-sm text-slate-400">{s?.tagline}</motion.p>
          <ul className="mt-6 space-y-2.5 text-sm">
            {s?.email && (
              <motion.li variants={fromLeft}><a href={`mailto:${s.email}`} className="group flex items-center gap-2.5 transition-colors hover:text-white"><Mail className="icon-hop h-4 w-4 shrink-0 text-cyan" /><span className="min-w-0 break-words transition-transform duration-300 group-hover:translate-x-1">{s.email}</span></a></motion.li>
            )}
            {s?.phone && (
              <motion.li variants={fromLeft}><a href={`tel:${s.phone.replace(/\s/g, "")}`} className="group flex items-center gap-2.5 transition-colors hover:text-white"><Phone className="icon-ring h-4 w-4 shrink-0 text-cyan" /><span className="transition-transform duration-300 group-hover:translate-x-1">{s.phone}</span></a></motion.li>
            )}
            {[
              [s?.address, MapPin, c.address_label],
              [s?.registered_address, Landmark, c.registered_label],
            ].filter(([value]) => value).map(([value, I, label], i) => (
              <motion.li key={i} variants={fromLeft} className="flex max-w-sm gap-2.5">
                <I className={cn("mt-0.5 h-4 w-4 shrink-0 text-cyan", i === 0 && "icon-hop [animation-delay:-1.8s]")} />
                <span className="min-w-0 text-slate-400">{label && <span className="block text-xs text-slate-500">{label}</span>}{value}</span>
              </motion.li>
            ))}
          </ul>
          <div className="mt-6 flex gap-2">
            {[
              [s?.linkedin, LinkedInIcon, "LinkedIn"],
              [s?.instagram, InstagramIcon, "Instagram"],
              [s?.whatsapp && `https://wa.me/${s.whatsapp}`, WhatsAppIcon, "WhatsApp"],
            ]
              .filter(([href]) => href)
              .map(([href, I, label]) => (
                <motion.div key={label} variants={popIn}>
                  <a href={href} target="_blank" rel="noreferrer" aria-label={label}
                    className="group grid h-11 w-11 place-items-center rounded-xl border border-line text-slate-400 transition duration-300 hover:-translate-y-1 hover:border-transparent hover:bg-brand-600 hover:text-on-accent hover:shadow-lg hover:shadow-brand/40">
                    <I className="h-4 w-4 transition-transform duration-300 group-hover:-rotate-12 group-hover:scale-125" />
                  </a>
                </motion.div>
              ))}
          </div>
        </motion.div>
        <motion.div className="grid grid-cols-2 gap-8 sm:grid-cols-3" {...enter} variants={group(0.14, 0.1)}>
          {cols.map((col, i) => (
            <motion.div key={i} className="min-w-0" variants={group(0.06)}>
              <motion.h4 variants={up} className="text-sm font-semibold text-white">{col.title}</motion.h4>
              <ul className="mt-4 space-y-2.5 text-sm">
                {col.links.map((l, n) => (
                  <motion.li key={n} variants={up}><FooterLink l={l} /></motion.li>
                ))}
              </ul>
            </motion.div>
          ))}
        </motion.div>
      </div>
      <FooterScene />
      <div className="border-t border-line">
        <div className="container-x flex flex-col items-center justify-between gap-3 py-6 text-xs text-slate-500 sm:flex-row">
          <span>© {new Date().getFullYear()} {c.copyright}</span>
          <div className="flex flex-wrap justify-center gap-x-5 gap-y-2">
            {c.legal.filter(on).map((l, i) => <ContentLink key={i} to={l.to} className="underline decoration-transparent underline-offset-4 transition-colors hover:text-white hover:decoration-cyan">{l.label}</ContentLink>)}
          </div>
        </div>
      </div>
    </footer>
  );
}

function CursorGlow() {
  const [pos, setPos] = useState({ x: -500, y: -500 });
  useEffect(() => {
    if (window.matchMedia("(pointer: coarse)").matches) return;
    const move = (e) => setPos({ x: e.clientX, y: e.clientY });
    window.addEventListener("pointermove", move, { passive: true });
    return () => window.removeEventListener("pointermove", move);
  }, []);
  return (
    <div
      aria-hidden
      className="pointer-events-none fixed z-0 h-[600px] w-[600px] -translate-x-1/2 -translate-y-1/2 rounded-full opacity-60 transition-[left,top] duration-300 ease-out"
      style={{ left: pos.x, top: pos.y, background: "radial-gradient(circle, rgb(30 130 232 / 0.09), transparent 60%)" }}
    />
  );
}

function Announcement() {
  const { data: s } = useSettings();
  if (!s?.announcement) return null;
  return (
    <div className="relative z-[60] bg-gradient-to-r from-navy via-brand to-cyan px-4 py-2 text-center text-xs font-medium text-on-accent">
      {s.announcement}
    </div>
  );
}

function Loading() {
  return (
    <div className="grid min-h-screen place-items-center" role="status" aria-label="Loading">
      <div className="h-8 w-8 animate-spin rounded-full border-2 border-brand border-t-transparent" />
    </div>
  );
}

export default function PublicLayout() {
  return <ContentProvider fallback={<Loading />}><Shell /></ContentProvider>;
}

function Shell() {
  const pages = usePages();
  const { pathname, hash } = useLocation();
  const { scrollYProgress } = useScroll();
  const progress = useSpring(scrollYProgress, { stiffness: 120, damping: 25 });

  useEffect(() => {
    if (!hash) window.scrollTo({ top: 0, behavior: "instant" }); // braces: scrollTo may return a Promise
  }, [pathname, hash]);

  return (
    <div className="relative min-h-screen overflow-x-clip">
      <motion.div className="fixed inset-x-0 top-0 z-[70] h-0.5 origin-left bg-gradient-to-r from-cyan to-violet" style={{ scaleX: progress }} />
      <Seo />
      <CursorGlow />
      <Announcement />
      <Navbar />
      <motion.main
        key={pathname}
        className="relative z-10"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 0.35 }}
      >
        {isPageOn(pages, pathname) ? <Outlet /> : <NotFound />}
      </motion.main>
      <Footer />
    </div>
  );
}
